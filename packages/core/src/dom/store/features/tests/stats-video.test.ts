import { describe, expect, it, vi } from 'vite-plus/test';

import { FrameRateMeter, getDelivery } from '../stats-video';

function stubVideo(props: Record<string, unknown>): HTMLVideoElement {
  const video = document.createElement('video');

  for (const [key, value] of Object.entries(props)) {
    Object.defineProperty(video, key, { value, configurable: true });
  }

  return video;
}

describe('getDelivery', () => {
  it('reads an object URL as Media Source and a file URL as native', () => {
    expect(getDelivery(stubVideo({ currentSrc: 'blob:https://example.com/1' }))).toBe('mse');
    expect(getDelivery(stubVideo({ currentSrc: 'https://example.com/a.mp4' }))).toBe('native');
    expect(getDelivery(stubVideo({ currentSrc: '' }))).toBeUndefined();
  });
});

describe('FrameRateMeter', () => {
  it('counts presented frames per second of media time once a read starts it', () => {
    let callback: VideoFrameRequestCallback | null = null;
    const video = stubVideo({
      requestVideoFrameCallback: vi.fn((cb: VideoFrameRequestCallback) => {
        callback = cb;
        return 1;
      }),
      cancelVideoFrameCallback: vi.fn(),
    });
    const meter = new FrameRateMeter(video);
    const frame = (mediaTime: number, presentedFrames: number) =>
      callback!(performance.now(), { mediaTime, presentedFrames } as VideoFrameCallbackMetadata);

    expect(meter.read()).toBeUndefined();
    expect(video.requestVideoFrameCallback).toHaveBeenCalledOnce();

    frame(10, 100);
    frame(10.5, 115);
    frame(11, 130);

    expect(meter.read()).toBe(30);

    // A seek restarts the count rather than reporting the jump.
    frame(40, 131);
    frame(41, 155);

    expect(meter.read()).toBe(24);

    meter.destroy();

    expect(video.cancelVideoFrameCallback).toHaveBeenCalled();
    expect(meter.read()).toBeUndefined();
  });
});
