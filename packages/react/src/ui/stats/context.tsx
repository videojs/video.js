'use client';

import type { StatsReading, StatsRow } from '@videojs/core';
import { createContext, useContext } from 'react';

/** @internal */
export interface StatsContextValue {
  /** The last read, or none while the stats aren't shown. */
  reading: StatsReading | undefined;
}

/** @internal */
export const StatsContext = createContext<StatsContextValue>({ reading: undefined });

/**
 * The figure of the closest stats item, while the stats have it.
 *
 * @internal
 */
export const StatsItemContext = createContext<StatsRow | undefined>(undefined);

/**
 * The diagnostic a stats item inside the diagnostics part shows, by its `stat`.
 *
 * @internal
 */
export const StatsDiagnosticContext = createContext<string | undefined>(undefined);

/** @internal */
export function useStatsItem(): StatsRow | undefined {
  return useContext(StatsItemContext);
}
