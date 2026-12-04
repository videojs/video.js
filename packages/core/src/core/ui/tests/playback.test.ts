import { describe, expect, it } from 'vite-plus/test';

import { isPlaybackActive } from '../playback';

describe('isPlaybackActive', () => {
  it('counts playing and a pending autoplay as playing', () => {
    expect(isPlaybackActive({ paused: false, autoplaying: false })).toBe(true);
    expect(isPlaybackActive({ paused: true, autoplaying: true })).toBe(true);
    expect(isPlaybackActive({ paused: true, autoplaying: false })).toBe(false);
  });
});
