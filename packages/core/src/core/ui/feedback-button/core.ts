import { createState } from '@videojs/store';
import { defaults } from '@videojs/utils/object';
import type { NonNullableObject } from '@videojs/utils/types';

import { resolveText, type Text } from '../../i18n';
import { feedbackText } from '../../i18n/text/menu';
import type { ButtonState } from '../types';
import { resolveLabel } from '../utils/resolve-label';
import { createFeedbackHref, type FeedbackDetails } from './url';

/** The Video.js feedback form. */
const FEEDBACK_FORM_URL = 'https://videojs.org/feedback';

/** @experimental */
export interface FeedbackButtonProps {
  /** Custom label for the button. */
  label?: Text | string | ((state: FeedbackButtonState) => Text | string) | undefined;
  /** Whether the button is disabled. */
  disabled?: boolean | undefined;
}

/** @experimental */
export interface FeedbackButtonState extends ButtonState {
  /** Non-interactive but still focusable (mirrors `aria-disabled`). */
  disabled: boolean;
}

/** @internal */
export class FeedbackButtonCore {
  static readonly defaultProps: NonNullableObject<FeedbackButtonProps> = {
    label: '',
    disabled: false,
  };

  readonly state = createState<FeedbackButtonState>({
    disabled: false,
    label: '',
  });

  #props = { ...FeedbackButtonCore.defaultProps };

  constructor(props?: FeedbackButtonProps) {
    if (props) this.setProps(props);
  }

  setProps(props: FeedbackButtonProps): void {
    this.#props = defaults(props, FeedbackButtonCore.defaultProps);
  }

  /** Whether the author gave the button its own label, which then names it even as a menu item. */
  hasCustomLabel(): boolean {
    return Boolean(this.#props.label);
  }

  getLabel(state: FeedbackButtonState): Text | string {
    return resolveLabel(this.#props.label, state) || feedbackText;
  }

  getAttrs(state: FeedbackButtonState) {
    return {
      'aria-label': this.getLabel(state),
      'aria-disabled': state.disabled ? 'true' : undefined,
    };
  }

  getState(): FeedbackButtonState {
    this.state.patch({ disabled: this.#props.disabled });
    this.state.patch({ label: resolveText(this.getLabel(this.state.current)) });

    return this.state.current;
  }

  /** The feedback form's URL, with the player details in its fragment. */
  getHref(details: FeedbackDetails): string {
    return createFeedbackHref(FEEDBACK_FORM_URL, details);
  }
}

/** @internal */
export namespace FeedbackButtonCore {
  export type Props = FeedbackButtonProps;
  export type State = FeedbackButtonState;
}
