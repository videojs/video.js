import { type Level, Player, type PlayerEventMap, type PlayerOptions, type VideoPresentation } from '@openmoq/playa';
import { isMediaVolumeCapable, MediaError, MediaReadyState } from '@videojs/media';
import { createPublicPromise, noop, type PublicPromise } from '@videojs/utils/function';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { OpenMoqAdapter, type OpenMoqSource } from '../index';

// The options each Player was built with, since Playa keeps them private.
const playerOptions = vi.hoisted((): PlayerOptions[] => []);

vi.mock('@openmoq/playa', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openmoq/playa')>();

  class Player extends actual.Player {
    constructor(...args: ConstructorParameters<typeof actual.Player>) {
      super(...args);
      playerOptions.push(args[1]);
    }
  }

  return { ...actual, Player };
});

const SOURCE: OpenMoqSource = { url: 'https://relay.example.com/moq', namespace: 'live' };
const OTHER_URL = 'https://relay.example.com/other';
const UNKNOWN_LIVE_VALUES = {
  streamType: 'unknown',
  duration: Number.NaN,
  targetLiveWindow: Number.NaN,
  liveEdgeStart: Number.NaN,
};
const LIVE_EVENTS = ['loadedmetadata', 'durationchange', 'streamtypechange', 'targetlivewindowchange', 'emptied'];
const RECOVERY_EVENTS = ['canplay', 'playing', 'canplaythrough'];
const STALL = { durationMs: 500 };
const ON_DEMAND_TRACK: CatalogVideoTrack = {
  name: 'video-720p',
  packaging: 'cmaf',
  isLive: false,
  trackDuration: 30_000,
};

type CatalogVideoTrack = Player['videoGroups'][number]['tracks'][number];

const adapters: OpenMoqAdapter[] = [];

afterEach(() => {
  for (const media of adapters.splice(0)) media.destroy();

  playerOptions.length = 0;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Mirrors the host template: the canvas Playa may draw into sits beside the video. */
function setup({ canvas = true } = {}) {
  const container = document.createElement('div');
  const video = document.createElement('video');
  const media = new OpenMoqAdapter();

  adapters.push(media);
  container.append(video);

  if (canvas) container.append(document.createElement('canvas'));

  media.attach(video);

  return media;
}

function nextEvent(target: EventTarget, type: string): Promise<void> {
  return new Promise((resolve) => {
    target.addEventListener(type, () => resolve(), { once: true });
  });
}

function recordEvents(target: EventTarget, types: string[]): string[] {
  const events: string[] = [];

  for (const type of types) target.addEventListener(type, () => events.push(type));

  return events;
}

function liveValues(media: OpenMoqAdapter) {
  const { streamType, duration, targetLiveWindow, liveEdgeStart } = media;

  return { streamType, duration, targetLiveWindow, liveEdgeStart };
}

/** Stubs the relay session out of `load()` and lets a test emit the events Playa would. */
function stubPlaya() {
  const handlers: { player: Player; event: string; handler: (data: never) => void; off: boolean }[] = [];
  const on = Player.prototype.on;

  vi.spyOn(Player.prototype, 'load').mockResolvedValue();
  vi.spyOn(Player.prototype, 'on').mockImplementation(function (this: Player, event, handler) {
    const entry = { player: this, event, handler, off: false };
    const unsubscribe = on.call(this, event, handler);

    handlers.push(entry);

    return () => {
      entry.off = true;
      unsubscribe();
    };
  });

  // Reaches every current listener of the newest Player, as the adapter and its track mixin both listen to some events.
  return <K extends keyof PlayerEventMap>(event: K, data: PlayerEventMap[K]): void => {
    const player = handlers.at(-1)?.player;

    for (const entry of handlers) {
      if (entry.player !== player || entry.event !== event || entry.off) continue;

      // SAFETY: The handler stored for `event` was registered by `on(event)`, so it takes this event's payload.
      entry.handler(data as never);
    }
  };
}

/** Holds each `load()` until the test settles it, in call order. */
function deferLoads(): PublicPromise<void>[] {
  const loads: PublicPromise<void>[] = [];

  vi.spyOn(Player.prototype, 'load').mockImplementation(() => {
    const load = createPublicPromise<void>();

    loads.push(load);
    return load;
  });

  return loads;
}

function stubCatalog(tracks: CatalogVideoTrack[]): void {
  vi.spyOn(Player.prototype, 'videoGroups', 'get').mockReturnValue([{ altGroup: 1, tracks }]);
}

function level(index: number, trackName: string): Level {
  return { index, trackName, label: trackName, codec: 'avc1.640028', width: 1280, height: 720, bitrate: 1_000_000 };
}

/** Playa's order up to the catalog: `statechange` to `loading`, then `ready`. */
async function loadMetadata(media: OpenMoqAdapter, emit: ReturnType<typeof stubPlaya>): Promise<void> {
  media.source = SOURCE;
  await nextEvent(media, 'loadstart');

  emit('statechange', { state: 'loading' });
  emit('ready', { levels: [], audioTracks: [] });
}

/** Plays a loaded live stream from 12.5 s and pauses it, with Playa's state order. */
async function playThenPause(media: OpenMoqAdapter, emit: ReturnType<typeof stubPlaya>): Promise<void> {
  const state = vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('playing');

  vi.spyOn(Player.prototype, 'currentTime', 'get').mockReturnValue(12_500);
  await loadMetadata(media, emit);
  emit('statechange', { state: 'playing' });
  emit('playing', {});
  state.mockReturnValue('paused');
  emit('statechange', { state: 'paused' });
  emit('pause', {});
}

/** Plays a loaded stream from 12.5 s up to Playa's first frame on the given surface. */
async function startPlaying(
  media: OpenMoqAdapter,
  emit: ReturnType<typeof stubPlaya>,
  mediaType: 'video' | 'canvas' = 'video'
) {
  const state = vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('playing');
  const currentTime = vi.spyOn(Player.prototype, 'currentTime', 'get').mockReturnValue(12_500);

  vi.spyOn(Player.prototype, 'activeMediaType', 'get').mockReturnValue(mediaType);
  await loadMetadata(media, emit);
  emit('statechange', { state: 'playing' });
  emit('playing', {});

  return { state, currentTime };
}

function presentation(renderedAtUs: number): VideoPresentation {
  return { frameTimestampUs: null, timestampDomain: 'unknown', renderedAtUs };
}

/** Without WebTransport in jsdom, a load fails, or is cut short by destroy, within a task. */
function flush(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * The Web Audio surface Playa touches, which jsdom lacks. jsdom also lacks WebCodecs and MSE, so Playa takes the LOC
 * path.
 */
class FakeAudioContext {
  static instances: FakeAudioContext[] = [];

  state: AudioContextState = 'suspended';
  destination = {};
  resume = vi.fn(async () => {
    this.state = 'running';
  });

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  createGain() {
    return { gain: { value: 1 }, connect: vi.fn() };
  }

  async close() {
    this.state = 'closed';
  }
}

/** An `AudioContext` whose `resume()` settles only when the test calls `start()`. */
class DeferredAudioContext extends FakeAudioContext {
  start = () => {};

  override resume = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        this.start = () => {
          this.state = 'running';
          resolve();
        };
      })
  );
}

