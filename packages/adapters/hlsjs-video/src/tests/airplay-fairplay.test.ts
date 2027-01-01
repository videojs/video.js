import { type DrmSystemsConfig, MediaError } from '@videojs/media';
import type { Constructor } from '@videojs/utils/types';
import Hls from 'hls.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { HlsJsAirPlayFairPlayMixin } from '../airplay-fairplay';
import type { HlsEngineHost } from '../types';

const SRC = 'https://example.com/protected.m3u8';
const LICENSE_URL = 'https://license.test/fairplay';
const FAIRPLAY = { 'com.apple.fps': { licenseUrl: LICENSE_URL, serverCertificateUrl: 'https://license.test/appcert' } };

function createEngine(drmSystems: DrmSystemsConfig) {
  const listeners = new Map<string, Set<(...args: any[]) => void>>();

  return {
    url: SRC,
    config: { drmSystems },
    on(event: string, fn: (...args: any[]) => void) {
      if (!listeners.has(event)) listeners.set(event, new Set());

      listeners.get(event)!.add(fn);
    },
    emit(event: string, data?: unknown) {
      for (const fn of listeners.get(event) ?? []) fn(event, data);
    },
  };
}

class FakeHost extends EventTarget {
  target: HTMLMediaElement | null = null;

  constructor(readonly engine: ReturnType<typeof createEngine>) {
    super();
  }

  get error(): MediaError | null {
    return null;
  }
}

const Host = HlsJsAirPlayFairPlayMixin(FakeHost as unknown as Constructor<HlsEngineHost>) as unknown as typeof FakeHost;

const createSession = vi.fn((_type: string, _initData: BufferSource) => new EventTarget());

function setup({ drmSystems = FAIRPLAY as DrmSystemsConfig, wireless = true } = {}) {
  const video = document.createElement('video');
  let webkitKeys: unknown = null;
  let isWireless = false;

  const setMediaKeys = vi.fn(async () => {});
  const webkitSetMediaKeys = vi.fn((keys: unknown) => {
    webkitKeys = keys;
  });

  video.play = vi.fn(async () => {});
  video.setMediaKeys = setMediaKeys;
  Object.defineProperties(video, {
    currentSrc: { value: 'blob:https://example.com/1', configurable: true },
    paused: { value: false },
    mediaKeys: { value: {} },
    webkitKeys: { get: () => webkitKeys },
    webkitSetMediaKeys: { value: webkitSetMediaKeys },
    webkitCurrentPlaybackTargetIsWireless: { get: () => isWireless },
  });

  const engine = createEngine(drmSystems);
  const host = new Host(engine);
  const errors = vi.fn();

  host.addEventListener('error', errors);
  host.target = video;
  engine.emit(Hls.Events.MEDIA_ATTACHED, { media: video });
  video.currentTime = 12;
  video.dispatchEvent(new Event('timeupdate'));

  function setWireless(value: boolean) {
    isWireless = value;
    video.dispatchEvent(new Event('webkitcurrentplaybacktargetiswirelesschanged'));
  }

  if (wireless) setWireless(true);

  return { engine, host, video, errors, setMediaKeys, webkitSetMediaKeys, setWireless };
}

function fireKeyRequest(video: HTMLVideoElement) {
  video.dispatchEvent(Object.assign(new Event('webkitneedkey'), { initData: new ArrayBuffer(8) }));
}

async function settle() {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('HlsJsAirPlayFairPlayMixin', () => {
  beforeEach(() => {
    createSession.mockClear();
    vi.stubGlobal(
      'WebKitMediaKeys',
      class {
        createSession = createSession;
      }
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('licenses the receiver once hls.js detaches for AirPlay', async () => {
    const { engine, video, setMediaKeys, setWireless } = setup();

    setWireless(false);
    engine.emit(Hls.Events.MEDIA_DETACHED);
    await settle();

    expect(setMediaKeys).toHaveBeenCalledWith(null);
    expect(video.src).toBe(SRC);

    fireKeyRequest(video);
    await settle();

    expect(createSession).toHaveBeenCalledOnce();
  });

  it('restores the position and playback', async () => {
    const { engine, video } = setup();

    engine.emit(Hls.Events.MEDIA_DETACHED);
    await settle();
    video.currentTime = 0;
    video.dispatchEvent(new Event('loadedmetadata'));

    expect(video.currentTime).toBe(12);
    expect(video.play).toHaveBeenCalledOnce();
  });

  it.each([
    ['AirPlay is not active', { wireless: false }],
    ['the source has no FairPlay license server', { drmSystems: {} }],
  ])('leaves the element alone when %s', async (_name, options) => {
    const { engine, video, setMediaKeys } = setup(options);

    engine.emit(Hls.Events.MEDIA_DETACHED);
    await settle();

    expect(setMediaKeys).not.toHaveBeenCalled();
    expect(video.hasAttribute('src')).toBe(false);
  });

  it('leaves the element alone when hls.js re-attaches or the adapter detaches', async () => {
    const recovering = setup();

    recovering.engine.emit(Hls.Events.MEDIA_DETACHED);
    recovering.engine.emit(Hls.Events.MEDIA_ATTACHING);
    recovering.engine.emit(Hls.Events.MEDIA_ATTACHED, { media: recovering.video });

    const detaching = setup();

    detaching.engine.emit(Hls.Events.MEDIA_DETACHED);
    detaching.host.target = null;
    await settle();

    expect(recovering.video.hasAttribute('src')).toBe(false);
    expect(detaching.video.hasAttribute('src')).toBe(false);
  });

  it.each([Hls.Events.MEDIA_ATTACHING, Hls.Events.DESTROYING])('releases the legacy keys on %s', async (event) => {
    const { engine, video, webkitSetMediaKeys } = setup();

    engine.emit(Hls.Events.MEDIA_DETACHED);
    await settle();
    fireKeyRequest(video);
    await settle();
    engine.emit(event);

    expect(webkitSetMediaKeys).toHaveBeenLastCalledWith(null);

    createSession.mockClear();
    fireKeyRequest(video);
    await settle();

    expect(createSession).not.toHaveBeenCalled();
  });

  it('reports a failed key request until the next attach', async () => {
    const { engine, host, video, errors } = setup();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false }))
    );
    engine.emit(Hls.Events.MEDIA_DETACHED);
    await settle();
    fireKeyRequest(video);
    await settle();

    expect(errors).toHaveBeenCalledOnce();
    expect(host.error?.code).toBe(MediaError.MEDIA_ERR_ENCRYPTED);

    engine.emit(Hls.Events.MEDIA_ATTACHING);

    expect(host.error).toBeNull();
  });
});
