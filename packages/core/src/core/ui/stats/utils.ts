import type { MediaStatsReading, MediaVideoRendition } from '@videojs/media';
import { formatBitrate, formatBytes, formatDecimal } from '@videojs/utils/number';
import { isNumber } from '@videojs/utils/predicate';
import { isBlobUrl } from '@videojs/utils/string';

import {
  STATS_DIAGNOSTIC_PREFIX,
  type StatsGraph,
  type StatsMediaState,
  type StatsReading,
  type StatsRow,
} from './core';

// Stats load this module on their first read, so players that never show stats don't ship it.

/**
 * Samples a graph keeps, one per read: the last minute.
 *
 * @internal
 */
export const STATS_GRAPH_SAMPLES = 60;

/** The height of the graph view box; the width is one unit per sample. */
const GRAPH_HEIGHT = 16;

/** The SVG view box graph points are drawn in: one unit per sample across, and a fixed height. */
const GRAPH_VIEW_BOX = `0 0 ${STATS_GRAPH_SAMPLES - 1} ${GRAPH_HEIGHT}`;

/** What a figure is formatted from: the reading, and the rendition the player's quality state says plays. */
interface StatInput {
  reading: MediaStatsReading;
  rendition: MediaVideoRendition | null | undefined;
  /** Whether adaptive selection chose the rendition, rather than one being pinned. */
  auto: boolean | undefined;
}

/** A figure stats know: its label, how to format it, and, for figures that keep a history, what its graph plots. */
interface StatDefinition {
  label: string;
  value: (input: StatInput) => string | undefined;
  /** What copying the figure puts on the clipboard, for figures worth pasting. */
  copy?: (input: StatInput) => string | undefined;
  /** What the graph plots. A cumulative figure is a running total, so its graph plots how much it grew between reads. */
  graph?: { read: (input: StatInput) => number | undefined; cumulative?: boolean };
}

/** The figures stats know, in the order a stats panel lists them. */
const STATS = new Map<string, StatDefinition>([
  [
    'engine',
    {
      label: 'Engine',
      value: ({ reading }) => join(' / ', reading.engine, reading.delivery && DELIVERY_LABELS[reading.delivery]),
    },
  ],
  [
    'url',
    {
      label: 'Source',
      // Shown without its query, which can hold access tokens, but copied whole, as pasting it should play the source.
      value: ({ reading }) => formatUrl(reading.sourceUrl),
      copy: ({ reading }) => reading.sourceUrl,
    },
  ],
  [
    'viewport',
    {
      label: 'Viewport',
      value: ({ reading }) => {
        const { viewportWidth: width, viewportHeight: height, pixelRatio } = reading;
        if (!width || !height) return undefined;

        return pixelRatio ? `${width}×${height} (${formatDecimal(pixelRatio, 2)}×)` : `${width}×${height}`;
      },
    },
  ],
  [
    'resolution',
    {
      label: 'Resolution',
      value: ({ reading }) => {
        const { videoWidth: width, videoHeight: height } = reading;
        if (!width || !height) return undefined;

        const frameRate = reading.frameRate;

        return frameRate ? `${width}×${height} @ ${formatDecimal(frameRate, 2)} fps` : `${width}×${height}`;
      },
    },
  ],
  [
    'frames',
    {
      label: 'Frames',
      value: ({ reading }) => {
        const decoded = reading.decodedFrames;

        return decoded === undefined ? undefined : `${reading.droppedFrames ?? 0} dropped of ${decoded}`;
      },
    },
  ],
  ['rendition', { label: 'Rendition', value: ({ rendition, auto }) => formatRendition(rendition, auto) }],
  ['codecs', { label: 'Codecs', value: ({ rendition }) => rendition?.codec }],
  [
    'bandwidth',
    {
      label: 'Connection speed',
      value: ({ reading }) => formatBandwidth(reading.bandwidthEstimate),
      graph: { read: ({ reading }) => reading.bandwidthEstimate },
    },
  ],
  [
    'downloaded',
    {
      label: 'Downloaded',
      value: ({ reading }) => (reading.bytesLoaded === undefined ? undefined : formatBytes(reading.bytesLoaded)),
      // Network activity: bytes downloaded between reads.
      graph: { read: ({ reading }) => reading.bytesLoaded, cumulative: true },
    },
  ],
  [
    'buffer',
    {
      label: 'Buffer health',
      value: ({ reading }) => formatSeconds(reading.bufferAhead),
      graph: { read: ({ reading }) => reading.bufferAhead },
    },
  ],
  [
    'latency',
    {
      label: 'Live latency',
      value: ({ reading }) => {
        const target = reading.targetLiveLatency;

        return join(' ', formatSeconds(reading.liveLatency), target ? `(target ${formatSeconds(target)})` : '');
      },
    },
  ],
  ['startup', { label: 'Startup time', value: ({ reading }) => formatMilliseconds(reading.startupTime) }],
  [
    'stalls',
    {
      label: 'Stalls',
      value: ({ reading }) => {
        const stalls = reading.stalls;

        return stalls === undefined ? undefined : `${stalls} (${formatSeconds(reading.stallTime ?? 0)})`;
      },
    },
  ],
]);

/**
 * One read of the stats, which formats each figure the first time it's asked for and adds that read's sample to the
 * figure's graph.
 *
 * @internal
 */
export class StatsSnapshot implements StatsReading {
  readonly #input: StatInput;
  readonly #graphs: StatsGraphs;
  readonly #rows = new Map<string, StatsRow | undefined>();
  #diagnostics: StatsRow[] | undefined;

