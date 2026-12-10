import type { MediaStatsState } from '@videojs/media';

import type { StatsMediaState } from '../stats/core';

/**
 * The player state the stats panel reads: whether it's open, how to close it, and what its stats read.
 *
 * @internal
 */
export type StatsPanelMediaState = Pick<MediaStatsState, 'statsOpen' | 'setStatsOpen'> & StatsMediaState;

/** @experimental */
export interface StatsPanelState {
  /** Whether the panel is open. */
  open: boolean;
}

/**
 * The stats panel's open state.
 *
 * @internal
 */
export class StatsPanelCore {
  getState(media: Pick<StatsPanelMediaState, 'statsOpen'>): StatsPanelState {
    return { open: media.statsOpen };
  }
}

/** @internal */
export namespace StatsPanelCore {
  export type State = StatsPanelState;
  export type MediaState = StatsPanelMediaState;
}
