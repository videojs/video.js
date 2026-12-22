import { SliderCSSVars, TimeSliderCore, TimeSliderDataAttrs, type TimeSliderProps } from '@videojs/core';
import {
  applyElementProps,
  applyStateDataAttrs,
  createSlider,
  createTimeSliderSeek,
  getTimeSliderCSSVars,
  logMissingFeature,
  type SliderApi,
  selectBuffer,
  selectControls,
  selectPlayback,
  selectTime,
} from '@videojs/core/dom';
import { type Text, translateText } from '@videojs/core/i18n';
import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import { ContextProvider } from '@videojs/element/context';
import { hasTimeRange, isMediaPlaying } from '@videojs/media';
import { applyStyles, createDeferredStyles, type DeferredStyles } from '@videojs/utils/dom';
import { formatTime } from '@videojs/utils/time';

import { i18nContext } from '../../i18n/context';
import { I18nController } from '../../i18n/controller';
import { playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { sliderContext } from '../slider/context';
import { UIElement } from '../ui-element';

/**
 * @fires drag-start - Fired when a pointer drag starts.
 * @fires drag-end - Fired when a pointer drag ends.
 */
export class TimeSliderElement extends UIElement {
  static readonly tagName = 'media-time-slider';

  static override properties = {
    label: { type: String },
    changeThrottle: { type: Number, attribute: 'change-throttle' },
    step: { type: Number },
    largeStep: { type: Number, attribute: 'large-step' },
    orientation: { type: String },
    disabled: { type: Boolean },
    thumbAlignment: { type: String, attribute: 'thumb-alignment' },
    pauseOnDrag: { type: Boolean, attribute: 'pause-on-drag' },
  } satisfies PropertyDeclarationMap<Exclude<keyof TimeSliderProps, 'value' | 'min' | 'max'>>;

  label: Text | string = '';
  changeThrottle = TimeSliderCore.defaultProps.changeThrottle;
  step = TimeSliderCore.defaultProps.step;
  largeStep = TimeSliderCore.defaultProps.largeStep;
  orientation = TimeSliderCore.defaultProps.orientation;
  disabled = TimeSliderCore.defaultProps.disabled;
  thumbAlignment = TimeSliderCore.defaultProps.thumbAlignment;
  pauseOnDrag = TimeSliderCore.defaultProps.pauseOnDrag;

  readonly #core = new TimeSliderCore();
  readonly #controlsState = new PlayerController(this, playerContext, selectControls);
  readonly #provider = new ContextProvider(this, { context: sliderContext });
  readonly #timeState = new PlayerController(this, playerContext, selectTime);
  readonly #bufferState = new PlayerController(this, playerContext, selectBuffer);
  readonly #playbackState = new PlayerController(this, playerContext, selectPlayback);
  readonly #seek = createTimeSliderSeek(SliderCSSVars.fill);
  readonly #i18n = new I18nController(this, i18nContext);

  #cssVars: Record<string, string> = {};
  #slider: SliderApi | null = null;
  #disconnect: AbortController | null = null;
  #releaseControlsLock: (() => void) | null = null;
  #deferredStyles: DeferredStyles | null = null;
  #writtenFillValue: number | undefined;

  override connectedCallback(): void {
    super.connectedCallback();

    if (this.destroyed) return;

    this.#disconnect = new AbortController();
    const signal = this.#disconnect.signal;

    let dragSeekPercent: number | undefined;

    const seek = (percent: number) => {
      const media = this.#timeState.value;

      if (media) {
        const time = this.#core.rawValueFromPercent(percent);

        this.#seek.seek(percent);
        media.seek(time);
      }
    };

    this.#slider = createSlider({
      getElement: () => this,
      getThumbElement: () => this.querySelector<HTMLElement>('media-slider-thumb'),
      getOrientation: () => this.orientation,
      isDisabled: () => {
        const time = this.#timeState.value;
        const buffer = this.#bufferState.value;

        // `bufferFeature` is optional: compositions that omit it still get a working slider, with an empty buffer.
        return this.disabled || !time || !hasTimeRange({ ...time, ...(buffer ?? { buffered: [], seekable: [] }) });
      },
      getPercent: () => {
        const media = this.#timeState.value;
        if (!media) return 0;

        return this.#core.percentFromValue(media.currentTime);
      },
      getStepPercent: () => this.#core.getStepPercent(),
      getLargeStepPercent: () => this.#core.getLargeStepPercent(),
      // Seek on each (throttled) change while dragging so the frame follows the thumb.
      // Presses and key steps seek once, on commit.
      onValueChange: (percent) => {
        if (!this.#slider?.input.current.dragging || percent === dragSeekPercent) return;

        dragSeekPercent = percent;
        seek(percent);
      },
      onValueCommit: (percent) => {
        // Skip the commit when the drag already sought this position.
        if (percent !== dragSeekPercent) seek(percent);

        dragSeekPercent = undefined;
      },
      changeThrottle: this.changeThrottle,
      onPressStart: () => {
        this.#releaseControlsLock ??= this.#controlsState.value?.requestControlsLock() ?? null;
      },
      onPressEnd: () => this.#releaseControlsVisibilityLock(),
      onDragStart: () => {
        this.#core.startDrag(this.#playbackState.value);
        this.dispatchEvent(new CustomEvent('drag-start', { bubbles: true }));
      },
      onDragEnd: () => {
        this.#core.endDrag(this.#playbackState.value);
        this.dispatchEvent(new CustomEvent('drag-end', { bubbles: true }));
      },
      adjustPercent: (raw, thumbSize, trackSize) => this.#core.adjustPercentForAlignment(raw, thumbSize, trackSize),
      // Only edge alignment depends on the slider's size.
      onResize: () => {
        if (this.thumbAlignment === 'edge') this.requestUpdate();
      },
    });

    applyElementProps(this, this.#slider.rootProps, { signal });
    applyStyles(this, this.#slider.rootStyle);
    this.#slider.input.subscribe(() => this.requestUpdate(), { signal });
    this.#seek.state.subscribe(() => this.requestUpdate(), { signal });
    this.#deferredStyles = createDeferredStyles(this, () => this.requestUpdate());

    if (__DEV__ && !this.#timeState.value) {
      logMissingFeature(this.localName, this.#timeState.displayName!);
    }
  }

  override disconnectedCallback(): void {
    this.#releaseControlsVisibilityLock();
    this.#resumeIfDragPaused();
    this.#seek.destroy();
    super.disconnectedCallback();
    this.#disconnect?.abort();
    this.#disconnect = null;
    this.#deferredStyles?.destroy();
    this.#deferredStyles = null;
  }

  override destroyCallback(): void {
    this.#releaseControlsVisibilityLock();
    this.#resumeIfDragPaused();
    this.#seek.destroy();
    this.#slider?.destroy();
    super.destroyCallback();
  }

  // createSlider's destroy() does not fire onDragEnd, so a teardown mid-drag
  // would leave playback paused. Called from both disconnect and destroy paths
  // before super so the PlayerController is still attached.
  #resumeIfDragPaused(): void {
    this.#core.endDrag(this.#playbackState.value);
  }

  #releaseControlsVisibilityLock(): void {
    this.#releaseControlsLock?.();
    this.#releaseControlsLock = null;
  }

  protected override willUpdate(_changed: PropertyValues): void {
    super.willUpdate(_changed);
    this.#core.setProps({
      label: this.label,
      changeThrottle: this.changeThrottle,
      step: this.step,
      largeStep: this.largeStep,
      orientation: this.orientation,
      disabled: this.disabled,
      thumbAlignment: this.thumbAlignment,
      pauseOnDrag: this.pauseOnDrag,
    });
    this.#core.setFormatLocale(this.#i18n.locale);
  }

  protected override update(_changed: PropertyValues): void {
    super.update(_changed);

    if (!this.#slider) return;

    const time = this.#timeState.value;
    const buffer = this.#bufferState.value;

    if (!time) {
      this.#seek.destroy();
      this.removeAttribute('data-playing');
      return;
    }

    this.#core.setInput(this.#slider.input.current);
    const media = { ...time, ...(buffer ?? { buffered: [], seekable: [] }) };

    this.#core.setMedia(media);
    // Playback moves the fill every frame. Snapping it to whole pixels leaves the CSS variables, and the chapters that
    // fill from `fillValue`, unchanged until the fill visibly moves.
    const state = this.#slider.snapToPixels(this.#core.getState());

    this.#seek.update(state.seeking, state.fillPercent, this);
    const percent = this.#seek.state.current.percent;

    this.toggleAttribute(
      'data-playing',
      isMediaPlaying(this.#playbackState.value) &&
        !state.disabled &&
        !state.dragging &&
        !state.seeking &&
        percent === undefined
    );

    const fill = percent === undefined || state.dragging || state.disabled ? state : { ...state, fillPercent: percent };
    const cssVars = getTimeSliderCSSVars(this.#slider.adjustForAlignment(fill));
    const fillValue = this.#core.rawValueFromPercent(state.fillPercent);

    // Restyling a slider nobody can see still costs memory on iOS WebKit, so playback updates wait until it shows.
    if (state.interactive || percent !== undefined || (this.#deferredStyles?.isVisible() ?? true)) {
      const styles = Object.fromEntries(
        Object.entries(cssVars).filter(([name, value]) => this.#cssVars[name] !== value)
      );

      if (this.#deferredStyles) this.#deferredStyles.apply(styles);
      else applyStyles(this, styles);

      this.#cssVars = cssVars;
      this.#writtenFillValue = fillValue;
    } else {
      this.#deferredStyles?.defer(cssVars);
    }

    const thumbAttrs = this.#core.getAttrs(state);

    // Domain-specific data attributes on root (includes data-seeking).
    applyStateDataAttrs(this, state, TimeSliderDataAttrs);

    // Provide context to child elements with base slider data attrs.
    this.#provider.setValue({
      state,
      stateAttrMap: TimeSliderDataAttrs,
      pointerValue: this.#core.rawValueFromPercent(state.pointerPercent),
      // Chapters fill from this value, so they hold the last written position while the slider can't be seen.
      fillValue: this.#writtenFillValue ?? fillValue,
      thumbAttrs: {
        ...thumbAttrs,
        'aria-label': translateText(thumbAttrs['aria-label'], this.#i18n.value),
        'aria-valuetext': translateText(
          thumbAttrs['aria-valuetext'],
          this.#i18n.value,
          this.#core.getValueTextParams(state)
        ),
      },
      thumbProps: this.#slider.thumbProps,
      formatValue: (value) => formatTime(value, state.duration, { locale: this.#i18n.locale }),
    });
  }
}
