import type { MediaStatsReader, MediaStatsReading, MediaStatsState } from '@videojs/media';
import { listen } from '@videojs/utils/dom';

import { definePlayerFeature } from '../../feature';
import type { PlayerTarget } from '../../player';
import type { SessionStats } from './stats-reader';

type Reader = { read: () => Promise<MediaStatsReading | undefined> };

/** Reads the stats this attach can report; replaced on each attach, so the action reads the current media. */
const readersByAction = new WeakMap<MediaStatsReader['readStats'], Reader>();

/**
 * Whether the stats panel is open, and a reader for playback diagnostics: what the media reports, the viewport, and
 * startup time and stalls observed this session.
 *
 * @experimental
 */
export const statsFeature = definePlayerFeature({
  name: 'stats',
  state: ({ set }): MediaStatsState => {
    const reader: Reader = { read: async () => undefined };
    const readStats = () => reader.read();

    readersByAction.set(readStats, reader);

    // `readStats` is in the state for stats to read, but stays out of its public type.
    const state: MediaStatsState & MediaStatsReader = {
      statsOpen: false,
      setStatsOpen(open) {
        set({ statsOpen: open });
      },
      readStats,
    };

    return state;
  },

  attach({ target, signal, get }) {
    const reader = readersByAction.get(getStatsReader(get()).readStats)!;
    const session = trackSession(target.media, signal);
    // Reading loads on first use; startup and stall tracking can't wait for it, as they start with playback.
    let createReading: Promise<() => MediaStatsReading> | undefined;

    reader.read = async () => {
      createReading ??= import('./stats-reader').then(({ createStatsReader }) =>
        createStatsReader(target, signal, session.read)
      );

      const create = await createReading;

      return signal.aborted ? undefined : create();
    };

    signal.addEventListener(
      'abort',
      () => {
        reader.read = async () => undefined;
      },
      { once: true }
    );
  },
});

/**
 * How stats read the player, from the stats feature's state.
 *
 * @internal
 */
export function getStatsReader(state: MediaStatsState): MediaStatsReader {
  // SAFETY: the stats feature's state holds `readStats`, which its public type leaves out.
  return state as MediaStatsState & MediaStatsReader;
}

/**
 * Watch the media for startup time and stalls, starting over with each source. A `waiting` during a seek is the seek
 * loading, not a stall.
 */
function trackSession(media: PlayerTarget['media'], signal: AbortSignal): { read: () => SessionStats } {
  let playRequestedAt: number | null = null;
  let startupTime: number | undefined;
  let started = false;
  let stalls = 0;
  let stalledMs = 0;
  let stallStartedAt: number | null = null;

  const isSeeking = () => (media as { seeking?: boolean }).seeking === true;

  function endStall() {
    if (stallStartedAt === null) return;

    stalledMs += performance.now() - stallStartedAt;
    stallStartedAt = null;
  }

  function reset() {
    playRequestedAt = null;
    startupTime = undefined;
    started = false;
    stalls = 0;
    stalledMs = 0;
    stallStartedAt = null;
  }

  listen(media, 'loadstart', reset, { signal });
  listen(media, 'emptied', reset, { signal });

  listen(
    media,
    'play',
    () => {
      if (!started) playRequestedAt ??= performance.now();
    },
    { signal }
  );

  listen(
    media,
    'playing',
    () => {
      endStall();

      if (started) return;

      started = true;

      if (playRequestedAt !== null) startupTime = performance.now() - playRequestedAt;
    },
    { signal }
  );

  listen(
    media,
    'waiting',
    () => {
      if (!started || isSeeking() || stallStartedAt !== null) return;

      stalls++;
      stallStartedAt = performance.now();
    },
    { signal }
  );

  for (const type of ['pause', 'seeking', 'ended']) listen(media, type, endStall, { signal });

  return {
    read() {
      const ongoing = stallStartedAt === null ? 0 : performance.now() - stallStartedAt;

      return {
        startupTime,
        stalls: started ? stalls : undefined,
        stallTime: started ? (stalledMs + ongoing) / 1000 : undefined,
      };
    },
  };
}
