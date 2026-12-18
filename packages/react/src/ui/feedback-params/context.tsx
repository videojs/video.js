'use client';

import { createContext, useContext } from 'react';

export interface FeedbackContextValue {
  /** Whether the skin turns off its "Send feedback" item. */
  disabled: boolean;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

/** Provided by a skin, so the feedback item inside it can follow the skin's `disableFeedback` prop. */
export const FeedbackContextProvider = FeedbackContext.Provider;

export function useOptionalFeedbackContext(): FeedbackContextValue | null {
  return useContext(FeedbackContext);
}
