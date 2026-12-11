import { combine, createStore, flush } from '@videojs/store';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import type { PlayerTarget } from '../../../player';
import { createMockVideo } from '../../../tests/test-helpers';
import { playbackFeature, sourceFeature } from '../shared';

const SRC = 'https://example.com/video.mp4';

// `started` follows the store's `src` and `paused`, so it needs the source feature beside playback.
function createPlaybackStore() {
  return createStore<PlayerTarget>()(combine(playbackFeature, sourceFeature));
}

// `started` resolves a microtask after the store notifies.
async function settle() {
  flush();
  await Promise.resolve();
}

function timeRanges(...ranges: [number, number][]): TimeRanges {
  return {
    length: ranges.length,
    start: (index: number) => ranges[index]![0],
    end: (index: number) => ranges[index]![1],
  };
}

describe('playbackFeature', () => {
  describe('attach', () => {
    it('syncs playback state on attach', async () => {
      const video = createMockVideo({
        paused: false,
        ended: false,
        currentTime: 30,
        readyState: HTMLMediaElement.HAVE_ENOUGH_DATA,
        currentSrc: SRC,
      });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.paused).toBe(false);
      expect(store.state.ended).toBe(false);
      await settle();
      expect(store.state.started).toBe(true);
      expect(store.state.waiting).toBe(false);
    });

    it('detects waiting state when buffering', () => {
      const video = createMockVideo({
        paused: false,
        readyState: HTMLMediaElement.HAVE_CURRENT_DATA,
      });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.waiting).toBe(true);
    });

    it('clears waiting once currentTime advances below HAVE_FUTURE_DATA', () => {
      const video = createMockVideo({
        paused: false,
        readyState: HTMLMediaElement.HAVE_CURRENT_DATA,
        currentTime: 0,
      });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.waiting).toBe(true);

      // Safari holds HAVE_CURRENT_DATA for the whole of some MSE streams, so a
      // presented frame is the only evidence that playback ever recovered.
      video.currentTime = 0.5;
      video.dispatchEvent(new Event('timeupdate'));

      expect(store.state.waiting).toBe(false);
    });

    it('keeps waiting while currentTime does not advance', () => {
      const video = createMockVideo({
        paused: false,
        readyState: HTMLMediaElement.HAVE_CURRENT_DATA,
        currentTime: 4,
      });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      video.dispatchEvent(new Event('timeupdate'));

      expect(store.state.waiting).toBe(true);
    });

    it('restores waiting when the browser reports starvation again', () => {
      const video = createMockVideo({
        paused: false,
        readyState: HTMLMediaElement.HAVE_CURRENT_DATA,
        currentTime: 0,
      });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      video.currentTime = 12;
      video.dispatchEvent(new Event('timeupdate'));
      expect(store.state.waiting).toBe(false);

      video.dispatchEvent(new Event('waiting'));
      expect(store.state.waiting).toBe(true);

      video.currentTime = 12.25;
      video.dispatchEvent(new Event('timeupdate'));
      expect(store.state.waiting).toBe(false);
    });

    it('is not started without a source', async () => {
      const video = createMockVideo({ paused: false });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      await settle();

      expect(store.state.started).toBe(false);
    });

    it('is started when attached to playing media', async () => {
      const video = createMockVideo({ paused: false, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      await settle();

      expect(store.state.started).toBe(true);
    });

    it('is started when attached to paused media that has played', async () => {
      const video = createMockVideo({ paused: true, currentTime: 5, currentSrc: SRC, played: timeRanges([0, 5]) });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      await settle();

      expect(store.state.started).toBe(true);
    });

    it('is not started when attached to media whose played ranges are empty', async () => {
      const video = createMockVideo({ paused: true, currentSrc: SRC, played: timeRanges([0, 0]) });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      await settle();

      expect(store.state.started).toBe(false);
    });

    it('is not started by a start time past zero', async () => {
      const video = createMockVideo({ paused: true, currentTime: 30, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      await settle();

      expect(store.state.started).toBe(false);
    });

    it('is not started by a seek before playing', async () => {
      const video = createMockVideo({ paused: true, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      video.currentTime = 12;
      video.dispatchEvent(new Event('seeked'));

      await settle();

      expect(store.state.started).toBe(false);
    });

    it('starts once the media unpauses and stays started after a paused seek to the start', async () => {
      const video = createMockVideo({ paused: true, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      Object.defineProperty(video, 'paused', { value: false, configurable: true });
      video.dispatchEvent(new Event('play'));

      await settle();

      expect(store.state.started).toBe(true);

      Object.defineProperty(video, 'paused', { value: true, configurable: true });
      video.dispatchEvent(new Event('pause'));
      video.currentTime = 0;
      video.dispatchEvent(new Event('seeked'));

      await settle();

      expect(store.state.started).toBe(true);
    });

    it('stays started when only the current source changes', async () => {
      const video = createMockVideo({ paused: false });

      video.src = SRC;

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });
      await settle();

      Object.defineProperty(video, 'paused', { value: true, configurable: true });
      Object.defineProperty(video, 'currentSrc', { value: 'https://example.com/airplay.m3u8', configurable: true });
      video.dispatchEvent(new Event('emptied'));
      video.dispatchEvent(new Event('loadstart'));

      await settle();

      expect(store.state.started).toBe(true);
    });

    it('resets started when the source changes while paused', async () => {
      const video = createMockVideo({ paused: false, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      Object.defineProperty(video, 'paused', { value: true, configurable: true });
      Object.defineProperty(video, 'currentSrc', { value: 'https://example.com/next.mp4', configurable: true });
      video.dispatchEvent(new Event('loadstart'));

      await settle();

      expect(store.state.started).toBe(false);
    });

    it('resets started when the source changes during playback', async () => {
      const video = createMockVideo({ paused: false, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      // Media pauses before a new `src` reads back.
      Object.defineProperty(video, 'paused', { value: true, configurable: true });
      Object.defineProperty(video, 'currentSrc', { value: 'https://example.com/next.mp4', configurable: true });
      video.dispatchEvent(new Event('emptied'));

      await settle();

      expect(store.state.started).toBe(false);
    });

    it('reports started when a new source is already playing', async () => {
      const video = createMockVideo({ paused: true, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      Object.defineProperty(video, 'currentSrc', { value: 'https://example.com/next.mp4', configurable: true });
      Object.defineProperty(video, 'paused', { value: false, configurable: true });
      video.dispatchEvent(new Event('playing'));

      await settle();

      expect(store.state.started).toBe(true);
    });

    it('starts again when the new source plays', async () => {
      const video = createMockVideo({ paused: true, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      Object.defineProperty(video, 'currentSrc', { value: 'https://example.com/next.mp4', configurable: true });
      video.dispatchEvent(new Event('loadstart'));

      Object.defineProperty(video, 'paused', { value: false, configurable: true });
      video.dispatchEvent(new Event('play'));

      await settle();

      expect(store.state.started).toBe(true);
    });

    it('resets started when the source is removed', async () => {
      const video = createMockVideo({ paused: false, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      Object.defineProperty(video, 'paused', { value: true, configurable: true });
      Object.defineProperty(video, 'currentSrc', { value: '', configurable: true });
      video.dispatchEvent(new Event('emptied'));

      await settle();

      expect(store.state.started).toBe(false);
    });

    it('resets started when an adapter takes a new src mid-playback, with no pause event', async () => {
      const video = createMockVideo({ paused: false });

      video.src = SRC;

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });
      await settle();

      expect(store.state.started).toBe(true);

      // The load algorithm's reset: `paused` reads true as the setter returns, and only `sourcechange` is announced.
      video.src = 'https://example.com/next.m3u8';
      Object.defineProperty(video, 'paused', { value: true, configurable: true });
      video.dispatchEvent(new Event('sourcechange'));
      await settle();

      expect(store.state.src).toBe('https://example.com/next.m3u8');
      expect(store.state.paused).toBe(true);
      expect(store.state.started).toBe(false);
    });

    it('starts from the paused transition whichever event reports it', async () => {
      const video = createMockVideo({ paused: true, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });
      await settle();

      Object.defineProperty(video, 'paused', { value: false, configurable: true });
      video.dispatchEvent(new Event('timeupdate'));
      await settle();

      expect(store.state.started).toBe(true);
    });

    it('starts when playback is paused again before the play event arrives', async () => {
      const video = createMockVideo({ paused: true, currentSrc: SRC });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });
      await settle();

      // `play()` then `pause()` in one task: the media reads paused again by the time each event fires.
      video.dispatchEvent(new Event('play'));
      await settle();
      video.dispatchEvent(new Event('pause'));
      await settle();

      expect(store.state.started).toBe(true);
      expect(store.state.paused).toBe(true);
    });

    it('resets started on returning to a source played before', async () => {
      const video = createMockVideo({ paused: true });

      video.src = SRC;

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });
      await settle();

      Object.defineProperty(video, 'paused', { value: false, configurable: true });
      video.dispatchEvent(new Event('play'));
      await settle();

      Object.defineProperty(video, 'paused', { value: true, configurable: true });
      video.src = 'https://example.com/next.mp4';
      video.dispatchEvent(new Event('sourcechange'));
      await settle();

      video.src = SRC;
      video.dispatchEvent(new Event('sourcechange'));
      await settle();

      expect(store.state.started).toBe(false);
    });

    it('updates on play event', () => {
      const video = createMockVideo({ paused: true });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.paused).toBe(true);

      // Update mock to playing state
      Object.defineProperty(video, 'paused', { value: false, writable: false, configurable: true });
      video.dispatchEvent(new Event('play'));

      expect(store.state.paused).toBe(false);
    });

    it('updates on pause event', () => {
      const video = createMockVideo({ paused: false });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.paused).toBe(false);

      // Update mock to paused state
      Object.defineProperty(video, 'paused', { value: true, writable: false, configurable: true });
      video.dispatchEvent(new Event('pause'));

      expect(store.state.paused).toBe(true);
    });

    it('updates on ended event', () => {
      const video = createMockVideo({ ended: false });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.ended).toBe(false);

      // Update mock to ended state
      Object.defineProperty(video, 'ended', { value: true, writable: false, configurable: true });
      video.dispatchEvent(new Event('ended'));

      expect(store.state.ended).toBe(true);
    });

    it('clears ended state on seeked event', () => {
      const video = createMockVideo({ ended: true });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.ended).toBe(true);

      // Simulate seeking: browser clears ended when user seeks
      Object.defineProperty(video, 'ended', { value: false, writable: false, configurable: true });
      video.dispatchEvent(new Event('seeked'));

      expect(store.state.ended).toBe(false);
    });

    it('stops listening when store is destroyed', () => {
      const video = createMockVideo({});

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      store.destroy();

      // Update mock to playing state
      Object.defineProperty(video, 'paused', { value: false, writable: false, configurable: true });
      video.dispatchEvent(new Event('play'));

      // State should not update after destroy
      expect(store.state.paused).toBe(true);
    });

    it('setLoop() sets the media loop and publishes it without an event', () => {
      const video = createMockVideo();
      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.loop).toBe(false);

      store.setLoop(true);

      expect(video.loop).toBe(true);
      expect(store.state.loop).toBe(true);
    });

    it('picks up a loop change made on the media at the next sync', async () => {
      const video = createMockVideo();
      const store = createPlaybackStore();

      store.attach({ media: video, container: null });
      video.loop = true;
      video.dispatchEvent(new Event('timeupdate'));

      expect(store.state.loop).toBe(true);
    });
  });

  describe('actions', () => {
    it('play() publishes the new state without waiting for the play event', async () => {
      const video = createMockVideo({ paused: true, currentSrc: SRC });

      // The mock changes `paused` like the media does and fires no events, so only the action can update the store.
      video.play = vi.fn(() => {
        Object.defineProperty(video, 'paused', { value: false, configurable: true });
        return Promise.resolve();
      });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      const playing = store.play();

      expect(store.state.paused).toBe(false);
      await settle();
      expect(store.state.started).toBe(true);

      await playing;
    });

    it('play() clears ended before the media does on replay', async () => {
      const video = createMockVideo({ paused: true, ended: true });

      // `ended` stays true until the replay's seek back to the start lands.
      video.play = vi.fn(() => {
        Object.defineProperty(video, 'paused', { value: false, configurable: true });
        return Promise.resolve();
      });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.ended).toBe(true);

      await store.play();

      expect(store.state.ended).toBe(false);
    });

    it('pause() publishes the new state without waiting for the pause event', async () => {
      const video = createMockVideo({ paused: false });

      video.pause = vi.fn(() => {
        Object.defineProperty(video, 'paused', { value: true, configurable: true });
      });

      const store = createPlaybackStore();

      store.attach({ media: video, container: null });
      store.pause();

      expect(store.state.paused).toBe(true);
    });
  });

  describe('autoplay', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    function attachAutoplaying(overrides: Parameters<typeof createMockVideo>[0] = {}) {
      const video = createMockVideo({ paused: true, src: 'https://example.com/a.mp4', ...overrides });
      const store = createPlaybackStore();

      video.autoplay = true;
      store.attach({ media: video, container: null });

      return { video, store };
    }

    async function startPlaying(video: HTMLVideoElement) {
      Object.defineProperty(video, 'paused', { value: false, configurable: true });
      video.dispatchEvent(new Event('play'));
      await settle();
    }

    it('reflects the media autoplay and tracks the attempt until playback starts', async () => {
      const { video, store } = attachAutoplaying();

      expect(store.state.autoplay).toBe(true);
      expect(store.state.autoplaying).toBe(true);
      expect(store.state.paused).toBe(true);

      await startPlaying(video);

      expect(store.state.autoplaying).toBe(false);
      await settle();
      expect(store.state.started).toBe(true);
    });

    it('does not try to autoplay without autoplay or without a source', () => {
      const video = createMockVideo({ paused: true, src: 'https://example.com/a.mp4' });
      const store = createPlaybackStore();

      store.attach({ media: video, container: null });

      expect(store.state.autoplay).toBe(false);
      expect(store.state.autoplaying).toBe(false);

      const sourceless = createMockVideo({ paused: true });
      const sourcelessStore = createPlaybackStore();

      sourceless.autoplay = true;
      sourcelessStore.attach({ media: sourceless, container: null });

      expect(sourcelessStore.state.autoplay).toBe(true);
      expect(sourcelessStore.state.autoplaying).toBe(false);
    });

    it('counts autoplay as refused when the media can play through but stays paused', () => {
      vi.useFakeTimers();
      const { video, store } = attachAutoplaying();

      Object.defineProperty(video, 'readyState', { value: HTMLMediaElement.HAVE_ENOUGH_DATA, configurable: true });
      video.dispatchEvent(new Event('canplaythrough'));
      vi.advanceTimersToNextFrame();

      expect(store.state.autoplaying).toBe(true);

      vi.advanceTimersToNextFrame();

      expect(store.state.autoplaying).toBe(false);
      expect(store.state.paused).toBe(true);
    });

    it('keeps the attempt when autoplay starts shortly after the media can play through', async () => {
      vi.useFakeTimers();
      const { video, store } = attachAutoplaying();

      video.dispatchEvent(new Event('canplaythrough'));
      vi.advanceTimersToNextFrame();
      await startPlaying(video);
      vi.advanceTimersToNextFrame();

      expect(store.state.autoplaying).toBe(false);
      await settle();
      expect(store.state.started).toBe(true);
      expect(store.state.paused).toBe(false);
    });

    it('drops a pending check when a new source starts', () => {
      vi.useFakeTimers();
      const { video, store } = attachAutoplaying();

      video.dispatchEvent(new Event('canplaythrough'));
      video.dispatchEvent(new Event('loadstart'));
      vi.advanceTimersToNextFrame();
      vi.advanceTimersToNextFrame();

      expect(store.state.autoplaying).toBe(true);
    });

    it('keeps the attempt while the media loads, however long it takes', () => {
      const { video, store } = attachAutoplaying();

      for (const type of ['progress', 'loadedmetadata', 'loadeddata', 'canplay', 'waiting']) {
        video.dispatchEvent(new Event(type));
      }

      expect(store.state.autoplaying).toBe(true);
    });

    it('counts autoplay as refused when the media reports a pause, as an embed does', () => {
      const { video, store } = attachAutoplaying();

      video.dispatchEvent(new Event('pause'));

      expect(store.state.autoplaying).toBe(false);
    });

    it('counts autoplay as refused on a media error', () => {
      const { video, store } = attachAutoplaying();

      video.dispatchEvent(new Event('error'));

      expect(store.state.autoplaying).toBe(false);
    });

    it('cancels the attempt when paused', () => {
      const { video, store } = attachAutoplaying();

      video.pause = vi.fn();
      store.pause();

      expect(video.pause).toHaveBeenCalled();
      expect(store.state.autoplaying).toBe(false);
    });

    it('does not count a media that already refused autoplay before attaching', () => {
      const { store } = attachAutoplaying({ readyState: HTMLMediaElement.HAVE_ENOUGH_DATA });

      expect(store.state.autoplay).toBe(true);
      expect(store.state.autoplaying).toBe(false);
    });

    it('tries again for a new source', () => {
      const { video, store } = attachAutoplaying();

      video.pause = vi.fn();
      store.pause();
      video.dispatchEvent(new Event('loadstart'));

      expect(store.state.autoplaying).toBe(true);
    });
  });
});
