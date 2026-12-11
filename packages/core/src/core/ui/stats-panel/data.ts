import type { StateAttrMap } from '../types';
import type { StatsPanelState } from './core';

/** @internal */
export const StatsPanelDataAttrs = {
  /** Present while the panel is open. */
  open: 'data-open',
} as const satisfies StateAttrMap<StatsPanelState>;
