import { act, cleanup, render } from '@testing-library/react';
import { type PlayerStore, textCuesFeature, textTrackFeature } from '@videojs/core/dom';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { HlsVideo } from '../../media/hls-video';
import { createPlayer } from '../../player/create-player';
import { useCreateTextTrack } from '../use-create-text-track';
import { useTextCues } from '../use-text-cues';

afterEach(cleanup);

const { Player, usePlayer } = createPlayer({ features: [textTrackFeature, textCuesFeature] });

let store: PlayerStore<[typeof textTrackFeature, typeof textCuesFeature]>;

function StoreProbe() {
  const playerStore = usePlayer();

  useEffect(() => {
    store = playerStore;
  }, [playerStore]);

  return null;
}

describe('useCreateTextTrack', () => {
  const cues = {
    one: [{ startTime: 0, endTime: 10, text: 'one' }],
    two: [{ startTime: 0, endTime: 10, text: 'two' }],
  };

  function Chapters({ id }: { id: keyof typeof cues }) {
    useCreateTextTrack({ kind: 'chapters', label: id, cues: cues[id] });

    return null;
  }

  function App({ id }: { id: keyof typeof cues }) {
    return (
      <Player>
        <HlsVideo key={id} />
        <Chapters id={id} />
        <StoreProbe />
      </Player>
    );
  }

  it('replaces its track in the same update as the media', async () => {
    const { rerender } = render(<App id="one" />);

    await act(async () => rerender(<App id="two" />));

    expect(store.state.textTrackList.map(({ label }) => label)).toEqual(['two']);
    expect(store.state.chaptersCues.map(({ text }) => text)).toEqual(['two']);
  });
});

describe('useTextCues', () => {
  function Captions() {
    useTextCues({ kind: 'captions' });

    return null;
  }

  function App({ id }: { id: string }) {
    return (
      <Player>
        <HlsVideo key={id} />
        <Captions key={`captions-${id}`} />
        <StoreProbe />
      </Player>
    );
  }

  it('stops watching in the same update as the media is replaced', async () => {
    const { container, rerender } = render(<App id="one" />);
    const first = store.target?.media;

    await act(async () => rerender(<App id="two" />));

    expect(container.querySelector('video')).not.toBeNull();
    expect(store.target?.media).toBeTruthy();
    expect(store.target?.media).not.toBe(first);
  });
});
