import type { StateAttrMap } from '../types';
import type { FeedbackButtonState } from './core';

/** @internal */
export const FeedbackButtonDataAttrs = {
  /** Present when the button is non-interactive (mirrors `aria-disabled`). */
  disabled: 'data-disabled',
} as const satisfies StateAttrMap<FeedbackButtonState>;
