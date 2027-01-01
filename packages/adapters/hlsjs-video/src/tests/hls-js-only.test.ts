import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { HlsJsOnlyAdapter } from '../hls-js-only';

const OLD_SRC = 'https://example.com/old.m3u8';
const NEW_SRC = 'https://example.com/new.m3u8';

const mediaSources: FakeMediaSource[] = [];

class FakeMediaSource extends EventTarget {
  static isTypeSupported = () => true;

  readyState = 'closed';
  sourceBuffers = [];
  duration = Number.NaN;

  constructor() {
    super();
    mediaSources.push(this);
  }

  endOfStream() {}

  open() {
    this.readyState = 'open';
    this.dispatchEvent(new Event('sourceopen'));
  }

  close() {
    this.readyState = 'closed';
    this.dispatchEvent(new Event('sourceclose'));
  }
}

class PendingLoader {
  context = null;
  stats = { aborted: false, loading: { start: 0, first: 0, end: 0 } };

  load() {}
  abort() {}
  destroy() {}
}

const adapters: HlsJsOnlyAdapter[] = [];

function setup() {
  const video = document.createElement('video');

  Object.defineProperty(video, 'webkitCurrentPlaybackTargetIsWireless', { value: false, configurable: true });

  // jsdom's list is not an event target.
  Object.defineProperty(video, 'textTracks', {
    value: Object.assign(new EventTarget(), { length: 0, [Symbol.iterator]: [][Symbol.iterator] }),
    configurable: true,
  });

  const adapter = new HlsJsOnlyAdapter({ config: { loader: PendingLoader as never } });

  adapters.push(adapter);
  adapter.attach(video);
  adapter.src = OLD_SRC;

  return { adapter, video };
}

function sources(video: HTMLVideoElement) {
  return Array.from(video.querySelectorAll('source'), ({ src, type }) => ({ src, type }));
}

describe('HlsJsOnlyAdapter', () => {
  beforeEach(() => {
    let blobId = 0;

    vi.stubGlobal('MediaSource', FakeMediaSource);
    vi.stubGlobal('WebKitPlaybackTargetAvailabilityEvent', class {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
    URL.createObjectURL = () => `blob:https://example.com/${++blobId}`;
    URL.revokeObjectURL = () => {};
  });

  afterEach(() => {
    for (const adapter of adapters.splice(0)) adapter.destroy();

    mediaSources.length = 0;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete (URL as Partial<typeof URL>).createObjectURL;
    delete (URL as Partial<typeof URL>).revokeObjectURL;
  });

  it('offers Safari the HLS source after the MediaSource one', () => {
    const { video } = setup();

    mediaSources.at(-1)!.open();

    expect(video.hasAttribute('src')).toBe(false);
    expect(sources(video)).toEqual([
      { src: 'blob:https://example.com/1', type: 'video/mp4' },
      { src: OLD_SRC, type: 'application/x-mpegURL' },
    ]);
  });

  it('keeps the MediaSource on the src attribute without AirPlay support', () => {
    delete (globalThis as { WebKitPlaybackTargetAvailabilityEvent?: unknown }).WebKitPlaybackTargetAvailabilityEvent;

    const { video } = setup();

    mediaSources.at(-1)!.open();

    expect(video.src).toBe('blob:https://example.com/1');
    expect(sources(video)).toEqual([]);
  });

  it('replaces both sources when the source changes', () => {
    const { adapter, video } = setup();

    mediaSources.at(-1)!.open();
    adapter.src = NEW_SRC;
    mediaSources.at(-1)!.open();

    expect(sources(video)).toEqual([
      { src: 'blob:https://example.com/2', type: 'video/mp4' },
      { src: NEW_SRC, type: 'application/x-mpegURL' },
    ]);
  });

  it.each(['detach', 'engine destroy'])('resets the element and removes its sources on %s', (teardown) => {
    const { adapter, video } = setup();

    mediaSources.at(-1)!.open();

    const load = vi.mocked(video.load);

    load.mockClear();

    if (teardown === 'detach') adapter.detach();
    else adapter.engine!.destroy();

    expect(load).toHaveBeenCalled();
    expect(sources(video)).toEqual([]);
  });

  it('plays a new source after Safari moved the element to the AirPlay source', () => {
    const { adapter, video } = setup();
    const mediaSource = mediaSources.at(-1)!;

    mediaSource.open();

    Object.defineProperty(video, 'currentSrc', { value: OLD_SRC, configurable: true });
    mediaSource.close();

    expect(adapter.engine!.media).toBeNull();

    adapter.src = NEW_SRC;
    mediaSources.at(-1)!.open();

    expect(adapter.engine!.media).toBe(video);
    expect(sources(video)).toEqual([
      { src: 'blob:https://example.com/2', type: 'video/mp4' },
      { src: NEW_SRC, type: 'application/x-mpegURL' },
    ]);
  });
});
