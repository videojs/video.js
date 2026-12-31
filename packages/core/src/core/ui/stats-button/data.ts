import type { StateAttrMap } from '../types';
import type { StatsButtonState } from './core';

/** @internal */
export const StatsButtonDataAttrs = {
  /** Present while the stats panel is open. */
  open: 'data-open',
  /** Present when the button is non-interactive (mirrors `aria-disabled`). */
  disabled: 'data-disabled',
} as const satisfies StateAttrMap<StatsButtonState>;
