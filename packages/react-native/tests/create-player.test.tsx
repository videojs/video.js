/** @vitest-environment happy-dom */

import { Activity, act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { ReactNativeMedia } from '../src/media/react-native-media';
import { createPlayer, type NativePlayerStore } from '../src/player/create-player';

let nextHandle = 1;
const paused = new Map<number, boolean>();

vi.mock('../src/media/NativeEngineStore', () => ({
  default: {
    createPlayer() {
      const handle = nextHandle;

      nextHandle += 1;
      paused.set(handle, true);
      return handle;
    },
    destroyPlayer(handle: number) {
      paused.delete(handle);
    },
    onPlayerEvent() {
      return { remove() {} };
    },
    play(handle: number) {
      paused.set(handle, false);
      return true;
    },
    pause(handle: number) {
      paused.set(handle, true);
      return true;
    },
    isPaused(handle: number) {
      return paused.get(handle) ?? true;
    },
    isEnded: () => false,
    isSeeking: () => false,
    getCurrentTime: () => 0,
    getDuration: () => Number.NaN,
    getBuffered: () => [],
    getSeekable: () => [],
    getError: () => null,
    getSource: () => '',
    getReadyState: () => 0,
    getContentData: () => ({}),
    getPlaybackRate: () => 1,
    getAudioTracks: () => [],
    getVideoRenditions: () => [],
    setSource: () => true,
    load: () => true,
    setCurrentTime: () => true,
    setPlaybackRate: () => true,
    setLoop: () => true,
    selectAudioTrack: () => true,
    selectVideoRendition: () => true,
  },
}));

describe('createPlayer', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    nextHandle = 1;
    paused.clear();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it('replaces the store and media when an Activity is shown after hiding destroyed them', () => {
    const { Player, usePlayer, useMedia } = createPlayer({ features: [] });
    let store!: NativePlayerStore;
    let media!: ReactNativeMedia;

    function Consumer() {
      store = usePlayer();
      media = useMedia();
      return null;
    }

    function App({ mode }: { mode: 'visible' | 'hidden' }) {
      return createElement(Activity, { mode }, createElement(Player, null, createElement(Consumer)));
    }

    act(() => {
      root.render(createElement(App, { mode: 'visible' }));
    });

    const originalStore = store;
    const originalMedia = media;

    expect(originalStore.destroyed).toBe(false);
    expect(originalMedia.handle).not.toBeNull();

    act(() => {
      root.render(createElement(App, { mode: 'hidden' }));
    });
    act(() => {
      vi.runAllTimers();
    });

    expect(originalStore.destroyed).toBe(true);
    expect(originalMedia.handle).toBeNull();

    act(() => {
      root.render(createElement(App, { mode: 'visible' }));
    });

    expect(store).not.toBe(originalStore);
    expect(media).not.toBe(originalMedia);
    expect(store.destroyed).toBe(false);
    expect(media.handle).not.toBeNull();
    expect(media.paused).toBe(true);

    void media.play();

    expect(media.paused).toBe(false);
  });
});
