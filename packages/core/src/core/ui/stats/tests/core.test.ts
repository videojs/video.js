import type { MediaStatsReading } from '@videojs/media';
import { describe, expect, it } from 'vite-plus/test';

import { StatsCore } from '../core';
import { STATS_GRAPH_SAMPLES } from '../utils';
import { createReading } from './reading';

const last = STATS_GRAPH_SAMPLES - 1;

function mediaWith(read: () => MediaStatsReading) {
  return { readStats: async () => read() };
}

describe('StatsCore', () => {
  it('graphs connection speed and buffer health from the samples it has read', async () => {
    const core = new StatsCore();
    const readings = [4, 8, 2];
    let index = 0;
    const media = mediaWith(() => {
      const value = readings[index++]!;

      return createReading({ bandwidthEstimate: value * 1e6, bufferAhead: value });
    });

    for (let i = 0; i < 2; i++) {
      const reading = await core.read(media);

      reading?.row('bandwidth');
      reading?.row('buffer');
    }

    const reading = await core.read(media);
    const graph = { points: `${last - 2},8 ${last - 1},0 ${last},12`, viewBox: `0 0 ${last} 16` };

    // Scaled to the largest sample, newest at the right edge.
    expect(reading?.row('bandwidth')?.graph).toEqual(graph);
    expect(reading?.row('buffer')?.graph).toEqual(graph);
  });

  it('graphs network activity as the bytes downloaded between reads', async () => {
    const core = new StatsCore();
    const totals = [1000, 3000, 4000, 8000];
    let index = 0;
    const media = mediaWith(() => createReading({ bytesLoaded: totals[index++]! }));

    // The first reading only sets where counting starts.
    expect((await core.read(media))?.row('downloaded')?.graph).toBeUndefined();

    await core.read(media).then((reading) => reading?.row('downloaded'));
    await core.read(media).then((reading) => reading?.row('downloaded'));

    const row = (await core.read(media))?.row('downloaded');

    // Grew by 2000, 1000, then 4000 bytes.
    expect(row).toMatchObject({ id: 'downloaded', value: '8 KB' });
    expect(row?.graph?.points).toBe(`${last - 2},8 ${last - 1},12 ${last},0`);
  });

  it('samples a graph once per read, and only for figures asked for', async () => {
    const core = new StatsCore();
    const media = mediaWith(() => createReading({ bufferAhead: 1 }));

    await core.read(media);

    const reading = await core.read(media);

    reading?.row('buffer');

    expect(reading?.row('buffer')?.graph?.points.split(' ')).toHaveLength(1);
  });

  it('keeps a minute of history, and starts over once reset', async () => {
    const core = new StatsCore();
    const media = mediaWith(() => createReading({ bufferAhead: 1 }));

    for (let i = 0; i < STATS_GRAPH_SAMPLES + 10; i++) (await core.read(media))?.row('buffer');

    expect((await core.read(media))?.row('buffer')?.graph?.points.split(' ')).toHaveLength(STATS_GRAPH_SAMPLES);

    core.reset();

    expect((await core.read(media))?.row('buffer')?.graph?.points.split(' ')).toHaveLength(1);
  });

  it('resolves to nothing for a read that resolves after a reset, or with nothing to read', async () => {
    const core = new StatsCore();
    const pending = core.read(mediaWith(() => createReading({ bufferAhead: 1 })));

    core.reset();

    expect(await pending).toBeUndefined();
    expect(await core.read({ readStats: async () => undefined })).toBeUndefined();
  });
});