/** An `AudioContext` the browser refuses to start, as without a user gesture. */
class RejectingAudioContext extends FakeAudioContext {
  override resume = vi.fn(async () => {
    throw new DOMException('Not allowed', 'NotAllowedError');
  });
}

describe('OpenMoqAdapter', () => {
  describe('attach', () => {
    it('plays CMAF on a video without a sibling canvas', async () => {
      const emit = stubPlaya();
      const media = setup({ canvas: false });
      const events = recordEvents(media, ['loadstart', 'loadedmetadata', 'playing', 'error']);

      await startPlaying(media, emit, 'video');

      expect(media.engine).toBeInstanceOf(Player);
      // Playa takes a canvas it can never draw a visible frame on, instead of crashing on null in a teardown race.
      expect(playerOptions.at(-1)?.canvas).toMatchObject({ isConnected: false });
      expect(events).toEqual(['loadstart', 'loadedmetadata', 'playing']);
      expect(media.paused).toBe(false);
      expect(media.target!.hidden).toBe(false);
    });

    it('plays audio-only LOC on a video without a sibling canvas', async () => {
      const emit = stubPlaya();
      const media = setup({ canvas: false });

      vi.spyOn(Player.prototype, 'activeMediaType', 'get').mockReturnValue('canvas');
      vi.spyOn(Player.prototype, 'levels', 'get').mockReturnValue([]);
      await loadMetadata(media, emit);

      expect(media.error).toBeNull();
      expect(media.engine).toBeInstanceOf(Player);
      expect(media.readyState).toBe(MediaReadyState.HAVE_METADATA);
      expect(media.target!.hidden).toBe(false);
    });

    it('takes a canvas added after attach on the next load', async () => {
      const emit = stubPlaya();
      const media = setup({ canvas: false });
      const video = media.target!;
      const canvas = document.createElement('canvas');

      vi.spyOn(Player.prototype, 'activeMediaType', 'get').mockReturnValue('canvas');
      vi.spyOn(Player.prototype, 'levels', 'get').mockReturnValue([level(0, 'video-720p')]);
      vi.spyOn(Player.prototype, 'currentLevel', 'get').mockReturnValue(0);
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      video.parentNode!.append(canvas);
      media.load();
      await nextEvent(media, 'loadstart');
      emit('statechange', { state: 'loading' });
      emit('ready', { levels: [], audioTracks: [] });

      expect(media.error).toBeNull();
      expect(video.hidden).toBe(true);
      expect(canvas).toMatchObject({ hidden: false, width: 1280, height: 720 });
    });
  });

  describe('detach', () => {
    it('destroys the Player and ignores its load failing afterwards', async () => {
      const media = setup();
      const onError = vi.fn();

      media.addEventListener('error', onError);
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const player = media.engine;

      media.detach();
      await flush();

      expect(media.engine).toBeNull();
      expect(player?.state).toBe('idle');
      expect(onError).not.toHaveBeenCalled();
    });
  });

  describe('src', () => {
    it('keeps the rest of the source', () => {
      const media = new OpenMoqAdapter();

      media.source = { ...SOURCE, catalogTrackName: 'catalog' };
      media.src = OTHER_URL;

      expect(media.source).toEqual({ ...SOURCE, catalogTrackName: 'catalog', url: OTHER_URL });
    });

    it('warns that src alone loads nothing without a source namespace', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const media = new OpenMoqAdapter();

      media.src = OTHER_URL;

      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0]![0]).toContain('namespace');

      warn.mockClear();
      media.source = SOURCE;
      media.src = OTHER_URL;

      expect(warn).not.toHaveBeenCalled();
    });

    it('clears the source and drops the load in flight when emptied', async () => {
      const media = setup();
      const onError = vi.fn();

      media.addEventListener('error', onError);
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const player = media.engine;

      media.src = '';
      await flush();

      expect(media.source).toBeNull();
      expect(media.engine).toBeNull();
      expect(player?.state).toBe('idle');
      expect(onError).not.toHaveBeenCalled();
    });
  });

  describe('source', () => {
    it('builds a Playa Player and fires loadstart', async () => {
      const media = setup();
      const loadstart = nextEvent(media, 'loadstart');

      media.source = SOURCE;
      await loadstart;

      expect(media.engine).toBeInstanceOf(Player);
    });

    it('destroys the previous Player before building one for a new source', async () => {
      const media = setup();
      const emptied = vi.fn();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const previous = media.engine;

      media.addEventListener('emptied', emptied);
      media.source = { ...SOURCE, url: OTHER_URL };
      await nextEvent(media, 'loadstart');

      expect(emptied).toHaveBeenCalledOnce();
      expect(previous?.state).toBe('idle');
      expect(media.engine).toBeInstanceOf(Player);
      expect(media.engine).not.toBe(previous);
    });

    it('keeps the Player for a source equal field by field, a certHash by its bytes', async () => {
      stubPlaya();
      const media = setup();
      const certHash = () => new Uint8Array([0x3b, 0x59, 0x05, 0x2b]).buffer;
      const events = recordEvents(media, ['loadstart', 'emptied', 'sourcechange']);

      media.source = { ...SOURCE, catalogTrackName: 'catalog', certHash: certHash(), draftVersion: 18 };
      await nextEvent(media, 'loadstart');

      const engine = media.engine;

      media.source = { ...SOURCE, catalogTrackName: 'catalog', certHash: certHash(), draftVersion: 18 };
      media.src = SOURCE.url;
      await flush();

      expect(media.engine).toBe(engine);
      expect(events).toEqual(['sourcechange', 'loadstart']);
    });

    it.each<[string, Partial<OpenMoqSource>]>([
      ['url', { url: OTHER_URL }],
      ['namespace', { namespace: 'other' }],
      ['catalogTrackName', { catalogTrackName: 'other' }],
      ['certHash', { certHash: new Uint8Array([0x3b, 0x59, 0x05, 0x2c]).buffer }],
      ['certHash length', { certHash: new Uint8Array([0x3b, 0x59, 0x05, 0x2b, 0x00]).buffer }],
      ['draftVersion', { draftVersion: 14 }],
      // SAFETY: a PlayerOptions field beside the typed ones, which the Player also receives.
      ['field beside the typed ones', { autoplay: true } as Partial<OpenMoqSource>],
    ])('builds a new Player when the %s differs', async (_field, change) => {
      stubPlaya();
      const media = setup();
      const initial: OpenMoqSource = {
        ...SOURCE,
        catalogTrackName: 'catalog',
        certHash: new Uint8Array([0x3b, 0x59, 0x05, 0x2b]).buffer,
        draftVersion: 18,
      };

      media.source = initial;
      await nextEvent(media, 'loadstart');

      const previous = media.engine;
      const emptied = vi.fn();

      media.addEventListener('emptied', emptied);
      media.source = { ...initial, ...change };
      await nextEvent(media, 'loadstart');

      expect(emptied).toHaveBeenCalledOnce();
      expect(media.engine).not.toBe(previous);
    });

    it('reconnects an equal source on load()', async () => {
      stubPlaya();
      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const previous = media.engine;

      media.source = { ...SOURCE };
      media.load();
      await nextEvent(media, 'loadstart');

      expect(media.engine).not.toBe(previous);
    });

    it.each([
      { name: 'the source is cleared', end: (media: OpenMoqAdapter) => (media.source = null) },
      { name: 'it detaches', end: (media: OpenMoqAdapter) => media.detach() },
    ])('shows the video and hides a blank canvas when $name after LOC', async ({ end }) => {
      const emit = stubPlaya();
      const media = setup();
      const video = media.target!;
      const canvas = video.parentNode!.querySelector('canvas')!;

      vi.spyOn(Player.prototype, 'activeMediaType', 'get').mockReturnValue('canvas');
      vi.spyOn(Player.prototype, 'levels', 'get').mockReturnValue([level(0, 'video-720p')]);
      vi.spyOn(Player.prototype, 'currentLevel', 'get').mockReturnValue(0);
      await loadMetadata(media, emit);

      expect(video.hidden).toBe(true);
      expect(canvas).toMatchObject({ hidden: false, width: 1280, height: 720 });

      end(media);

      expect(video.hidden).toBe(false);
      expect(canvas).toMatchObject({ hidden: true, width: 0, height: 0 });
      // The host's stylesheet enforces `hidden`; the adapter writes no inline `display`.
      expect([video.style.display, canvas.style.display]).toEqual(['', '']);
    });
  });

  describe('error', () => {
    it('reports a failed load as a fatal network error', async () => {
      const media = setup();
      const onError = vi.fn();

      media.addEventListener('error', onError);
      media.source = SOURCE;
      await flush();

      expect(onError).toHaveBeenCalledOnce();
      expect(media.error).toMatchObject({ code: MediaError.MEDIA_ERR_NETWORK, fatal: true });
    });

    it('clears for a new source and reports its failure again', async () => {
      const media = setup();
      const onError = vi.fn();

      media.addEventListener('error', onError);
      media.source = SOURCE;
      await flush();

      media.src = OTHER_URL;

      expect(media.error).toBeNull();

      await flush();

      expect(onError).toHaveBeenCalledTimes(2);
    });

    it('destroys the Player of a failed load and keeps currentSrc and the error', async () => {
      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const player = media.engine;

      await flush();

      expect(media.engine).toBeNull();
      expect(player?.state).toBe('idle');
      expect(media.currentSrc).toBe(SOURCE.url);
      expect(media.error).toMatchObject({ code: MediaError.MEDIA_ERR_NETWORK, fatal: true });
    });

    it('fires emptied and clears currentSrc when the source is cleared after a failed load', async () => {
      const media = setup();
      const emptied = vi.fn();

      media.source = SOURCE;
      await flush();
      media.addEventListener('emptied', emptied);
      media.source = null;

      expect(emptied).toHaveBeenCalledOnce();
      expect(media.currentSrc).toBe('');
      expect(media.error).toBeNull();
    });

    it('fails LOC video without a canvas once, as an unsupported source, and releases the Player', async () => {
      const emit = stubPlaya();
      const loads = deferLoads();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const media = setup({ canvas: false });
      const events = recordEvents(media, ['error', 'loadedmetadata']);

      vi.spyOn(Player.prototype, 'activeMediaType', 'get').mockReturnValue('canvas');
      vi.spyOn(Player.prototype, 'levels', 'get').mockReturnValue([level(0, 'video-720p')]);
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const player = media.engine;

      emit('statechange', { state: 'loading' });
      // Playa announces the levels right after `ready`, in the same call.
      emit('ready', { levels: [], audioTracks: [] });
      emit('levelsloaded', { levels: [level(0, 'video-720p')] });
      loads[0]!.reject(new Error('Player destroyed'));
      await flush();

      expect(events).toEqual(['error']);
      expect([media.videoRenditions.length, media.audioTracks.length]).toEqual([0, 0]);
      expect(media.error).toMatchObject({
        code: MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED,
        fatal: true,
        message: expect.stringContaining('<canvas>'),
        data: { reason: 'canvas-required' },
      });
      expect(warn).toHaveBeenCalledOnce();
      expect(media.engine).toBeNull();
      expect(player?.state).toBe('idle');
      expect(media.currentSrc).toBe(SOURCE.url);
      expect(media.target!.hidden).toBe(false);
      await expect(media.play()).resolves.toBeUndefined();
    });

    it('fails a switch to LOC video without a canvas the same way', async () => {
      const emit = stubPlaya();
      const media = setup({ canvas: false });
      const onError = vi.fn();
      const activeMediaType = vi.spyOn(Player.prototype, 'activeMediaType', 'get').mockReturnValue('video');

      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(Player.prototype, 'levels', 'get').mockReturnValue([level(0, 'video-720p')]);
      media.addEventListener('error', onError);
      await loadMetadata(media, emit);

      expect(media.error).toBeNull();

      activeMediaType.mockReturnValue('canvas');
      emit('qualitychange', { level: level(0, 'video-720p'), auto: false });

      expect(onError).toHaveBeenCalledOnce();
      expect(media.error).toMatchObject({ code: MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED, fatal: true });
      expect(media.engine).toBeNull();
    });

    it('keeps the fatal error Playa reported for the failed load', async () => {
      const emit = stubPlaya();
      const loads = deferLoads();
      const media = setup();
      const onError = vi.fn();

      media.addEventListener('error', onError);
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      emit('error', { severity: 'fatal', code: 1, message: 'Catalog subscription refused' });
      loads[0]!.reject(new Error('Catalog subscription refused'));
      await flush();

      expect(onError).toHaveBeenCalledOnce();
      expect(media.engine).toBeNull();
      expect(media.error).toMatchObject({ code: MediaError.MEDIA_ERR_CUSTOM, data: { playaErrorCode: 1 } });
    });
  });

  describe('live state', () => {
    it('is unknown with every live value NaN before metadata', async () => {
      stubPlaya();

      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      expect(liveValues(media)).toEqual(UNKNOWN_LIVE_VALUES);
    });

    it('turns live on metadata, with a live edge at the playback position', async () => {
      const emit = stubPlaya();
      const media = setup();
      const events = recordEvents(media, LIVE_EVENTS);

      vi.spyOn(Player.prototype, 'currentTime', 'get').mockReturnValue(12_500);
      await loadMetadata(media, emit);

      expect(events).toEqual(['loadedmetadata', 'durationchange', 'streamtypechange', 'targetlivewindowchange']);
      expect(liveValues(media)).toEqual({
        streamType: 'live',
        duration: Number.POSITIVE_INFINITY,
        targetLiveWindow: 0,
        liveEdgeStart: 12.5,
      });
    });

    it.each([
      { from: 'playing', events: ['timeupdate', 'pause', 'ended'] },
      { from: 'paused', events: ['timeupdate', 'ended'] },
    ] as const)('has no live edge once Playa ends while $from', async ({ from, events: expected }) => {
      const emit = stubPlaya();
      const media = setup();

      await loadMetadata(media, emit);
      emit('statechange', { state: from });

      const events = recordEvents(media, ['timeupdate', 'pause', 'ended']);

      emit('statechange', { state: 'ended' });
      emit('ended', {});

      expect(events).toEqual(expected);
      expect(liveValues(media)).toEqual({
        streamType: 'live',
        duration: Number.POSITIVE_INFINITY,
        targetLiveWindow: 0,
        liveEdgeStart: Number.NaN,
      });
    });

    it('fires no change when Playa is ready again', async () => {
      const emit = stubPlaya();
      const media = setup();

      await loadMetadata(media, emit);

      const events = recordEvents(media, LIVE_EVENTS);

      emit('ready', { levels: [], audioTracks: [] });

      expect(events).toEqual([]);
    });

    it('resets before emptied when the source is cleared', async () => {
      const emit = stubPlaya();
      const media = setup();

      await loadMetadata(media, emit);

      const events = recordEvents(media, LIVE_EVENTS);

      media.source = null;

      expect(events).toEqual(['streamtypechange', 'targetlivewindowchange', 'emptied']);
      expect(liveValues(media)).toEqual(UNKNOWN_LIVE_VALUES);
    });

    it('resets on detach', async () => {
      const emit = stubPlaya();
      const media = setup();

      await loadMetadata(media, emit);

      const events = recordEvents(media, LIVE_EVENTS);

      media.detach();

      expect(events).toEqual(['streamtypechange', 'targetlivewindowchange']);
      expect(liveValues(media)).toEqual(UNKNOWN_LIVE_VALUES);
    });
  });

  describe('streamType', () => {
    it('is on-demand for an on-demand catalog track, with its duration and no live window', async () => {
      const emit = stubPlaya();
      const media = setup();
      const events = recordEvents(media, LIVE_EVENTS);

      stubCatalog([ON_DEMAND_TRACK]);
      await loadMetadata(media, emit);

      expect(events).toEqual(['loadedmetadata', 'durationchange', 'streamtypechange']);
      expect(liveValues(media)).toEqual({
        streamType: 'on-demand',
        duration: 30,
        targetLiveWindow: Number.NaN,
        liveEdgeStart: Number.NaN,
      });
    });

    it('has no duration for an on-demand track without one', async () => {
      const emit = stubPlaya();
      const media = setup();

      stubCatalog([{ name: 'video-720p', packaging: 'cmaf', isLive: false }]);
      await loadMetadata(media, emit);

      expect(media.streamType).toBe('on-demand');
      expect(media.duration).toBeNaN();
    });

    it('follows the catalog track of the current level', async () => {
      const emit = stubPlaya();
      const media = setup();

      stubCatalog([{ name: 'video-1080p', packaging: 'cmaf', isLive: true }, ON_DEMAND_TRACK]);
      vi.spyOn(Player.prototype, 'levels', 'get').mockReturnValue([level(0, 'video-1080p'), level(1, 'video-720p')]);
      vi.spyOn(Player.prototype, 'currentLevel', 'get').mockReturnValue(1);
      await loadMetadata(media, emit);

      expect(media.streamType).toBe('on-demand');
    });

    it('resets from on-demand without a live window change when the source is cleared', async () => {
      const emit = stubPlaya();
      const media = setup();

      stubCatalog([ON_DEMAND_TRACK]);
      await loadMetadata(media, emit);

      const events = recordEvents(media, LIVE_EVENTS);

      media.source = null;

      expect(events).toEqual(['streamtypechange', 'emptied']);
      expect(liveValues(media)).toEqual(UNKNOWN_LIVE_VALUES);
    });
  });

  describe('liveEdgeStart', () => {
    it('runs on wall time from the first playing on CMAF, ahead of a stopped playhead', async () => {
      const emit = stubPlaya();
      const media = setup();
      const now = vi.spyOn(performance, 'now').mockReturnValue(1_000);
      const currentTime = vi.spyOn(Player.prototype, 'currentTime', 'get').mockReturnValue(12_500);

      vi.spyOn(Player.prototype, 'activeMediaType', 'get').mockReturnValue('video');
      vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('playing');
      await loadMetadata(media, emit);
      emit('playing', {});
      now.mockReturnValue(4_000);

      expect(media.liveEdgeStart).toBe(15.5);

      currentTime.mockReturnValue(13_000);
      emit('play', {});

      expect(media.liveEdgeStart).toBe(15.5);
    });

    it('restarts from the playback position on every playing on LOC', async () => {
      const emit = stubPlaya();
      const media = setup();
      const now = vi.spyOn(performance, 'now').mockReturnValue(1_000);

      vi.spyOn(Player.prototype, 'currentTime', 'get').mockReturnValue(12_500);
      vi.spyOn(Player.prototype, 'activeMediaType', 'get').mockReturnValue('canvas');
      vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('playing');
      await loadMetadata(media, emit);
      emit('playing', {});
      now.mockReturnValue(4_000);
      emit('play', {});
      now.mockReturnValue(5_000);

      expect(media.liveEdgeStart).toBe(13.5);
    });

    it('restarts from the new playback position when a LOC stall recovers', async () => {
      const emit = stubPlaya();
      const media = setup();
      const now = vi.spyOn(performance, 'now').mockReturnValue(1_000);
      const videoPresentation = vi
        .spyOn(Player.prototype, 'videoPresentation', 'get')
        .mockReturnValue(presentation(1_000_000));
      const { currentTime } = await startPlaying(media, emit, 'canvas');

      emit('stall', STALL);
      currentTime.mockReturnValue(14_000);
      now.mockReturnValue(5_000);
      videoPresentation.mockReturnValue(presentation(2_500_000));
      emit('timeupdate', { currentTime: 14_000 });
      now.mockReturnValue(6_000);

      expect(media.liveEdgeStart).toBe(15);
    });

    it('follows the playback position again for a new source until it plays', async () => {
      const emit = stubPlaya();
      const media = setup();
      const now = vi.spyOn(performance, 'now').mockReturnValue(1_000);

      vi.spyOn(Player.prototype, 'currentTime', 'get').mockReturnValue(12_500);
      vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('playing');
      await loadMetadata(media, emit);
      emit('playing', {});
      now.mockReturnValue(4_000);
      media.load();
      await nextEvent(media, 'loadstart');
      emit('statechange', { state: 'loading' });
      emit('ready', { levels: [], audioTracks: [] });

      expect(media.liveEdgeStart).toBe(12.5);
    });
  });

  describe('duration', () => {
    it('stays Infinity when Playa reports a duration', async () => {
      const emit = stubPlaya();
      const media = setup();

      await loadMetadata(media, emit);

      const events = recordEvents(media, LIVE_EVENTS);

      vi.spyOn(Player.prototype, 'duration', 'get').mockReturnValue(5_000);
      emit('durationchange', { duration: 5_000 });

      expect(media.duration).toBe(Number.POSITIVE_INFINITY);
      expect(events).toEqual([]);
    });
  });

  describe('play', () => {
    beforeEach(() => {
      vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('loading');
    });

    it('rejects a pending play with AbortError when the source changes', async () => {
      deferLoads();

      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const playing = media.play();

      media.source = { ...SOURCE, url: OTHER_URL };

      await expect(playing).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
      await expect(playing).rejects.toBeInstanceOf(DOMException);
    });

    it('does not start the new source until play is called again', async () => {
      const loads = deferLoads();
      const play = vi.spyOn(Player.prototype, 'play').mockImplementation(noop);
      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.play().catch(noop);
      media.source = { ...SOURCE, url: OTHER_URL };
      await nextEvent(media, 'loadstart');

      for (const load of loads) load.resolve();

      await flush();

      expect(play).not.toHaveBeenCalled();

      await media.play();

      expect(play).toHaveBeenCalledOnce();
    });

    it.each(['load', 'detach'] as const)('rejects a pending play with AbortError on %s', async (method) => {
      deferLoads();

      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const playing = media.play();

      media[method]();

      await expect(playing).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
    });

    it('rejects a play on a loaded source with AbortError when the source changes in the same task', async () => {
      stubPlaya();

      const play = vi.spyOn(Player.prototype, 'play').mockImplementation(noop);
      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      await flush();

      const playing = media.play();

      media.source = { ...SOURCE, url: OTHER_URL };

      await expect(playing).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
      expect(play).not.toHaveBeenCalled();
    });

    it('plays the source it was called for once it loads', async () => {
      const loads = deferLoads();
      const play = vi.spyOn(Player.prototype, 'play').mockImplementation(noop);
      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const playing = media.play();

      loads[0]!.resolve();
      await playing;

      expect(play).toHaveBeenCalledOnce();
    });

    it('fires play then playing, without waiting, when it resumes with future data', async () => {
      const emit = stubPlaya();
      const media = setup();

      await playThenPause(media, emit);

      const events = recordEvents(media, ['play', 'waiting', 'playing']);

      vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('playing');
      emit('statechange', { state: 'playing' });
      emit('play', {});

      expect(events).toEqual(['play', 'playing']);
    });
  });

  describe('pause', () => {
    it('fires timeupdate before pause, as a media element does', async () => {
      const emit = stubPlaya();
      const media = setup();

      await loadMetadata(media, emit);
      emit('statechange', { state: 'playing' });

      const events = recordEvents(media, ['timeupdate', 'pause']);

      emit('statechange', { state: 'paused' });
      emit('pause', {});

      expect(events).toEqual(['timeupdate', 'pause']);
    });

    it('fires progress every second on live, so the live edge is read again as it moves away', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });

      const emit = stubPlaya();
      const media = setup();
      const edges: number[] = [];

      await playThenPause(media, emit);
      media.addEventListener('progress', () => edges.push(media.liveEdgeStart));
      vi.advanceTimersByTime(6_000);

      expect(edges).toEqual([13.5, 14.5, 15.5, 16.5, 17.5, 18.5]);
    });

    it.each(['playing', 'ended'] as const)('stops firing progress on %s', async (state) => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

      const emit = stubPlaya();
      const media = setup();

      await playThenPause(media, emit);

      const events = recordEvents(media, ['progress']);

      vi.advanceTimersByTime(1_000);
      emit('statechange', { state });
      vi.advanceTimersByTime(3_000);

      expect(events).toEqual(['progress']);
    });

    it('stops firing progress when the source is cleared', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

      const emit = stubPlaya();
      const media = setup();

      await playThenPause(media, emit);

      const events = recordEvents(media, ['progress']);

      media.source = null;
      vi.advanceTimersByTime(3_000);

      expect(events).toEqual([]);
    });

    it('fires no progress on demand', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      stubCatalog([ON_DEMAND_TRACK]);

      const emit = stubPlaya();
      const media = setup();

      await playThenPause(media, emit);

      const events = recordEvents(media, ['progress']);

      vi.advanceTimersByTime(3_000);

      expect(events).toEqual([]);
    });

    it('rejects a pending play with AbortError and does not start the Player', async () => {
      const loads = deferLoads();
      const play = vi.spyOn(Player.prototype, 'play').mockImplementation(noop);
      const media = setup();

      vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('loading');
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      const playing = media.play();

      media.pause();
      loads[0]!.resolve();

      await expect(playing).rejects.toThrow(expect.objectContaining({ name: 'AbortError' }));
      expect(play).not.toHaveBeenCalled();
    });

    it('leaves a Player that is still loading alone', async () => {
      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      expect(() => media.pause()).not.toThrow();
      expect(media.engine?.state).toBe('loading');
    });
  });

  describe('volume', () => {
    beforeEach(() => {
      FakeAudioContext.instances = [];
      vi.stubGlobal('AudioContext', FakeAudioContext);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('is volume capable before a Player exists', () => {
      const media = new OpenMoqAdapter();

      expect(isMediaVolumeCapable(media)).toBe(true);
      expect(media).toMatchObject({ volume: 1, muted: false });
    });

    it('sets the Player level and relays its volumechange once', async () => {
      const media = setup();
      const onVolumeChange = vi.fn();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.addEventListener('volumechange', onVolumeChange);
      media.volume = 0.5;
      media.volume = 0.5;

      expect(media.engine?.volume).toBe(0.5);
      expect(media.volume).toBe(0.5);
      expect(onVolumeChange).toHaveBeenCalledOnce();
    });

    it('throws like a media element for a level outside [0, 1] and keeps the current one', async () => {
      const media = setup();
      const onVolumeChange = vi.fn();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.addEventListener('volumechange', onVolumeChange);

      expect(() => {
        media.volume = 1.5;
      }).toThrow(expect.objectContaining({ name: 'IndexSizeError' }));
      expect(() => {
        media.volume = -0.1;
      }).toThrow(expect.objectContaining({ name: 'IndexSizeError' }));
      expect(() => {
        media.volume = Number.NaN;
      }).toThrow(TypeError);
      expect(() => {
        media.volume = Number.POSITIVE_INFINITY;
      }).toThrow(TypeError);
      expect(media.volume).toBe(1);
      expect(media.engine?.volume).toBe(1);
      expect(onVolumeChange).not.toHaveBeenCalled();
    });

    it('announces a level and mute set while no Player exists', () => {
      const media = setup();
      const onVolumeChange = vi.fn();

      media.addEventListener('volumechange', onVolumeChange);
      media.volume = 0.5;
      media.volume = 0.5;
      media.muted = true;
      media.muted = true;

      expect(onVolumeChange).toHaveBeenCalledTimes(2);
    });

    it('passes a level set before the source to the Player', async () => {
      const media = setup();

      media.volume = 0.3;
      media.muted = true;
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');

      expect(media.engine).toMatchObject({ volume: 0.3, muted: true });
    });

    it('keeps the level and mute across a source change', async () => {
      const media = setup();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.volume = 0.4;
      media.muted = true;
      media.src = OTHER_URL;
      await nextEvent(media, 'loadstart');

      expect(media.engine).toMatchObject({ volume: 0.4, muted: true });
    });
  });

  describe('muted', () => {
    beforeEach(() => {
      FakeAudioContext.instances = [];
      vi.stubGlobal('AudioContext', FakeAudioContext);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('mutes the Player and relays its volumechange', async () => {
      const media = setup();
      const onVolumeChange = vi.fn();

      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.addEventListener('volumechange', onVolumeChange);
      media.muted = true;
      media.muted = true;

      expect(media.engine?.muted).toBe(true);
      expect(onVolumeChange).toHaveBeenCalledOnce();
    });

    it('resumes LOC audio within the unmuting call, then reports the unmute', async () => {
      const media = setup();
      const onVolumeChange = vi.fn();

      media.muted = true;
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.addEventListener('volumechange', onVolumeChange);
      media.muted = false;

      expect(FakeAudioContext.instances.at(-1)?.resume).toHaveBeenCalledOnce();
      expect(media.muted).toBe(false);

      await nextEvent(media, 'volumechange');

      expect(media.engine?.muted).toBe(false);
      expect(onVolumeChange).toHaveBeenCalledOnce();
    });

    it('keeps the unmute while it is pending, through a level change and a later mute', async () => {
      stubPlaya();

      const media = setup();
      const onVolumeChange = vi.fn();

      vi.stubGlobal('AudioContext', DeferredAudioContext);
      media.muted = true;
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.addEventListener('volumechange', onVolumeChange);
      media.muted = false;
      media.volume = 0.5;
      await flush();

      expect(media.muted).toBe(false);
      expect(onVolumeChange).toHaveBeenCalledOnce();

      const mute = vi.spyOn(media.engine!, 'mute');

      media.muted = true;

      expect(mute).toHaveBeenCalledOnce();
      expect(media.muted).toBe(true);
    });

    it('reports the mute Playa settles on when an unmute overtakes a later mute', async () => {
      stubPlaya();

      const media = setup();

      media.muted = true;
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.muted = false;
      media.muted = true;
      await flush();

      expect(media.engine?.muted).toBe(false);
      expect(media.muted).toBe(false);
    });

    it('reports the mute back when audio fails to start on unmute', async () => {
      stubPlaya();

      const media = setup();
      const onVolumeChange = vi.fn();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      vi.stubGlobal('AudioContext', RejectingAudioContext);
      media.muted = true;
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.addEventListener('volumechange', onVolumeChange);
      media.muted = false;
      await flush();

      expect(media.engine?.muted).toBe(true);
      expect(media.muted).toBe(true);
      expect(onVolumeChange).toHaveBeenCalledOnce();
      expect(warn).toHaveBeenCalledWith('[openmoq-video] Failed to start audio on unmute.', expect.any(DOMException));

      warn.mockRestore();
    });

    it('ignores a failed unmute of a Player replaced since', async () => {
      const media = setup();
      const onVolumeChange = vi.fn();

      vi.stubGlobal('AudioContext', RejectingAudioContext);
      media.muted = true;
      media.source = SOURCE;
      await nextEvent(media, 'loadstart');
      media.addEventListener('volumechange', onVolumeChange);
      media.muted = false;
      media.src = OTHER_URL;
      await nextEvent(media, 'loadstart');

      expect(media.muted).toBe(false);
      expect(media.engine?.muted).toBe(false);
      expect(onVolumeChange).not.toHaveBeenCalled();
    });
  });

  describe('readyState', () => {
    it('drops to HAVE_CURRENT_DATA and fires timeupdate then waiting when Playa stalls while playing', async () => {
      const emit = stubPlaya();
      const media = setup();

      await startPlaying(media, emit);

      const events = recordEvents(media, ['timeupdate', 'waiting']);

      emit('stall', STALL);

      expect(media.readyState).toBe(MediaReadyState.HAVE_CURRENT_DATA);
      expect(events).toEqual(['timeupdate', 'waiting']);
    });

    it('fires waiting once for a stall reported again in the same episode', async () => {
      const emit = stubPlaya();
      const media = setup();

      await startPlaying(media, emit);

      const waiting = vi.fn();

      media.addEventListener('waiting', waiting);
      emit('stall', STALL);
      emit('stall', STALL);

      expect(waiting).toHaveBeenCalledOnce();
    });

    it.each([
      {
        name: 'while paused',
        readyState: MediaReadyState.HAVE_ENOUGH_DATA,
        reach: async (media: OpenMoqAdapter, emit: ReturnType<typeof stubPlaya>) => playThenPause(media, emit),
      },
      {
        name: 'before the first frame',
        readyState: MediaReadyState.HAVE_METADATA,
        reach: async (media: OpenMoqAdapter, emit: ReturnType<typeof stubPlaya>) => {
          vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('playing');
          await loadMetadata(media, emit);
          emit('statechange', { state: 'playing' });
        },
      },
    ])('ignores a stall $name, and the unstall that ends it', async ({ readyState, reach }) => {
      const emit = stubPlaya();
      const media = setup();

      await reach(media, emit);

      const events = recordEvents(media, ['waiting', ...RECOVERY_EVENTS]);

      emit('stall', STALL);
      emit('unstall', {});

      expect(media.readyState).toBe(readyState);
      expect(events).toEqual([]);
    });

    it('stays at HAVE_CURRENT_DATA while currentTime holds on CMAF', async () => {
      const emit = stubPlaya();
      const media = setup();

      await startPlaying(media, emit);
      emit('stall', STALL);

      const events = recordEvents(media, RECOVERY_EVENTS);

      emit('timeupdate', { currentTime: 12_500 });

      expect(media.readyState).toBe(MediaReadyState.HAVE_CURRENT_DATA);
      expect(events).toEqual([]);
    });

    it('restores HAVE_ENOUGH_DATA with canplay, playing and canplaythrough once currentTime advances on CMAF', async () => {
      const emit = stubPlaya();
      const media = setup();
      const { currentTime } = await startPlaying(media, emit);

      emit('stall', STALL);

      const events = recordEvents(media, [...RECOVERY_EVENTS, 'timeupdate']);

      currentTime.mockReturnValue(12_600);
      emit('timeupdate', { currentTime: 12_600 });

      expect(media.readyState).toBe(MediaReadyState.HAVE_ENOUGH_DATA);
      expect(events).toEqual([...RECOVERY_EVENTS, 'timeupdate']);
    });

    it('reports HAVE_CURRENT_DATA inside waiting and HAVE_ENOUGH_DATA inside canplay and playing', async () => {
      const emit = stubPlaya();
      const media = setup();
      const { currentTime } = await startPlaying(media, emit);
      const seen: [string, number][] = [];

      for (const type of ['waiting', 'canplay', 'playing']) {
        media.addEventListener(type, () => seen.push([type, media.readyState]));
      }

      emit('stall', STALL);
      currentTime.mockReturnValue(12_600);
      emit('timeupdate', { currentTime: 12_600 });

      expect(seen).toEqual([
        ['waiting', MediaReadyState.HAVE_CURRENT_DATA],
        ['canplay', MediaReadyState.HAVE_ENOUGH_DATA],
        ['playing', MediaReadyState.HAVE_ENOUGH_DATA],
      ]);
    });

    it('holds currentTime through a LOC stall and recovers on the next drawn frame', async () => {
      const emit = stubPlaya();
      const media = setup();
      const videoPresentation = vi
        .spyOn(Player.prototype, 'videoPresentation', 'get')
        .mockReturnValue(presentation(1_000_000));
      const { currentTime } = await startPlaying(media, emit, 'canvas');

      emit('stall', STALL);
      currentTime.mockReturnValue(14_000);
      emit('timeupdate', { currentTime: 14_000 });

      expect(media.currentTime).toBe(12.5);
      expect(media.readyState).toBe(MediaReadyState.HAVE_CURRENT_DATA);

      videoPresentation.mockReturnValue(null);
      emit('timeupdate', { currentTime: 14_000 });

      expect(media.readyState).toBe(MediaReadyState.HAVE_CURRENT_DATA);

      const events = recordEvents(media, RECOVERY_EVENTS);

      videoPresentation.mockReturnValue(presentation(2_500_000));
      emit('timeupdate', { currentTime: 14_000 });

      expect(media.currentTime).toBe(14);
      expect(media.readyState).toBe(MediaReadyState.HAVE_ENOUGH_DATA);
      expect(events).toEqual(RECOVERY_EVENTS);
    });

    it('recovers on unstall before time advances', async () => {
      const emit = stubPlaya();
      const media = setup();

      await startPlaying(media, emit);
      emit('stall', STALL);

      const events = recordEvents(media, RECOVERY_EVENTS);

      emit('unstall', {});

      expect(media.readyState).toBe(MediaReadyState.HAVE_ENOUGH_DATA);
      expect(events).toEqual(RECOVERY_EVENTS);
    });

    it('ends the stall instead of firing loadeddata again when Playa reports playing during it', async () => {
      const emit = stubPlaya();
      const media = setup();

      await startPlaying(media, emit);
      emit('stall', STALL);

      const events = recordEvents(media, ['loadeddata', ...RECOVERY_EVENTS]);

      emit('playing', {});

      expect(media.readyState).toBe(MediaReadyState.HAVE_ENOUGH_DATA);
      expect(events).toEqual(RECOVERY_EVENTS);
    });

    it('keeps the stall across a pause and recovers after play once time advances', async () => {
      const emit = stubPlaya();
      const media = setup();
      const { state, currentTime } = await startPlaying(media, emit);

      emit('stall', STALL);
      state.mockReturnValue('paused');
      emit('statechange', { state: 'paused' });
      emit('pause', {});

      expect(media.readyState).toBe(MediaReadyState.HAVE_CURRENT_DATA);

      const events = recordEvents(media, ['play', 'waiting', ...RECOVERY_EVENTS]);
      let waitingReadyState: number | undefined;

      media.addEventListener('waiting', () => (waitingReadyState = media.readyState));
      state.mockReturnValue('playing');
      emit('statechange', { state: 'playing' });
      emit('play', {});

      expect(events).toEqual(['play', 'waiting']);
      expect(waitingReadyState).toBe(MediaReadyState.HAVE_CURRENT_DATA);

      currentTime.mockReturnValue(12_600);
      emit('timeupdate', { currentTime: 12_600 });

      expect(events).toEqual(['play', 'waiting', ...RECOVERY_EVENTS]);
    });

    it('keeps a CMAF stall when currentTime has moved by the time play resumes it', async () => {
      const emit = stubPlaya();
      const media = setup();
      const { state, currentTime } = await startPlaying(media, emit);

      emit('stall', STALL);
      state.mockReturnValue('paused');
      emit('statechange', { state: 'paused' });
      emit('pause', {});
      currentTime.mockReturnValue(12_543);
      state.mockReturnValue('playing');
      emit('statechange', { state: 'playing' });
      emit('play', {});

      const events = recordEvents(media, RECOVERY_EVENTS);

      emit('timeupdate', { currentTime: 12_543 });

      expect(media.readyState).toBe(MediaReadyState.HAVE_CURRENT_DATA);
      expect(events).toEqual([]);

      currentTime.mockReturnValue(12_600);
      emit('timeupdate', { currentTime: 12_600 });

      expect(events).toEqual(RECOVERY_EVENTS);
    });

    it('keeps holding LOC currentTime when play resumes a LOC stall', async () => {
      const emit = stubPlaya();
      const media = setup();
      const { state, currentTime } = await startPlaying(media, emit, 'canvas');

      emit('stall', STALL);
      state.mockReturnValue('paused');
      emit('statechange', { state: 'paused' });
      emit('pause', {});
      currentTime.mockReturnValue(14_000);
      state.mockReturnValue('playing');
      emit('statechange', { state: 'playing' });
      emit('play', {});

      expect(media.currentTime).toBe(12.5);
    });

    it('fires play then waiting, and no playing, when play starts before the first frame', async () => {
      const emit = stubPlaya();
      const media = setup();

      vi.spyOn(Player.prototype, 'state', 'get').mockReturnValue('playing');
      await loadMetadata(media, emit);

      const events = recordEvents(media, ['play', 'waiting', 'playing']);

      emit('statechange', { state: 'playing' });
      emit('play', {});

      expect(events).toEqual(['play', 'waiting']);
    });

    it('ends a stall without playing when Playa reports playing while paused', async () => {
      const emit = stubPlaya();
      const media = setup();
      const { state } = await startPlaying(media, emit);

      emit('stall', STALL);
      state.mockReturnValue('paused');
      emit('statechange', { state: 'paused' });

      const events = recordEvents(media, RECOVERY_EVENTS);

      emit('playing', {});

      expect(media.readyState).toBe(MediaReadyState.HAVE_ENOUGH_DATA);
      expect(events).toEqual(['canplay', 'canplaythrough']);
    });

    it('follows Playa currentTime again once Playa ends during a LOC stall', async () => {
      const emit = stubPlaya();
      const media = setup();
      const { currentTime } = await startPlaying(media, emit, 'canvas');

      emit('stall', STALL);
      currentTime.mockReturnValue(14_000);
      emit('statechange', { state: 'ended' });

      expect(media.currentTime).toBe(14);
    });

    it.each([
      { name: 'the source is cleared', end: (media: OpenMoqAdapter) => (media.source = null) },
      { name: 'it detaches', end: (media: OpenMoqAdapter) => media.detach() },
      {
        name: 'a reload fails',
        end: async (media: OpenMoqAdapter) => {
          vi.spyOn(console, 'warn').mockImplementation(() => {});
          vi.spyOn(Player.prototype, 'load').mockRejectedValue(new Error('Relay unreachable'));
          media.load();
          await flush();
        },
      },
    ])('resets a LOC stall when $name', async ({ end }) => {
      const emit = stubPlaya();
      const media = setup();

      await startPlaying(media, emit, 'canvas');
      emit('stall', STALL);
      await end(media);

      expect(media.readyState).toBe(MediaReadyState.HAVE_NOTHING);
      expect(media.currentTime).toBe(0);
    });
  });
});
