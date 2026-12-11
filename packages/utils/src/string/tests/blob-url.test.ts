import { describe, expect, it } from 'vite-plus/test';

import { isBlobUrl } from '../blob-url';

describe('isBlobUrl', () => {
  it('matches object URLs only', () => {
    expect(isBlobUrl('blob:https://example.com/1f0c')).toBe(true);
    expect(isBlobUrl('https://example.com/video.m3u8')).toBe(false);
    expect(isBlobUrl('')).toBe(false);
  });
});
