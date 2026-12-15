import { HTMLVideoAdapter } from '@videojs/media/dom';
import Mux from 'mux-embed';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { MuxDataExtension } from '..';
import type { MuxDataOptions, MuxDataSdk } from '../types';

function createSdk() {
  const emit = vi.fn();
  const updateData = vi.fn();
  const addHLSJS = vi.fn();
  const removeHLSJS = vi.fn();
  const addDashJS = vi.fn();
  const removeDashJS = vi.fn();
  const destroy = vi.fn();
  let uuid = 0;

  // Like the real SDK, `monitor` installs a live handle on the element.
  const monitor = vi.fn((target: HTMLVideoElement, _options?: any) => {
    destroy.mockImplementation(() => {
      delete target.mux;
    });
    target.mux = { deleted: false, emit, updateData, addHLSJS, removeHLSJS, addDashJS, removeDashJS, destroy } as any;
  });

  const sdk = {
    monitor,
    utils: { now: () => 0, generateUUID: () => `uuid-${++uuid}` },
  } as unknown as MuxDataSdk;

  return { sdk, monitor, emit, updateData, addHLSJS, removeHLSJS, addDashJS, removeDashJS, destroy };
}

/** A real adapter whose `src` lives on the adapter, like the HLS adapters that play a `blob:` URL. */
class FakeAdapter extends HTMLVideoAdapter {
  #src = '';

  override get src() {
    return this.#src;
  }

  override set src(value: string) {
    this.#src = value;
  }
}

/**
 * Shaped like the hls.js- and dash.js-backed adapters: the same adapter, fronting a JS engine. Like the hls.js adapter,
 * it names the engine it picked per source on the instance.
 */
class FakeEngineAdapter extends FakeAdapter {
  engine: unknown = null;
  engineName: string | undefined = undefined;
}

/** Shaped like an adapter that always plays through one engine, which its class names. */
class FakeShakaAdapter extends FakeAdapter {
  static readonly engineName: string = 'shaka';
}

/**
 * Shaped like the SPF background-video Media: no `HTMLMediaAdapter`, just the element as `target`, a `src`, an SPF
 * engine, and the element's `loadstart` forwarded. No `currentSrc`, `readyState`, or `load()`.
 */
class FakeBackgroundVideoMedia extends EventTarget {
  static readonly engineName: string = 'spf-hls-background-video';
  readonly engine = {};
  src = '';
  #target: HTMLVideoElement | null = null;

  get target() {
    return this.#target;
  }

  attach(target: HTMLVideoElement) {
    this.#target = target;
    target.addEventListener('loadstart', () => this.dispatchEvent(new Event('loadstart')));
  }
}

/** Shaped like an hls.js instance, class statics included. */
class FakeHlsJsEngine {
  static Events = { MANIFEST_LOADED: 'hlsManifestLoaded' };
  static ErrorDetails = { MANIFEST_LOAD_ERROR: 'manifestLoadError' };
  static version = '1.6.15';
  levels: unknown[] = [];
  on() {}
  off() {}
}

/** Shaped like a dash.js `MediaPlayerClass`. */
class FakeDashJsEngine {
  getCurrentTrackFor() {
    return null;
  }
  getRepresentationsByType() {
    return [];
  }
  on() {}
  off() {}
}

/** An `ExtensionPlayer` like the one the player hands over, with a settable title. */
function createPlayer(title = '') {
  const listeners = new Set<() => void>();
  const player = {
    initTime: 1_000,
    title,
    subscribe(callback: () => void) {
      listeners.add(callback);

      return () => listeners.delete(callback);
    },
    setTitle(value: string) {
      player.title = value;

      for (const listener of listeners) listener();
    },
  };

  return player;
}

/** Attach `adapter` to a fresh `<video>` and hand it to the extension the way the player does. */
function attach(data: MuxDataExtension, adapter: FakeAdapter) {
  const video = document.createElement('video');

  adapter.attach(video);
  data.attach({ media: adapter, container: null });

  return video;
}

/** The test environment's `currentSrc` never reflects resource selection, so stand in for the browser's pick. */
function setCurrentSrc(video: HTMLVideoElement, value: string) {
  Object.defineProperty(video, 'currentSrc', { value, configurable: true });
}