  constructor(reading: MediaStatsReading, media: StatsMediaState, graphs: StatsGraphs) {
    const list = media.videoRenditionList;

    this.#input = {
      reading,
      rendition: media.activeVideoRendition,
      auto: list?.length ? !list.some(({ selected }) => selected) : undefined,
    };
    this.#graphs = graphs;
  }

  get diagnostics(): readonly StatsRow[] {
    this.#diagnostics ??= (this.#input.reading.diagnostics ?? []).map(({ id, label, value, copy }) => ({
      id: STATS_DIAGNOSTIC_PREFIX + id,
      label,
      value,
      copy: copy === true ? value : copy || undefined,
    }));

    return this.#diagnostics;
  }

  row(stat: string): StatsRow | undefined {
    if (!this.#rows.has(stat)) this.#rows.set(stat, this.#format(stat));

    return this.#rows.get(stat);
  }

  #format(stat: string): StatsRow | undefined {
    if (stat.startsWith(STATS_DIAGNOSTIC_PREFIX)) return this.diagnostics.find(({ id }) => id === stat);

    const definition = STATS.get(stat);

    // Any other figure the media has shows under its property name.
    if (!definition) {
      const value = this.#input.reading.read(stat);
      const text = isNumber(value) ? formatDecimal(value, 2) : value;

      return text ? { id: stat, label: stat, value: text } : undefined;
    }

    const value = definition.value(this.#input);
    if (!value) return undefined;

    const row: StatsRow = { id: stat, label: definition.label, value };
    const copy = definition.copy?.(this.#input);

    if (copy) row.copy = copy;

    if (definition.graph) {
      row.graph = this.#graphs.sample(stat, definition.graph.read(this.#input), definition.graph.cumulative);
    }

    return row;
  }
}

/**
 * The recent history of each graphed figure, which draws its graph.
 *
 * @internal
 */
export class StatsGraphs {
  /** Recent values of each graphed figure. */
  #history = new Map<string, number[]>();
  /** The last reading of each cumulative figure, which the next read measures growth from. */
  #totals = new Map<string, number>();

  /** Add a read's sample to a figure's history, and draw the history. */
  sample(id: string, reading: number | undefined, cumulative = false): StatsGraph | undefined {
    const value = cumulative && reading !== undefined ? this.#growth(id, reading) : reading;
    if (value === undefined) return undefined;

    return { points: toGraphPoints(this.#push(id, value)), viewBox: GRAPH_VIEW_BOX };
  }
  /**
   * How much a running total grew since the last read. The first reading only sets where counting starts, and a total
   * that drops, as when the source changes, counts as no growth.
   */
  #growth(id: string, total: number): number | undefined {
    const previous = this.#totals.get(id);

    this.#totals.set(id, total);

    return previous === undefined ? undefined : Math.max(0, total - previous);
  }

  #push(id: string, value: number): number[] {
    let history = this.#history.get(id);

    if (!history) {
      history = [];
      this.#history.set(id, history);
    }

    history.push(value);

    if (history.length > STATS_GRAPH_SAMPLES) history.shift();

    return history;
  }
}

/**
 * Plot values right-aligned, so the newest sample sits at the right edge as the history fills in, scaled to the largest
 * value shown.
 */
function toGraphPoints(values: number[]): string {
  const max = Math.max(...values);
  const offset = STATS_GRAPH_SAMPLES - values.length;

  return values
    .map((value, index) => {
      const y = max > 0 ? GRAPH_HEIGHT - (value / max) * GRAPH_HEIGHT : GRAPH_HEIGHT;

      return `${offset + index},${Number(y.toFixed(1))}`;
    })
    .join(' ');
}

const DELIVERY_LABELS = {
  mse: 'Media Source',
  native: 'Native',
} satisfies Record<NonNullable<MediaStatsReading['delivery']>, string>;

function join(separator: string, ...parts: (string | false | null | undefined)[]): string | undefined {
  const present = parts.filter(Boolean);

  return present.length > 0 ? present.join(separator) : undefined;
}

/**
 * A source URL without its protocol, query, or fragment, which can hold access tokens. Skins cut off what doesn't fit.
 * Object URLs name nothing useful, so they're left out.
 */
function formatUrl(url: string | undefined): string | undefined {
  if (!url || isBlobUrl(url)) return undefined;

  try {
    const { protocol, host, pathname } = new URL(url);
    if (protocol === 'http:' || protocol === 'https:') return host + pathname;
  } catch {}

  return url;
}

/** A bitrate in more detail than the quality menu shows, or nothing where none is known. */
function formatBandwidth(bitsPerSecond: number | undefined): string | undefined {
  return bitsPerSecond ? formatBitrate(bitsPerSecond, 2) : undefined;
}

function formatSeconds(seconds: number | undefined): string | undefined {
  return seconds === undefined || !Number.isFinite(seconds) ? undefined : `${seconds.toFixed(2)} s`;
}

function formatMilliseconds(milliseconds: number | undefined): string | undefined {
  return milliseconds === undefined ? undefined : `${Math.round(milliseconds)} ms`;
}

function formatRendition(rendition: MediaVideoRendition | null | undefined, auto?: boolean): string | undefined {
  if (!rendition) return undefined;

  const value = join(
    ' · ',
    rendition.width && rendition.height ? `${rendition.width}×${rendition.height}` : undefined,
    formatBandwidth(rendition.bitrate)
  );

  return value && auto ? `${value} (auto)` : value;
}
