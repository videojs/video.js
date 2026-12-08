import type { StateAttrMap } from '../types';
import type { LoopButtonState } from './core';

/** @internal */
export const LoopButtonDataAttrs = {
  /** Present when the media restarts from the beginning when it ends. */
  loop: 'data-loop',
  /** Present when the button is non-interactive (mirrors `aria-disabled`). */
  disabled: 'data-disabled',
} as const satisfies StateAttrMap<LoopButtonState>;
