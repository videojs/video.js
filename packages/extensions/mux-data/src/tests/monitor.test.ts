import Mux from 'mux-embed';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { monitorMedia } from '../monitor';
import type { MuxDataSdk } from '../types';

const STREAM_URL = 'https://stream.mux.com/abc123.m3u8';
const MSE_URL = 'blob:https://example.com/0f3a';

function createSdk() {
  const sdk = {
    init: vi.fn(),
    emit: vi.fn(),
    updateData: vi.fn(),
    addHLSJS: vi.fn(),
    removeHLSJS: vi.fn(),
    addDashJS: vi.fn(),
    removeDashJS: vi.fn(),
  };

  return { sdk, MuxDataSdk: sdk as unknown as MuxDataSdk };
}

/** The test environment's `currentSrc` never reflects resource selection, so stand in for the browser's pick. */
function setCurrentSrc(video: HTMLVideoElement, value: string) {
  Object.defineProperty(video, 'currentSrc', { value, configurable: true });
}

/** The state callback the integration handed to `init()`, as the SDK calls it on each read. */
function stateOf(sdk: ReturnType<typeof createSdk>['sdk']) {
  const [, options] = sdk.init.mock.lastCall!;

  return options.getStateData();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('monitorMedia', () => {
  it('starts a monitor for the element and announces the player', () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');

    monitorMedia(MuxDataSdk, video, { getSourceUrl: () => STREAM_URL, debug: true, data: { env_key: 'key' } });

    expect(sdk.init).toHaveBeenCalledExactlyOnceWith(
      video,
      expect.objectContaining({
        debug: true,
        getPlayheadTime: expect.any(Function),
        getStateData: expect.any(Function),
        data: expect.objectContaining({ env_key: 'key' }),
      })
    );
    expect(sdk.init.mock.lastCall![1]).not.toHaveProperty('getSourceUrl');
    expect(sdk.emit).toHaveBeenCalledExactlyOnceWith(video, 'playerready', undefined);
  });

  it('reports the source URL from the player, not the MediaSource URL the element holds', () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');
    let src = STREAM_URL;

    setCurrentSrc(video, MSE_URL);
    monitorMedia(MuxDataSdk, video, { getSourceUrl: () => src });

    expect(stateOf(sdk).video_source_url).toBe(STREAM_URL);

    src = 'https://stream.mux.com/def456.m3u8';

    expect(stateOf(sdk).video_source_url).toBe('https://stream.mux.com/def456.m3u8');
  });

  it("falls back to the element's source when the player reports none", () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');

    setCurrentSrc(video, 'https://example.com/video.mp4');
    monitorMedia(MuxDataSdk, video, { getSourceUrl: () => '' });

    expect(stateOf(sdk).video_source_url).toBe('https://example.com/video.mp4');
  });

  it('reports element state the way the SDK video monitor does', () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');

    video.autoplay = true;
    video.preload = 'metadata';
    video.poster = 'https://image.mux.com/abc123/thumbnail.webp';
    Object.defineProperty(video, 'duration', { value: 12.3456 });
    monitorMedia(MuxDataSdk, video, { getSourceUrl: () => STREAM_URL });

    expect(stateOf(sdk)).toMatchObject({
      player_is_paused: true,
      player_autoplay_on: true,
      player_preload_on: 'metadata',
      player_is_fullscreen: false,
      video_poster_url: 'https://image.mux.com/abc123/thumbnail.webp',
      video_source_duration: 12345,
    });
  });

  it('reports a player that is already playing', () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');

    Object.defineProperty(video, 'paused', { value: false });
    Object.defineProperty(video, 'readyState', { value: 4 });
    monitorMedia(MuxDataSdk, video, { getSourceUrl: () => STREAM_URL });

    expect(sdk.emit.mock.calls.map(([, type]) => type)).toEqual(['playerready', 'play', 'playing']);
  });

  it('forwards playback events from the element', () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');

    monitorMedia(MuxDataSdk, video, { getSourceUrl: () => STREAM_URL });
    sdk.emit.mockClear();

    for (const type of ['loadstart', 'play', 'playing', 'waiting', 'seeking', 'seeked', 'pause', 'ended']) {
      video.dispatchEvent(new Event(type));
    }

    expect(sdk.emit.mock.calls).toEqual(
      ['loadstart', 'play', 'playing', 'waiting', 'seeking', 'seeked', 'pause', 'ended'].map((type) => [
        video,
        type,
        undefined,
      ])
    );
  });

  it('reports media errors, except an aborted load', () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');
    let error: { code: number; message: string } | null = { code: 1, message: '' };

    Object.defineProperty(video, 'error', { get: () => error });
    monitorMedia(MuxDataSdk, video, { getSourceUrl: () => STREAM_URL });
    sdk.emit.mockClear();

    video.dispatchEvent(new Event('error'));
    error = { code: 3, message: 'PIPELINE_ERROR_DECODE' };
    video.dispatchEvent(new Event('error'));

    expect(sdk.emit).toHaveBeenCalledExactlyOnceWith(video, 'error', {
      player_error_code: 3,
      player_error_message: 'MEDIA_ERR_DECODE',
    });
  });

  it('reports picture-in-picture as a playback mode change', () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');

    monitorMedia(MuxDataSdk, video, { getSourceUrl: () => STREAM_URL });
    sdk.emit.mockClear();

    video.dispatchEvent(new Event('enterpictureinpicture'));
    video.dispatchEvent(new Event('leavepictureinpicture'));

    expect(sdk.emit.mock.calls.map(([, , data]) => data.player_playback_mode)).toEqual(['pip', 'standard']);
  });

  it('routes updates and engine hooks to its own monitor', () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');
    const monitor = monitorMedia(MuxDataSdk, video, { getSourceUrl: () => STREAM_URL });
    const hlsjs = {} as never;
    const dashjs = {} as never;

    monitor.updateData({ video_title: 'Video A' });
    monitor.emit('videochange', { video_id: 'def456' });
    monitor.addHLSJS({ hlsjs });
    monitor.removeHLSJS();
    monitor.addDashJS({ dashjs });
    monitor.removeDashJS();

    expect(sdk.updateData).toHaveBeenCalledWith(video, { video_title: 'Video A' });
    expect(sdk.emit).toHaveBeenLastCalledWith(video, 'videochange', { video_id: 'def456' });
    expect(sdk.addHLSJS).toHaveBeenCalledWith(video, { hlsjs });
    expect(sdk.removeHLSJS).toHaveBeenCalledWith(video);
    expect(sdk.addDashJS).toHaveBeenCalledWith(video, { dashjs });
    expect(sdk.removeDashJS).toHaveBeenCalledWith(video);
  });

  it('stops reporting once destroyed', () => {
    const { sdk, MuxDataSdk } = createSdk();
    const video = document.createElement('video');
    const monitor = monitorMedia(MuxDataSdk, video, { getSourceUrl: () => STREAM_URL });

    sdk.emit.mockClear();
    monitor.destroy();
    video.dispatchEvent(new Event('play'));

    expect(sdk.emit).toHaveBeenCalledExactlyOnceWith(video, 'destroy', undefined);
  });

  // Runs the real SDK, so a release that stops calling the state callback, or reads the source elsewhere, is caught.
  // Beacons are captured from the transport and never sent.
  it('sends the stream URL, hostname, and domain on the beacons the real SDK builds', async () => {
    const sendBeacon = vi.fn(() => true);
    const fetch = vi.fn(async () => new Response(null, { status: 200 }));

    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { sendBeacon }));

    const video = document.createElement('video');

    setCurrentSrc(video, MSE_URL);

    const monitor = monitorMedia(Mux, video, {
      getSourceUrl: () => STREAM_URL,
      data: { env_key: 'test-env-not-sent', video_id: 'abc123' },
    });

    video.dispatchEvent(new Event('play'));
    monitor.destroy();
    await Promise.resolve();

    const bodies = [...sendBeacon.mock.calls, ...fetch.mock.calls].map((call) => {
      const [, payload] = call as unknown[];
      const body = typeof payload === 'string' ? payload : (payload as RequestInit).body;

      return JSON.parse(String(body)) as { events: Record<string, unknown>[] };
    });
    const events = bodies.flatMap(({ events }) => events);

    expect(events.length).toBeGreaterThan(0);
    expect(events.every(({ vsour }) => vsour === undefined || vsour === STREAM_URL)).toBe(true);
    expect(events.some(({ vsour }) => vsour === STREAM_URL)).toBe(true);
    expect(events.find(({ vsour }) => vsour)).toMatchObject({ vsohn: 'stream.mux.com', vsodm: 'mux.com' });
  });
});
