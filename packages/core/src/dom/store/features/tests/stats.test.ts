import { HTMLVideoAdapter } from '@videojs/media/dom';
import { createStore, flush } from '@videojs/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import type { PlayerTarget } from '../../../player';
import { createMockVideo } from '../../../tests/test-helpers';
import { getStatsReader, statsFeature } from '../stats';

function createPlayerStore(media: PlayerTarget['media'] = createMockVideo()) {
  const store = createStore<PlayerTarget>()(statsFeature);
  const container = document.createElement('div');

  const detach = store.attach({ media, container });

  flush();

  return { store, media, detach };
}

describe('statsFeature', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('measures a bare video element and names the browser as its engine', async () => {
    const video = createMockVideo({ currentSrc: 'https://example.com/a.mp4' });
    const { store } = createPlayerStore(video);

    const reading = await getStatsReader(store.state).readStats();

    expect(reading).toMatchObject({
      engine: 'browser',
      delivery: 'native',
      sourceUrl: 'https://example.com/a.mp4',
      viewportWidth: 0,
    });
  });

  it('measures the video element an adapter plays through, and reads what the adapter measures', async () => {
    const adapter = new HTMLVideoAdapter();
    const video = document.createElement('video');

    Object.defineProperty(video, 'videoWidth', { value: 1920 });
    Object.defineProperty(adapter, 'bandwidthEstimate', { value: 5_000_000 });
    Object.defineProperty(adapter, 'diagnostics', { value: [{ id: 'relay', label: 'Relay', value: 'a' }] });
    adapter.attach(video);

    const { store } = createPlayerStore(adapter);
    const reading = await getStatsReader(store.state).readStats();

    expect(reading).toMatchObject({ videoWidth: 1920, bandwidthEstimate: 5_000_000 });
    expect(reading?.diagnostics).toEqual([{ id: 'relay', label: 'Relay', value: 'a' }]);
    expect(reading?.read('bandwidthEstimate')).toBe(5_000_000);
  });

  it('prefers what the media measures to its element, for an engine that does not play through it', async () => {
    const adapter = new HTMLVideoAdapter();
    const video = document.createElement('video');

    Object.defineProperty(video, 'getVideoPlaybackQuality', {
      value: () => ({ totalVideoFrames: 0, droppedVideoFrames: 0 }),
    });
    Object.defineProperties(adapter, {
      videoWidth: { value: 1280 },
      videoHeight: { value: 720 },
      frameRate: { value: 30 },
      decodedFrames: { value: 900 },
      droppedFrames: { value: 3 },
      bufferAhead: { value: 12.5 },
    });
    adapter.attach(video);

    const { store } = createPlayerStore(adapter);
    const reading = await getStatsReader(store.state).readStats();

    expect(reading).toMatchObject({
      videoWidth: 1280,
      videoHeight: 720,
      frameRate: 30,
      decodedFrames: 900,
      droppedFrames: 3,
      bufferAhead: 12.5,
    });
  });

  it('names the source the media was given when the element plays an object URL', async () => {
    const media = createMockVideo({ currentSrc: 'blob:https://example.com/1' });

    Object.defineProperty(media, 'src', { value: 'https://example.com/a.m3u8' });

    const { store } = createPlayerStore(media);

    expect((await getStatsReader(store.state).readStats())?.sourceUrl).toBe('https://example.com/a.m3u8');
  });

  it('times startup from the play request to the first frame', async () => {
    const video = createMockVideo();
    const { store } = createPlayerStore(video);

    expect((await getStatsReader(store.state).readStats())?.stalls).toBeUndefined();

    video.dispatchEvent(new Event('play'));
    vi.advanceTimersByTime(250);
    video.dispatchEvent(new Event('playing'));

    expect(await getStatsReader(store.state).readStats()).toMatchObject({ startupTime: 250, stalls: 0, stallTime: 0 });
  });

  it('counts stalls after playback starts, but not the loading a seek causes', async () => {
    const video = createMockVideo();
    const { store } = createPlayerStore(video);

    video.dispatchEvent(new Event('play'));
    video.dispatchEvent(new Event('playing'));

    video.dispatchEvent(new Event('waiting'));
    vi.advanceTimersByTime(1500);

    expect(await getStatsReader(store.state).readStats()).toMatchObject({ stalls: 1, stallTime: 1.5 });

    video.dispatchEvent(new Event('playing'));
    Object.defineProperty(video, 'seeking', { value: true, configurable: true });
    video.dispatchEvent(new Event('waiting'));
    vi.advanceTimersByTime(1000);

    expect(await getStatsReader(store.state).readStats()).toMatchObject({ stalls: 1, stallTime: 1.5 });
  });

  it('starts the session over when a new source loads', async () => {
    const video = createMockVideo();
    const { store } = createPlayerStore(video);

    video.dispatchEvent(new Event('play'));
    video.dispatchEvent(new Event('playing'));
    video.dispatchEvent(new Event('loadstart'));

    expect((await getStatsReader(store.state).readStats())?.stalls).toBeUndefined();
  });

  it('reports nothing once detached', async () => {
    const { store, detach } = createPlayerStore();

    detach();

    expect(await getStatsReader(store.state).readStats()).toBeUndefined();
  });
});
