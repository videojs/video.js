import type { StatsReading, StatsRow } from '@videojs/core';
import { createContext } from '@videojs/element/context';

/** @internal */
export interface StatsContextValue {
  /** The last read, or none while the stats aren't shown. */
  reading: StatsReading | undefined;
}

/** @internal */
export interface StatsItemContextValue {
  /** The item's figure, while the stats have it. */
  row: StatsRow | undefined;
}

/** @internal */
export const statsContext = createContext<StatsContextValue>(Symbol('@videojs/stats'));

/** @internal */
export const statsItemContext = createContext<StatsItemContextValue>(Symbol('@videojs/stats-item'));
