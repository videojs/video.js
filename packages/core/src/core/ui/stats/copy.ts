import type { StateAttrMap } from '../types';
import type { StatsCopyState } from './core';

/**
 * Data attributes set on the stats copy button.
 *
 * @parts copy
 * @internal
 */
export const StatsCopyDataAttrs = {
  /** Present for a moment after the button copies. */
  copied: 'data-copied',
} as const satisfies StateAttrMap<StatsCopyState>;
