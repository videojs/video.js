'use client';

import { STATS_INTERVAL, StatsCore, type StatsMediaState, type StatsReading } from '@videojs/core';
import { useEffect, useRef, useState } from 'react';

/**
 * Read the stats every {@link STATS_INTERVAL} while `active`, and forget them and their history when it stops.
 *
 * @internal
 */
export function useStatsReading(media: StatsMediaState | undefined, active: boolean): StatsReading | undefined {
  const [core] = useState(() => new StatsCore());
  const [reading, setReading] = useState<StatsReading | undefined>(undefined);
  const mediaRef = useRef(media);
  const isReading = active && !!media;

  useEffect(() => {
    mediaRef.current = media;
  });

  useEffect(() => {
    if (!isReading) return;

    let current = true;

    const refresh = async () => {
      const media = mediaRef.current;
      if (!media) return;

      const next = await core.read(media);

      if (current) setReading(next);
    };

    const timer = setInterval(refresh, STATS_INTERVAL);

    void refresh();

    return () => {
      current = false;
      clearInterval(timer);
      core.reset();
      setReading(undefined);
    };
  }, [core, isReading]);

  return reading;
}
