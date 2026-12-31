import type { MediaStatsReader, MediaVideoRendition } from '@videojs/media';

import type { StatsGraphs } from './utils';

/**
 * How often stats read the media while shown, in milliseconds.
 *
 * @internal
 */
export const STATS_INTERVAL = 1000;

/**
 * The copy button's label, and what it reads for {@link STATS_COPIED_DURATION} after copying. Diagnostic copy, in
 * English like the stats themselves.
 *
 * @internal
 */
export const STATS_COPY_LABELS = { copy: 'Copy', copied: 'Copied' } as const;

/**
 * How long the copy button reads as copied, in milliseconds.
 *
 * @internal
 */
export const STATS_COPIED_DURATION = 2000;

/**
 * The player state stats read: how to read them, and the renditions, which say what plays and whether adaptive
 * selection chose it.
 *
 * @internal
 */
export type StatsMediaState = MediaStatsReader & {
  activeVideoRendition?: MediaVideoRendition | null | undefined;
  videoRenditionList?: readonly MediaVideoRendition[] | undefined;
};

/**
 * What a stats item names in its `stat` to show one of the media's diagnostics, followed by the diagnostic's `id`.
 *
 * @internal
 */
export const STATS_DIAGNOSTIC_PREFIX = 'diagnostic:';

/**
 * One read of the stats. Each figure is measured and formatted when first asked for, so stats only measure what they
 * show.
 *
 * @internal
 */
export interface StatsReading {
  /**
   * The figure a stats item names: one of the figures stats know, such as `buffer`, a diagnostic, or any other number
   * or string the media has, by property name. `undefined` while unknown.
   */
  row(stat: string): StatsRow | undefined;
  /** The media's diagnostics, as rows whose ids are their `stat`. */
  readonly diagnostics: readonly StatsRow[];
}

/**
 * One figure, such as the buffer health.
 *
 * @experimental
 */
export interface StatsRow {
  /** Stable identifier for the figure, such as `frames`, which a stats item names in its `stat`. */
  id: string;
  label: string;
  value: string;
  /** What copying the figure puts on the clipboard, for figures worth pasting, such as the full source URL. */
  copy?: string | undefined;
  /** The figure's recent history, for figures that plot one. */
  graph?: StatsGraph | undefined;
}

/**
 * A figure's recent history as an SVG polyline, newest at the right and scaled to the largest value shown.
 *
 * @experimental
 */
export interface StatsGraph {
  /** Polyline points in `viewBox` coordinates. */
  points: string;
  viewBox: string;
}

/** @experimental */
export interface StatsItemProps {
  /**
   * The figure the item shows, such as `buffer`. Without one, the item shows the label and value its parts are given,
   * or, inside a stats diagnostics part, one diagnostic.
   */
  stat?: string | undefined;
}

/** @experimental */
export interface StatsCopyState {
  /** Whether the figure was just copied. */
  copied: boolean;
}

/**
 * Reads the stats, and keeps each graphed figure's recent history. The formatting and graphs load on the first read, so
 * players that never show stats don't ship them. The labels are diagnostic terms rather than player copy, and stay in
 * English, as other players' stats panels do.
 *
 * @internal
 */
export class StatsCore {
  #graphs: StatsGraphs | null = null;
  /** Bumped by `reset()`, so a read that resolves after it adds nothing to the new history. */
  #generation = 0;

  /**
   * Read the stats. Call once per {@link STATS_INTERVAL}; asking the reading for a graphed figure adds a sample to its
   * graph. Resolves to `undefined` while there's nothing to read, or when `reset()` runs while the read is pending.
   */
  async read(media: StatsMediaState): Promise<StatsReading | undefined> {
    const generation = this.#generation;
    const [reading, { StatsSnapshot, StatsGraphs }] = await Promise.all([media.readStats(), import('./utils')]);
    if (!reading || generation !== this.#generation) return undefined;

    return new StatsSnapshot(reading, media, (this.#graphs ??= new StatsGraphs()));
  }

  /** Forget the graphs' history, as when the stats are hidden. */
  reset(): void {
    this.#graphs = null;
    this.#generation++;
  }
}

/** @internal */
export namespace StatsCore {
  export type MediaState = StatsMediaState;
  export type Reading = StatsReading;
  export type Row = StatsRow;
  export type Graph = StatsGraph;
}
