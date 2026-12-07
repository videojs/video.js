import type { MediaControlsState } from '@videojs/media';
import { createState } from '@videojs/store';
import { defaults } from '@videojs/utils/object';
import type { NonNullableObject } from '@videojs/utils/types';

import { resolveText, type Text } from '../../i18n';
import { hideText, showText } from '../../i18n/text/controls';
import type { ButtonState } from '../types';
import { resolveLabel } from '../utils/resolve-label';

export interface ControlsButtonProps {
  /** Custom label for the button. */
  label?: Text | string | ((state: ControlsButtonState) => Text | string) | undefined;
  /** Whether the button is disabled. */
  disabled?: boolean | undefined;
}

/**
 * The player state the controls button reads: the viewer's choice of controls, and whether playback has started.
 *
 * @internal
 */
export type ControlsButtonMediaState = Pick<
  MediaControlsState,
  'controls' | 'controlsHiddenBeforeStart' | 'setControls'
> & {
  /** Whether playback has started, or the media has begun to autoplay. */
  started: boolean;
};

export interface ControlsButtonState extends ButtonState {
  /**
   * Whether the controls are on. `mixed` while they're on but the skin hides them until playback starts, as it does
   * when the viewer hasn't chosen and `--media-controls-before-start` is `hidden`.
   */
  controls: boolean | 'mixed';
  /** Non-interactive but still focusable (mirrors `aria-disabled`). */
  disabled: boolean;
  /** Whether the button is hidden because the player can't turn its controls on and off. */
  hidden: boolean;
}

/** @internal */
export class ControlsButtonCore {
  static readonly defaultProps: NonNullableObject<ControlsButtonProps> = {
    label: '',
    disabled: false,
  };

  readonly state = createState<ControlsButtonState>({
    controls: true,
    disabled: true,
    hidden: true,
    label: '',
  });

  #props = { ...ControlsButtonCore.defaultProps };
  #media: ControlsButtonMediaState | null = null;

  constructor(props?: ControlsButtonProps) {
    if (props) this.setProps(props);
  }

  setProps(props: ControlsButtonProps): void {
    this.#props = defaults(props, ControlsButtonCore.defaultProps);
  }

  getLabel(state: ControlsButtonState): Text | string {
    const label = resolveLabel(this.#props.label, state);
    if (label) return label;

    return state.controls === true ? hideText : showText;
  }

  getAttrs(state: ControlsButtonState) {
    return {
      'aria-label': this.getLabel(state),
      'aria-disabled': state.disabled ? 'true' : undefined,
      hidden: state.hidden ? '' : undefined,
    };
  }

  setMedia(media: ControlsButtonMediaState): void {
    this.#media = media;
  }

  getState(): ControlsButtonState {
    const media = this.#media!;
    const supported = Boolean(media.setControls);
    const mixed = media.controls === undefined && Boolean(media.controlsHiddenBeforeStart) && !media.started;

    this.state.patch({
      controls: media.controls === false ? false : mixed ? 'mixed' : true,
      disabled: this.#props.disabled || !supported,
      hidden: !supported,
    });
    this.state.patch({ label: resolveText(this.getLabel(this.state.current)) });

    return this.state.current;
  }

  /** Hide controls that are on; show controls that are off, or that the skin hides until playback starts. */
  toggle(media: ControlsButtonMediaState): void {
    this.setMedia(media);

    const state = this.getState();
    if (state.disabled) return;

    media.setControls?.(state.controls !== true);
  }
}

/** @internal */
export namespace ControlsButtonCore {
  export type Props = ControlsButtonProps;
  export type State = ControlsButtonState;
  export type MediaState = ControlsButtonMediaState;
}