// Syncing is deferred by a microtask so all props settle first.
async function settle() {
  await Promise.resolve();
  await Promise.resolve();
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('MuxDataExtension', () => {
  it('accepts a player software name', () => {
    expect(new MuxDataExtension({ playerSoftwareName: 'mux-video' }).playerSoftwareName).toBe('mux-video');
  });

  it('monitors the element behind the media with the configured data', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key', playerSoftwareName: 'mux-video' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    const video = attach(data, adapter);

    await settle();

    expect(monitor).toHaveBeenCalledWith(
      video,
      expect.objectContaining({
        data: expect.objectContaining({
          env_key: 'key',
          player_software_name: 'mux-video',
          player_software: 'mux-video',
          video_id: 'abc123',
        }),
      })
    );
  });

  it('reports the framework, the engine, and this extension as the player software by default', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk });

    data.framework = 'html';

    const video = attach(data, new FakeShakaAdapter());

    await settle();

    expect(data.playerSoftwareName).toBeUndefined();
    expect(monitor).toHaveBeenCalledWith(
      video,
      expect.objectContaining({
        data: expect.objectContaining({
          player_software_name: 'videojs-html-shaka',
          player_software: 'videojs-html-shaka',
          player_software_version: __PLAYER_VERSION__,
          player_mux_plugin_name: '@videojs/mux-data',
          player_mux_plugin_version: __PLAYER_VERSION__,
        }),
      })
    );
  });

  it('reports the browser as the engine for media with no JS engine', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk });
    const video = document.createElement('video');

    data.framework = 'react';
    data.attach({ media: video, container: null });

    await settle();

    expect(monitor).toHaveBeenCalledWith(
      video,
      expect.objectContaining({ data: expect.objectContaining({ player_software_name: 'videojs-react-browser' }) })
    );
  });

  it('renames the live view when a source change switches engines', async () => {
    const { sdk, monitor, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk });
    const adapter = new FakeEngineAdapter();

    data.framework = 'html';
    adapter.engineName = 'browser';
    adapter.src = 'https://stream.mux.com/abc123.m3u8';
    attach(data, adapter);
    await settle();

    expect(monitor).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ data: expect.objectContaining({ player_software_name: 'videojs-html-browser' }) })
    );

    adapter.engineName = 'hlsjs';
    adapter.src = 'https://stream.mux.com/def456.m3u8';
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);
    expect(updateData).toHaveBeenCalledWith({
      player_software_name: 'videojs-html-hlsjs',
      player_software: 'videojs-html-hlsjs',
    });

    updateData.mockClear();
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(updateData).not.toHaveBeenCalled();
  });

  it('reports a configured player software name over the default', async () => {
    const { sdk, monitor, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, playerSoftwareName: 'mux-video' });
    const adapter = new FakeEngineAdapter();

    data.framework = 'html';

    const video = attach(data, adapter);

    await settle();

    expect(monitor).toHaveBeenCalledWith(
      video,
      expect.objectContaining({ data: expect.objectContaining({ player_software_name: 'mux-video' }) })
    );

    // A configured name holds across engine switches.
    adapter.engineName = 'hlsjs';
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(updateData).not.toHaveBeenCalledWith(expect.objectContaining({ player_software_name: expect.anything() }));
  });

  it('updates the live view when the player software name changes', async () => {
    const { sdk, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk });

    data.framework = 'html';
    data.attach({ media: document.createElement('video'), container: null });

    await settle();

    data.playerSoftwareName = 'mux-video';

    expect(updateData).toHaveBeenCalledWith({ player_software_name: 'mux-video', player_software: 'mux-video' });

    data.playerSoftwareName = undefined;

    expect(updateData).toHaveBeenLastCalledWith({
      player_software_name: 'videojs-html-browser',
      player_software: 'videojs-html-browser',
    });
  });

  it('reports the time the player was created as the player init time', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk });
    const video = document.createElement('video');

    data.connect(createPlayer());
    data.attach({ media: video, container: null });

    await settle();

    expect(data.playerInitTime).toBe(1_000);
    expect(monitor).toHaveBeenCalledWith(
      video,
      expect.objectContaining({ data: expect.objectContaining({ player_init_time: 1_000 }) })
    );
  });

  it('prefers an explicit player init time over the player creation time', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, playerInitTime: 500 });
    const video = document.createElement('video');

    data.connect(createPlayer());
    data.attach({ media: video, container: null });

    await settle();

    expect(monitor).toHaveBeenCalledWith(
      video,
      expect.objectContaining({ data: expect.objectContaining({ player_init_time: 500 }) })
    );

    data.playerInitTime = undefined;

    expect(data.playerInitTime).toBe(1_000);
  });

  it('stops using the player creation time once released from the player', () => {
    const data = new MuxDataExtension();

    data.connect(createPlayer());
    data.disconnect();

    expect(data.playerInitTime).not.toBe(1_000);
  });

  it('reports the time it first attached when no player connected it', async () => {
    const { sdk, monitor } = createSdk();
    const now = vi.spyOn(sdk.utils, 'now').mockReturnValue(2_000);
    const data = new MuxDataExtension({ MuxDataSdk: sdk });
    const video = document.createElement('video');

    data.attach({ media: video, container: null });
    now.mockReturnValue(3_000);
    data.attach({ media: document.createElement('video'), container: null });
    data.attach({ media: video, container: null });

    await settle();

    expect(data.playerInitTime).toBe(2_000);
    expect(monitor).toHaveBeenLastCalledWith(
      video,
      expect.objectContaining({ data: expect.objectContaining({ player_init_time: 2_000 }) })
    );
  });

  it('sends the time it first attached when the SDK is set after attach', async () => {
    const { sdk, monitor } = createSdk();
    const now = vi.spyOn(Mux.utils, 'now').mockReturnValue(2_000);
    const data = new MuxDataExtension({ MuxDataSdk: undefined });
    const video = document.createElement('video');

    try {
      data.attach({ media: video, container: null });
      now.mockReturnValue(3_000);
      data.MuxDataSdk = sdk;

      await settle();

      expect(monitor).toHaveBeenCalledWith(
        video,
        expect.objectContaining({ data: expect.objectContaining({ player_init_time: 2_000 }) })
      );
    } finally {
      now.mockRestore();
    }
  });

  it('monitors a plain video element directly', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const video = document.createElement('video');

    video.src = 'https://example.com/video.mp4';
    data.attach({ media: video, container: null });

    await settle();

    expect(monitor).toHaveBeenCalledWith(
      video,
      expect.objectContaining({ data: expect.objectContaining({ video_id: 'https://example.com/video.mp4' }) })
    );
  });

  it('reads the selected source of a plain video that loads from source children', async () => {
    const { sdk, monitor, emit } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const video = document.createElement('video');

    // Resource selection from `<source>` children leaves `src` empty and reports the pick on `currentSrc`.
    setCurrentSrc(video, 'https://example.com/first.mp4');
    data.attach({ media: video, container: null });

    await settle();

    expect(monitor).toHaveBeenCalledWith(
      video,
      expect.objectContaining({ data: expect.objectContaining({ video_id: 'https://example.com/first.mp4' }) })
    );

    setCurrentSrc(video, 'https://example.com/second.mp4');
    video.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(emit).toHaveBeenCalledWith(
      'videochange',
      expect.objectContaining({ video_id: 'https://example.com/second.mp4' })
    );
  });

  it('does not treat a blob currentSrc as a video', async () => {
    const { sdk, monitor, emit } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    const video = attach(data, adapter);

    await settle();

    // The adapter cleared its source but the element still holds the MediaSource it was fed.
    adapter.src = '';
    setCurrentSrc(video, 'blob:https://example.com/0f3a');
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);
    expect(emit).not.toHaveBeenCalled();
  });

  it('does not monitor media without a native element behind it', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    data.attach({ media: adapter, container: null });

    await settle();

    expect(monitor).not.toHaveBeenCalled();
  });

  it('monitors a background video through the element it fronts', async () => {
    const { sdk, monitor, emit } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const media = new FakeBackgroundVideoMedia();
    const video = document.createElement('video');

    data.framework = 'html';

    media.src = 'https://stream.mux.com/abc123.m3u8';
    media.attach(video);
    data.attach({ media: media as any, container: null });

    await settle();

    expect(monitor).toHaveBeenCalledWith(
      video,
      expect.objectContaining({
        data: expect.objectContaining({
          player_software_name: 'videojs-html-spf-hls-background-video',
          video_id: 'abc123',
        }),
      })
    );

    media.src = 'https://stream.mux.com/def456.m3u8';
    video.dispatchEvent(new Event('loadstart'));

    await settle();

    expect(emit).toHaveBeenCalledWith('videochange', expect.objectContaining({ video_id: 'def456' }));
  });

  it('keeps the monitor across a same-source loadstart', async () => {
    const { sdk, monitor, emit, destroy } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();

    // e.g. remote playback engaging or a MediaSource re-attach reruns `load()`.
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);
    expect(destroy).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('emits videochange on the live monitor when the source changes', async () => {
    const { sdk, monitor, emit, destroy } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();

    adapter.src = 'https://stream.mux.com/def456.m3u8';
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);
    expect(destroy).not.toHaveBeenCalled();
    expect(emit).toHaveBeenCalledWith('videochange', expect.objectContaining({ video_id: 'def456' }));
  });

  it('names the pending view instead of changing videos when the first source arrives', async () => {
    const { sdk, monitor, emit, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    attach(data, adapter);
    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);

    adapter.src = 'https://stream.mux.com/abc123.m3u8';
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);
    expect(emit).not.toHaveBeenCalled();
    expect(updateData).toHaveBeenCalledWith(expect.objectContaining({ video_id: 'abc123' }));
  });

  it('emits videochange for a new video loaded after the source was cleared', async () => {
    const { sdk, monitor, emit } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();

    adapter.src = '';
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(emit).not.toHaveBeenCalled();

    adapter.src = 'https://stream.mux.com/def456.m3u8';
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('videochange', expect.objectContaining({ video_id: 'def456' }));
  });

  it('applies a metadata change to the live view', async () => {
    const { sdk, emit, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key', metadata: { video_title: 'Video A' } });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();
    updateData.mockClear();

    data.metadata = { video_title: 'Video A (edited)' };
    await settle();

    expect(updateData).toHaveBeenCalledExactlyOnceWith({ video_title: 'Video A (edited)' });
    expect(emit).not.toHaveBeenCalled();
  });

  it.each([
    ['before', 'metadata', 'source'],
    ['after', 'source', 'metadata'],
  ])('carries metadata set %s a source change into the new view only', async (_, first) => {
    const { sdk, emit, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key', metadata: { video_title: 'Video A' } });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();
    updateData.mockClear();

    const changeMetadata = () => (data.metadata = { video_title: 'Video B' });
    const changeSource = () => (adapter.src = 'https://stream.mux.com/def456.m3u8');

    if (first === 'metadata') {
      changeMetadata();
      changeSource();
    } else {
      changeSource();
      changeMetadata();
    }

    await settle();
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(updateData).not.toHaveBeenCalled();
    expect(emit).toHaveBeenCalledExactlyOnceWith(
      'videochange',
      expect.objectContaining({ video_id: 'def456', video_title: 'Video B' })
    );
  });

  it('holds a metadata change made while the source is cleared for the next video', async () => {
    const { sdk, emit, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key', metadata: { video_title: 'Video A' } });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();
    updateData.mockClear();

    adapter.src = '';
    data.metadata = { video_title: 'Video B' };
    await settle();

    expect(updateData).not.toHaveBeenCalled();

    adapter.src = 'https://stream.mux.com/def456.m3u8';
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(updateData).not.toHaveBeenCalled();
    expect(emit).toHaveBeenCalledWith('videochange', expect.objectContaining({ video_title: 'Video B' }));
  });

  it('reports the player title as the video title', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    data.connect(createPlayer('Player Title'));
    attach(data, adapter);
    await settle();

    expect(monitor.mock.calls[0]![1].data).toMatchObject({ video_title: 'Player Title' });
  });

  it('prefers a metadata video title over the player title', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key', metadata: { video_title: 'Metadata Title' } });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    data.connect(createPlayer('Player Title'));
    attach(data, adapter);
    await settle();

    expect(monitor.mock.calls[0]![1].data).toMatchObject({ video_title: 'Metadata Title' });
  });

  it('leaves the video title unset without a player title', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    data.connect(createPlayer());
    attach(data, adapter);
    await settle();

    expect(monitor.mock.calls[0]![1].data).not.toHaveProperty('video_title');
  });

  it('applies a player title change to the live view', async () => {
    const { sdk, emit, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key', metadata: { viewer_user_id: 'user-007' } });
    const adapter = new FakeEngineAdapter();
    const player = createPlayer('Title A');

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    data.connect(player);
    attach(data, adapter);
    await settle();
    updateData.mockClear();

    player.setTitle('Title B');
    await settle();

    expect(updateData).toHaveBeenCalledExactlyOnceWith({ viewer_user_id: 'user-007', video_title: 'Title B' });
    expect(emit).not.toHaveBeenCalled();
  });

  it('stops following the player title once released from the player', async () => {
    const { sdk, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();
    const player = createPlayer('Title A');

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    data.connect(player);
    attach(data, adapter);
    await settle();
    data.disconnect();
    updateData.mockClear();

    player.setTitle('Title B');
    await settle();

    expect(updateData).not.toHaveBeenCalled();
  });

  it('does not touch the live view when the player title changes under a metadata video title', async () => {
    const { sdk, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key', metadata: { video_title: 'Metadata Title' } });
    const adapter = new FakeEngineAdapter();
    const player = createPlayer('Title A');

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    data.connect(player);
    attach(data, adapter);
    await settle();
    updateData.mockClear();

    player.setTitle('Title B');
    await settle();

    expect(updateData).not.toHaveBeenCalledWith(expect.objectContaining({ video_title: 'Title B' }));
  });

  it('starts the new view with the player title current at the source change', async () => {
    const { sdk, emit, updateData } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();
    const player = createPlayer('Title A');

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    data.connect(player);
    attach(data, adapter);
    await settle();
    updateData.mockClear();

    player.setTitle('Title B');
    adapter.src = 'https://stream.mux.com/def456.m3u8';
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(updateData).not.toHaveBeenCalled();
    expect(emit).toHaveBeenCalledExactlyOnceWith(
      'videochange',
      expect.objectContaining({ video_id: 'def456', video_title: 'Title B' })
    );
  });

  it('hooks a new engine into the live monitor instead of re-monitoring', async () => {
    const { sdk, monitor, addHLSJS, removeHLSJS, destroy } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();

    // An engine rebuild with the same source reruns `load()` with a new instance.
    const engine = new FakeHlsJsEngine();

    adapter.engine = engine;
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);
    expect(destroy).not.toHaveBeenCalled();
    expect(addHLSJS).toHaveBeenCalledWith({ hlsjs: engine, Hls: FakeHlsJsEngine });

    const rebuilt = new FakeHlsJsEngine();

    adapter.engine = rebuilt;
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(removeHLSJS).toHaveBeenCalledTimes(1);
    expect(addHLSJS).toHaveBeenLastCalledWith({ hlsjs: rebuilt, Hls: FakeHlsJsEngine });
  });

  it('monitors a dash.js engine through the dash.js integration', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.engine = new FakeDashJsEngine();
    adapter.src = 'https://example.com/manifest.mpd';

    attach(data, adapter);

    await settle();

    const [, options] = monitor.mock.lastCall!;

    expect(options.dashjs).toBe(adapter.engine);
    expect(options).not.toHaveProperty('hlsjs');
    expect(options).not.toHaveProperty('Hls');
  });

  it('monitors an adapter with no engine from the media element alone', async () => {
    const { sdk, monitor } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeAdapter();

    adapter.src = 'https://example.com/video.mp4';

    attach(data, adapter);

    await settle();

    const [, options] = monitor.mock.lastCall!;

    expect(options).not.toHaveProperty('hlsjs');
    expect(options).not.toHaveProperty('Hls');
    expect(options).not.toHaveProperty('dashjs');
  });

  describe('source URL', () => {
    const MSE_STATE = { video_source_url: 'blob:https://example.com/0f3a', player_is_paused: false };

    // An engine without an integration is warned about in development.
    beforeEach(() => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    /** Run the element state the SDK read through the translator the extension handed to `monitor()`. */
    function translate(
      monitor: ReturnType<typeof createSdk>['monitor'],
      stateData: NonNullable<MuxDataOptions['data']>
    ) {
      const [, options] = monitor.mock.lastCall!;

      return options.stateDataTranslator(stateData);
    }

    /** Shaped like the SPF engine: a JS engine with no Mux Data integration, fed to the element as a `blob:`. */
    async function attachSpf(props: ConstructorParameters<typeof MuxDataExtension>[0] = {}) {
      const { sdk, monitor, emit } = createSdk();
      const data = new MuxDataExtension({ MuxDataSdk: sdk, ...props });
      const adapter = new FakeEngineAdapter();

      adapter.engine = {};
      adapter.src = 'https://stream.mux.com/abc123.m3u8';

      const video = attach(data, adapter);

      setCurrentSrc(video, MSE_STATE.video_source_url);
      await settle();

      return { monitor, emit, adapter };
    }

    it('reports the media source in place of the MediaSource URL for an engine without an integration', async () => {
      const { monitor } = await attachSpf();

      expect(translate(monitor, MSE_STATE)).toEqual({
        video_source_url: 'https://stream.mux.com/abc123.m3u8',
        player_is_paused: false,
      });
      expect(translate(monitor, { video_source_url: '' })).toEqual({
        video_source_url: 'https://stream.mux.com/abc123.m3u8',
      });
    });

    it('reports the new source after a source change', async () => {
      const { monitor, emit, adapter } = await attachSpf();

      adapter.src = 'https://stream.mux.com/def456.m3u8';
      adapter.dispatchEvent(new Event('loadstart'));
      await settle();

      expect(emit).toHaveBeenCalledWith('videochange', expect.objectContaining({ video_id: 'def456' }));
      expect(translate(monitor, MSE_STATE).video_source_url).toBe('https://stream.mux.com/def456.m3u8');
    });

    it('reports a caller-supplied source URL over the media source', async () => {
      const { monitor } = await attachSpf({ metadata: { video_source_url: 'https://cdn.example.com/abc123.m3u8' } });

      expect(translate(monitor, MSE_STATE).video_source_url).toBe('https://cdn.example.com/abc123.m3u8');
    });

    it('leaves the source URL an engine integration reports', async () => {
      const { sdk, monitor } = createSdk();
      const data = new MuxDataExtension({ MuxDataSdk: sdk });
      const adapter = new FakeEngineAdapter();
      const hlsState = { video_source_url: 'https://stream.mux.com/abc123/rendition.m3u8' };

      adapter.engine = new FakeHlsJsEngine();
      adapter.src = 'https://stream.mux.com/abc123.m3u8';

      attach(data, adapter);
      await settle();

      expect(monitor.mock.lastCall![1].hlsjs).toBe(adapter.engine);
      expect(translate(monitor, hlsState)).toEqual(hlsState);
    });

    // Runs the real SDK, so a release that stops calling the translator, or reads the source after it, is caught.
    // Beacons are captured from the transport and never sent.
    it('sends the media source on the beacons the real SDK builds', async () => {
      const sendBeacon = vi.fn((_url: string, _body: string) => true);
      const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(null, { status: 200 }));

      vi.stubGlobal('fetch', fetch);
      vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { sendBeacon }));

      const data = new MuxDataExtension({ MuxDataSdk: Mux, envKey: 'test-env-not-sent' });
      const adapter = new FakeEngineAdapter();

      adapter.engine = {};
      adapter.src = 'https://stream.mux.com/abc123.m3u8';

      const video = attach(data, adapter);

      setCurrentSrc(video, MSE_STATE.video_source_url);
      await settle();
      video.dispatchEvent(new Event('play'));
      data.destroy();
      await Promise.resolve();
      vi.unstubAllGlobals();

      const bodies = [
        ...sendBeacon.mock.calls.map(([, body]) => body),
        ...fetch.mock.calls.map(([, init]) => init?.body),
      ];
      const events = bodies.flatMap((body) => {
        const beacon: { events: { vsour?: string; vsohn?: string; vsodm?: string }[] } = JSON.parse(String(body));

        return beacon.events;
      });

      expect(events.length).toBeGreaterThan(0);
      expect(events.every(({ vsour }) => vsour === undefined || vsour === adapter.src)).toBe(true);
      expect(events.find(({ vsour }) => vsour)).toMatchObject({ vsohn: 'stream.mux.com', vsodm: 'mux.com' });
    });

    it('does not invent a source URL for media without one', async () => {
      const { monitor, adapter } = await attachSpf();

      adapter.src = '';

      expect(translate(monitor, MSE_STATE)).toEqual(MSE_STATE);
    });
  });

  it('keeps one view session id across video changes', async () => {
    const { sdk, monitor, emit } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();

    const [, options] = monitor.mock.lastCall!;
    const { view_session_id } = options.data;

    expect(view_session_id).toBeTruthy();

    adapter.src = 'https://stream.mux.com/def456.m3u8';
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(emit).toHaveBeenCalledWith('videochange', expect.objectContaining({ view_session_id }));
  });

  it('honors a caller-supplied view session id and never mutates caller metadata', async () => {
    const { sdk, monitor } = createSdk();
    const metadata = { view_session_id: 'caller-session', video_title: 'Some Title' };
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key', metadata });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();

    const [, options] = monitor.mock.lastCall!;

    expect(options.data).toEqual(expect.objectContaining({ view_session_id: 'caller-session' }));
    expect(metadata).toEqual({ view_session_id: 'caller-session', video_title: 'Some Title' });
  });

  it('does not write a generated view session id into caller metadata', async () => {
    const { sdk } = createSdk();
    const metadata = { video_title: 'Some Title' };
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key', metadata });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);
    await settle();

    expect(metadata).toEqual({ video_title: 'Some Title' });
  });

  it('re-monitors when the media swaps the element it fronts', async () => {
    const { sdk, monitor, destroy } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    const first = attach(data, adapter);

    await settle();

    const second = document.createElement('video');

    adapter.detach();
    adapter.attach(second);
    adapter.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(first.mux).toBeUndefined();
    expect(monitor).toHaveBeenCalledTimes(2);
    expect(monitor).toHaveBeenLastCalledWith(second, expect.anything());
  });

  it('follows the media the player attaches', async () => {
    const { sdk, monitor, emit, destroy } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk });
    const first = new FakeEngineAdapter();
    const second = new FakeEngineAdapter();

    first.src = 'https://stream.mux.com/abc123.m3u8';
    second.src = 'https://stream.mux.com/def456.m3u8';

    const firstVideo = attach(data, first);

    await settle();

    const secondVideo = attach(data, second);

    await settle();

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(firstVideo.mux).toBeUndefined();
    expect(monitor).toHaveBeenCalledTimes(2);
    expect(monitor).toHaveBeenLastCalledWith(
      secondVideo,
      expect.objectContaining({ data: expect.objectContaining({ video_id: 'def456' }) })
    );

    emit.mockClear();
    first.dispatchEvent(new Event('loadstart'));
    await settle();

    expect(emit).not.toHaveBeenCalled();
  });

  it('destroys active monitoring on destroy', async () => {
    const data = new MuxDataExtension();
    const video = document.createElement('video');
    const destroy = vi.fn();

    Object.defineProperty(video, 'mux', {
      value: { deleted: false, destroy, updateData: vi.fn() },
      writable: true,
      configurable: true,
    });

    data.attach({ media: video, container: null });
    await settle();
    data.destroy();

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(video.mux).toBeUndefined();
  });

  it('stops syncing after destroy', async () => {
    const { sdk, monitor, emit } = createSdk();
    const data = new MuxDataExtension({ MuxDataSdk: sdk, envKey: 'key' });
    const adapter = new FakeEngineAdapter();

    adapter.src = 'https://stream.mux.com/abc123.m3u8';

    attach(data, adapter);

    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);

    data.destroy();
    adapter.src = 'https://stream.mux.com/def456.m3u8';
    adapter.dispatchEvent(new Event('loadstart'));

    await settle();

    expect(monitor).toHaveBeenCalledTimes(1);
    expect(emit).not.toHaveBeenCalled();
  });
});
