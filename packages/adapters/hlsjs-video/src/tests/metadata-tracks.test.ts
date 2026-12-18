import { HTMLVideoAdapter } from '@videojs/media/dom';
import Hls from 'hls.js';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { HlsJsMetadataTracksMixin } from '../metadata-tracks';

class FakeTextTrack {
  #mode: TextTrackMode = 'disabled';
  #cues: TextTrackCue[] = [];

  kind: TextTrackKind = 'subtitles';
  label = '';

  get mode(): TextTrackMode {
    return this.#mode;
  }

  set mode(mode: TextTrackMode) {
    this.#mode = mode;
  }

  get cues(): TextTrackCue[] | null {
    // Per spec, `TextTrack.cues` is `null` while the track is disabled.
    if (this.#mode === 'disabled') return null;

    return [...this.#cues];
  }

  addCue(cue: TextTrackCue): void {
    this.#cues.push(cue);
  }
}

const fakeTracks = new WeakMap<HTMLTrackElement, FakeTextTrack>();
const fakeReadyStates = new WeakMap<HTMLTrackElement, number>();

function stubTrackSupport(video: HTMLVideoElement): () => void {
  const trackDescriptor = Object.getOwnPropertyDescriptor(HTMLTrackElement.prototype, 'track');
  const readyStateDescriptor = Object.getOwnPropertyDescriptor(HTMLTrackElement.prototype, 'readyState');

  Object.defineProperty(HTMLTrackElement.prototype, 'track', {
    configurable: true,
    get(this: HTMLTrackElement) {
      let track = fakeTracks.get(this);

      if (!track) {
        track = new FakeTextTrack();
        const kind = this.getAttribute('kind');

        track.kind =
          kind === 'subtitles' ||
          kind === 'captions' ||
          kind === 'descriptions' ||
          kind === 'chapters' ||
          kind === 'metadata'
            ? kind
            : 'subtitles';
        track.label = this.getAttribute('label') ?? '';
        fakeTracks.set(this, track);
      }

      return track;
    },
  });

  Object.defineProperty(HTMLTrackElement.prototype, 'readyState', {
    configurable: true,
    get(this: HTMLTrackElement) {
      return fakeReadyStates.get(this) ?? 0;
    },
    set(this: HTMLTrackElement, value: number) {
      fakeReadyStates.set(this, value);
    },
  });

  const tracksOf = () => [...video.querySelectorAll('track')].map((el) => el.track);

  Object.defineProperty(video, 'textTracks', {
    configurable: true,
    value: {
      [Symbol.iterator]: () => tracksOf()[Symbol.iterator](),
    },
  });

  return () => {
    if (trackDescriptor) Object.defineProperty(HTMLTrackElement.prototype, 'track', trackDescriptor);
    else Reflect.deleteProperty(HTMLTrackElement.prototype, 'track');

    if (readyStateDescriptor) Object.defineProperty(HTMLTrackElement.prototype, 'readyState', readyStateDescriptor);
    else Reflect.deleteProperty(HTMLTrackElement.prototype, 'readyState');
  };
}

function createEngine() {
  const listeners = new Map<string, Set<(...args: any[]) => void>>();

  return {
    on(event: string, fn: (...args: any[]) => void) {
      if (!listeners.has(event)) listeners.set(event, new Set());

      listeners.get(event)!.add(fn);
    },
    off(event: string, fn: (...args: any[]) => void) {
      listeners.get(event)?.delete(fn);
    },
    emit(event: string, ...args: any[]) {
      for (const fn of [...(listeners.get(event) ?? [])]) fn(event, ...args);
    },
  };
}

class FakeHost extends HTMLVideoAdapter {
  engine: Hls | null;

  constructor(engine: Hls | null = null) {
    super();
    this.engine = engine;
  }
}

const MetadataTracksHost = HlsJsMetadataTracksMixin(FakeHost);

interface TrackInit {
  kind: TextTrackKind;
  label?: string;
  src?: string;
  default?: boolean;
  mode?: TextTrackMode;
  readyState?: number;
  cues?: string[];
}

function appendTrack(
  video: HTMLVideoElement,
  { kind, label, src, default: isDefault = false, mode = 'disabled', readyState = 0, cues = [] }: TrackInit
): HTMLTrackElement {
  const trackEl = document.createElement('track');

  trackEl.setAttribute('kind', kind);

  if (label !== undefined) trackEl.setAttribute('label', label);

  if (src !== undefined) trackEl.setAttribute('src', src);

  if (isDefault) trackEl.default = true;

  video.appendChild(trackEl);

  // Trigger the stub getter so the backing `FakeTextTrack` is registered in `fakeTracks`.
  void trackEl.track;
  const track = fakeTracks.get(trackEl)!;

  if (cues.length) {
    track.mode = 'hidden';

    // SAFETY: `FakeTextTrack.addCue` only stores the cue object and tests read back `cue.id`.
    for (const id of cues) track.addCue({ id } as TextTrackCue);
  }

  track.mode = mode;
  fakeReadyStates.set(trackEl, readyState);

  return trackEl;
}

describe('HlsJsMetadataTracksMixin', () => {
  let restoreTrackSupport: (() => void) | undefined;

  afterEach(() => {
    restoreTrackSupport?.();
    restoreTrackSupport = undefined;
    vi.restoreAllMocks();
  });

  function mount(withTrackStub = true) {
    const engine = createEngine();
    // SAFETY: `HlsJsMetadataTracksMixin` only calls `engine.on(...)` on the `Hls` instance.
    const host = new MetadataTracksHost(engine as unknown as Hls);
    const video = document.createElement('video');

    if (withTrackStub) restoreTrackSupport = stubTrackSupport(video);

    host.attach(video);

    return { engine, host, video };
  }

  it('keeps the original track element in place when a loaded track has no cues so removeChild does not throw', () => {
    const { engine, video } = mount();
    const replaceChild = vi.spyOn(video, 'replaceChild');
    const trackEl = appendTrack(video, {
      kind: 'chapters',
      label: 'Chapters',
      src: 'data:text/vtt,WEBVTT%0A%0A',
      default: true,
      mode: 'hidden',
      readyState: 2,
    });

    engine.emit(Hls.Events.MANIFEST_LOADED);
    engine.emit(Hls.Events.MEDIA_ATTACHED);

    // Simulates React removing a keyed or conditional `<track>` child on video switch.
    expect(() => video.removeChild(trackEl)).not.toThrow();
    expect(replaceChild).not.toHaveBeenCalled();
    expect(video.querySelector('track')).toBeNull();
  });

  it('keeps subsequent src attribute updates on the original track element visible in the DOM', () => {
    const { engine, video } = mount();
    const trackEl = appendTrack(video, {
      kind: 'chapters',
      label: 'Chapters',
      src: 'data:text/vtt,WEBVTT%0A%0A',
      default: true,
      mode: 'hidden',
      readyState: 2,
    });

    engine.emit(Hls.Events.MANIFEST_LOADED);

    // Simulates React updating the `src` prop on its held `<track>` node after switching videos.
    const nextSrc = 'data:text/vtt,WEBVTT%0A%0A00%3A00.000%20--%3E%2001%3A00.000%0AChapter%20B';

    trackEl.setAttribute('src', nextSrc);

    expect(video.querySelector('track')).toBe(trackEl);
    expect(video.querySelector('track')?.getAttribute('src')).toBe(nextSrc);
  });

  it('does not replace or enable a loaded non-default disabled track', () => {
    const { engine, video } = mount();
    const replaceChild = vi.spyOn(video, 'replaceChild');
    const trackEl = appendTrack(video, {
      kind: 'chapters',
      label: 'Chapters',
      src: 'https://example.com/chapters.vtt',
      default: false,
      mode: 'disabled',
      readyState: 2,
      cues: ['intro'],
    });

    engine.emit(Hls.Events.MANIFEST_LOADED);
    engine.emit(Hls.Events.MEDIA_ATTACHED);

    expect(replaceChild).not.toHaveBeenCalled();
    expect(video.querySelector('track')).toBe(trackEl);
    expect(trackEl.track.mode).toBe('disabled');

    trackEl.track.mode = 'hidden';
    expect([...(trackEl.track.cues ?? [])].map((cue) => cue.id)).toEqual(['intro']);
  });

  it.each([Hls.Events.MANIFEST_LOADED, Hls.Events.MEDIA_ATTACHED])(
    'forces default metadata and chapters tracks to hidden on %s',
    (event) => {
      const { engine, video } = mount();
      const chapters = appendTrack(video, {
        kind: 'chapters',
        label: 'Chapters',
        src: 'https://example.com/chapters.vtt',
        default: true,
        mode: 'disabled',
      });
      const metadata = appendTrack(video, {
        kind: 'metadata',
        label: 'thumbnails',
        src: 'https://example.com/storyboard.vtt',
        default: true,
        mode: 'disabled',
      });

      engine.emit(event);

      expect(chapters.track.mode).toBe('hidden');
      expect(metadata.track.mode).toBe('hidden');
      expect([...video.querySelectorAll('track')]).toEqual([chapters, metadata]);
    }
  );

  it('preserves existing cues and element identity on loaded default tracks', () => {
    const { engine, video } = mount();
    const trackEl = appendTrack(video, {
      kind: 'chapters',
      label: 'Chapters',
      src: 'https://example.com/chapters.vtt',
      default: true,
      mode: 'hidden',
      readyState: 2,
      cues: ['ch1', 'ch2'],
    });

    engine.emit(Hls.Events.MANIFEST_LOADED);
    engine.emit(Hls.Events.MEDIA_ATTACHED);

    expect(video.querySelector('track')).toBe(trackEl);
    expect([...(trackEl.track.cues ?? [])].map((cue) => cue.id)).toEqual(['ch1', 'ch2']);
  });

  it('handles tracks with selector-unsafe labels', () => {
    const { engine, video } = mount();
    const quoted = appendTrack(video, {
      kind: 'chapters',
      label: 'Act "1" [intro]',
      src: 'https://example.com/chapters.vtt',
      default: true,
      mode: 'disabled',
    });

    expect(() => engine.emit(Hls.Events.MANIFEST_LOADED)).not.toThrow();
    expect(quoted.track.mode).toBe('hidden');
  });

  it('enables every default track when multiple tracks share a kind and label', () => {
    const { engine, video } = mount();
    const firstMeta = appendTrack(video, {
      kind: 'metadata',
      src: 'https://example.com/meta-1.vtt',
      default: true,
      mode: 'disabled',
    });
    const secondMeta = appendTrack(video, {
      kind: 'metadata',
      src: 'https://example.com/meta-2.vtt',
      default: true,
      mode: 'disabled',
    });

    engine.emit(Hls.Events.MANIFEST_LOADED);

    expect(firstMeta.track.mode).toBe('hidden');
    expect(secondMeta.track.mode).toBe('hidden');
  });

  it('leaves subtitles and captions tracks untouched', () => {
    const { engine, video } = mount();
    const subtitles = appendTrack(video, {
      kind: 'subtitles',
      label: 'English',
      src: 'https://example.com/en.vtt',
      default: true,
      mode: 'disabled',
      readyState: 2,
    });
    const captions = appendTrack(video, {
      kind: 'captions',
      label: 'English CC',
      src: 'https://example.com/cc.vtt',
      default: true,
      mode: 'disabled',
      readyState: 2,
    });

    engine.emit(Hls.Events.MANIFEST_LOADED);

    expect(subtitles.track.mode).toBe('disabled');
    expect(captions.track.mode).toBe('disabled');
    expect([...video.querySelectorAll('track')]).toEqual([subtitles, captions]);
  });

  it('does not throw when the environment does not implement HTMLTrackElement.track', () => {
    const { engine, video } = mount(false);
    const trackEl = document.createElement('track');

    trackEl.setAttribute('kind', 'chapters');
    trackEl.default = true;
    video.appendChild(trackEl);

    expect(() => engine.emit(Hls.Events.MANIFEST_LOADED)).not.toThrow();
  });

  it('is a no-op when no target media element is attached', () => {
    const { engine, host } = mount();

    host.detach();

    expect(() => engine.emit(Hls.Events.MANIFEST_LOADED)).not.toThrow();
    expect(() => engine.emit(Hls.Events.MEDIA_ATTACHED)).not.toThrow();
  });
});
