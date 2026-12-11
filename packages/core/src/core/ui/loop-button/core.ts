import type { MediaPlaybackState } from '@videojs/media';
import { createState } from '@videojs/store';
import { defaults } from '@videojs/utils/object';
import type { NonNullableObject } from '@videojs/utils/types';

import { resolveText, type Text } from '../../i18n';
import { disableText, enableText } from '../../i18n/text/loop';
import type { ButtonState } from '../types';
import { resolveLabel } from '../utils/resolve-label';

export interface LoopButtonProps {
  /** Custom label for the button. */
  label?: Text | string | ((state: LoopButtonState) => Text | string) | undefined;
  /** Whether the button is disabled. */
  disabled?: boolean | undefined;
}

export interface LoopButtonState extends ButtonState {
  /** Whether the media restarts from the beginning when it ends. */
  loop: boolean;
  /** Non-interactive but still focusable (mirrors `aria-disabled`). */
  disabled: boolean;
}

/** @internal */
export class LoopButtonCore {
  static readonly defaultProps: NonNullableObject<LoopButtonProps> = {
    label: '',
    disabled: false,
  };

  readonly state = createState<LoopButtonState>({
    loop: false,
    disabled: false,
    label: '',
  });

  #props = { ...LoopButtonCore.defaultProps };
  #media: Pick<MediaPlaybackState, 'loop' | 'setLoop'> | null = null;

  constructor(props?: LoopButtonProps) {
    if (props) this.setProps(props);
  }

  setProps(props: LoopButtonProps): void {
    this.#props = defaults(props, LoopButtonCore.defaultProps);
  }

  getLabel(state: LoopButtonState): Text | string {
    const label = resolveLabel(this.#props.label, state);
    if (label) return label;

    return state.loop ? disableText : enableText;
  }

  getAttrs(state: LoopButtonState) {
    return {
      'aria-label': this.getLabel(state),
      'aria-disabled': state.disabled ? 'true' : undefined,
    };
  }

  setMedia(media: Pick<MediaPlaybackState, 'loop' | 'setLoop'>): void {
    this.#media = media;
  }

  getState(): LoopButtonState {
    const media = this.#media!;

    this.state.patch({ loop: media.loop, disabled: this.#props.disabled });
    this.state.patch({ label: resolveText(this.getLabel(this.state.current)) });

    return this.state.current;
  }

  toggle(media: Pick<MediaPlaybackState, 'loop' | 'setLoop'>): void {
    this.setMedia(media);

    if (this.getState().disabled) return;

    media.setLoop(!media.loop);
  }
}

/** @internal */
export namespace LoopButtonCore {
  export type Props = LoopButtonProps;
  export type State = LoopButtonState;
}
