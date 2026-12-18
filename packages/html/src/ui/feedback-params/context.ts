import { createContext } from '@videojs/element/context';

export interface FeedbackContextValue {
  /** Whether the skin turns off its "Send feedback" item. */
  disabled: boolean;
}

const FEEDBACK_CONTEXT_KEY = Symbol('@videojs/feedback');

/** Provided by a skin, so the feedback item inside it can follow the skin's `disable-feedback` attribute. */
export const feedbackContext = createContext<FeedbackContextValue>(FEEDBACK_CONTEXT_KEY);
