import type { MediaStatsState } from '@videojs/media';
import { createState } from '@videojs/store';
import { defaults } from '@videojs/utils/object';
import type { NonNullableObject } from '@videojs/utils/types';

import { resolveText, type Text } from '../../i18n';
import { hideText, showText } from '../../i18n/text/stats';
import type { ButtonState } from '../types';
import { resolveLabel } from '../utils/resolve-label';

/**
 * What activating the stats button does: `toggle` opens a closed panel and closes an open one, `open` and `close` only
 * ever do the one.
 *
 * @experimental
 */
export type StatsButtonAction = 'toggle' | 'open' | 'close';

/** @experimental */
export interface StatsButtonProps {
  /**
   * What activating the button does. A menu item that shows the panel uses `open`, so choosing it again leaves the
   * panel open; a close button inside the panel uses `close`.
   */
  action?: StatsButtonAction | undefined;
  /** Custom label for the button. */
  label?: Text | string | ((state: StatsButtonState) => Text | string) | undefined;
  /** Whether the button is disabled. */
  disabled?: boolean | undefined;
}

/**
 * The player state the stats button reads.
 *
 * @experimental
 */
export type StatsButtonMediaState = Pick<MediaStatsState, 'statsOpen' | 'setStatsOpen'>;

/** @experimental */
export interface StatsButtonState extends ButtonState {
  /** Whether the stats panel is open. */
  open: boolean;
  /** Non-interactive but still focusable (mirrors `aria-disabled`). */
  disabled: boolean;
}

/** @internal */
export class StatsButtonCore {
  static readonly defaultProps: NonNullableObject<StatsButtonProps> = {
    action: 'toggle',
    label: '',
    disabled: false,
  };

  readonly state = createState<StatsButtonState>({
    open: false,
    disabled: false,
    label: '',
  });

  #props = { ...StatsButtonCore.defaultProps };
  #media: StatsButtonMediaState | null = null;

  constructor(props?: StatsButtonProps) {
    if (props) this.setProps(props);
  }

  setProps(props: StatsButtonProps): void {
    this.#props = defaults(props, StatsButtonCore.defaultProps);
  }

  getLabel(state: StatsButtonState): Text | string {
    const label = resolveLabel(this.#props.label, state);
    if (label) return label;

    const { action } = this.#props;
    const closes = action === 'toggle' ? state.open : action === 'close';

    return closes ? hideText : showText;
  }

  getAttrs(state: StatsButtonState) {
    return {
      'aria-label': this.getLabel(state),
      'aria-disabled': state.disabled ? 'true' : undefined,
    };
  }

  setMedia(media: StatsButtonMediaState): void {
    this.#media = media;
  }

  getState(): StatsButtonState {
    const media = this.#media!;

    this.state.patch({ open: media.statsOpen, disabled: this.#props.disabled });
    this.state.patch({ label: resolveText(this.getLabel(this.state.current)) });

    return this.state.current;
  }

  toggle(media: StatsButtonMediaState): void {
    this.setMedia(media);

    const state = this.getState();
    if (state.disabled) return;

    const { action } = this.#props;

    media.setStatsOpen(action === 'toggle' ? !state.open : action === 'open');
  }
}

/** @internal */
export namespace StatsButtonCore {
  export type Props = StatsButtonProps;
  export type State = StatsButtonState;
  export type MediaState = StatsButtonMediaState;
}
