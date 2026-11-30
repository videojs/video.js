import { describe, expect, it } from 'vite-plus/test';

import { createMuxCastCustomData } from '../cast';

describe('createMuxCastCustomData', () => {
  it('returns undefined without a playbackId', () => {
    expect(createMuxCastCustomData()).toBeUndefined();
    expect(createMuxCastCustomData(null)).toBeUndefined();
    expect(createMuxCastCustomData({ src: 'https://example.com/video.m3u8' })).toBeUndefined();
  });

  it('describes the source for a Mux receiver', () => {
    const data = createMuxCastCustomData({
      playbackId: 'abc123',
      customDomain: 'media.example.com',
      playback: { minResolution: '480p', maxResolution: '1080p', renditionOrder: 'desc', token: 'playback-token' },
      drm: { token: 'drm-token' },
    });

    expect(data).toEqual({
      mux: {
        playbackId: 'abc123',
        minResolution: '480p',
        maxResolution: '1080p',
        renditionOrder: 'desc',
        customDomain: 'media.example.com',
        tokens: { drm: 'drm-token' },
        disableTracking: true,
      },
    });
  });

  it('leaves Mux Data off on the receiver', () => {
    expect(createMuxCastCustomData({ playbackId: 'abc123' })?.mux.disableTracking).toBe(true);
  });
});
