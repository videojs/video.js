import { describe, expect, it } from 'vite-plus/test';

import { muxStoryboard } from '../thumbnails';

const storyboard = {
  url: 'https://image.mux.com/abc/storyboard.jpg',
  tile_width: 284,
  tile_height: 160,
  duration: 3,
  tiles: [
    { start: 0, x: 0, y: 0 },
    { start: 1, x: 284, y: 0 },
    { start: 2, x: 568, y: 0 },
  ],
};

describe('muxStoryboard', () => {
  it('turns each tile into a cue that runs to the next tile', () => {
    expect(muxStoryboard(JSON.stringify(storyboard))).toEqual([
      {
        startTime: 0,
        endTime: 1,
        value: { url: storyboard.url, width: 284, height: 160, coords: { x: 0, y: 0 } },
      },
      {
        startTime: 1,
        endTime: 2,
        value: { url: storyboard.url, width: 284, height: 160, coords: { x: 284, y: 0 } },
      },
      {
        startTime: 2,
        endTime: 3,
        value: { url: storyboard.url, width: 284, height: 160, coords: { x: 568, y: 0 } },
      },
    ]);
  });

  it('reads parsed JSON and sorts tiles by start', () => {
    const cues = muxStoryboard({ ...storyboard, tiles: [...storyboard.tiles].reverse() });

    expect(cues.map((cue) => cue.startTime)).toEqual([0, 1, 2]);
  });

  it('skips tiles it cannot read and leaves the last open without a duration', () => {
    const cues = muxStoryboard({
      url: storyboard.url,
      tiles: [{ start: 0, x: 0, y: 0 }, { start: '1', x: 284, y: 0 }, null],
    });

    expect(cues).toEqual([
      { startTime: 0, endTime: undefined, value: { url: storyboard.url, coords: { x: 0, y: 0 } } },
    ]);
  });

  it('returns no cues for a file that is not a storyboard', () => {
    expect(muxStoryboard({ cues: [] })).toEqual([]);
  });
});
