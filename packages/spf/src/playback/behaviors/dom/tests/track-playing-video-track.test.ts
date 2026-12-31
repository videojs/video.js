import { describe, expect, it } from 'vite-plus/test';

import type { ContextSignals, StateSignals } from '../../../../core/composition/define-behavior';
import { signal } from '../../../../core/signals/primitives';
import type { SourceBufferActor, SourceBufferActorContext } from '../../../actors/dom/source-buffer';
import {
  type PlayingVideoTrackContext,
  type PlayingVideoTrackState,
  trackPlayingVideoTrack,
} from '../track-playing-video-track';

type Segments = SourceBufferActorContext['segments'];

/** Effects run a microtask after the signals they read change. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Just the reactive snapshot the behavior reads. */
function makeActor(segments: Segments) {
  const snapshot = signal({ value: 'idle', context: { segments, bufferedRanges: [] } });
  const actor = { snapshot } as unknown as SourceBufferActor;

  return {
    actor,
    setSegments: (next: Segments) => snapshot.set({ value: 'idle', context: { segments: next, bufferedRanges: [] } }),
  };
}

function segment(trackId: string, startTime: number, duration = 4): Segments[number] {
  return { id: `${trackId}-${startTime}`, trackId, startTime, duration };
}

function setup(initialState: PlayingVideoTrackState = {}, initialContext: PlayingVideoTrackContext = {}) {
  const state: StateSignals<PlayingVideoTrackState> = {
    currentTime: signal<number | undefined>(initialState.currentTime),
    playingVideoTrackId: signal<string | undefined>(initialState.playingVideoTrackId),
  };
  const context: ContextSignals<PlayingVideoTrackContext> = {
    videoBufferActor: signal<SourceBufferActor | undefined>(initialContext.videoBufferActor),
  };
  const cleanup = trackPlayingVideoTrack.setup({ state, context });

  return { state, context, cleanup };
}

describe('trackPlayingVideoTrack', () => {
  it('reports the track of the buffered segment at the playhead', async () => {
    const { actor } = makeActor([segment('lo', 0), segment('lo', 4), segment('hi', 8)]);
    const { state } = setup({ currentTime: 5 }, { videoBufferActor: actor });

    await flush();

    expect(state.playingVideoTrackId.get()).toBe('lo');
  });

  it('follows the playhead into a segment of another track', async () => {
    const { actor } = makeActor([segment('lo', 0), segment('hi', 4)]);
    const { state } = setup({ currentTime: 3.9 }, { videoBufferActor: actor });

    await flush();

    expect(state.playingVideoTrackId.get()).toBe('lo');

    state.currentTime.set(4);

    await flush();

    expect(state.playingVideoTrackId.get()).toBe('hi');
  });

  it('picks up segments appended at the playhead', async () => {
    const { actor, setSegments } = makeActor([]);
    const { state } = setup({ currentTime: 1 }, { videoBufferActor: actor });

    await flush();

    expect(state.playingVideoTrackId.get()).toBeUndefined();

    setSegments([segment('hi', 0)]);

    await flush();

    expect(state.playingVideoTrackId.get()).toBe('hi');
  });

  it('keeps the last track while the playhead is outside the buffer', async () => {
    const { actor } = makeActor([segment('lo', 0)]);
    const { state } = setup({ currentTime: 1 }, { videoBufferActor: actor });

    await flush();
    state.currentTime.set(30);

    await flush();

    expect(state.playingVideoTrackId.get()).toBe('lo');
  });

  it('clears when the buffer is replaced or removed', async () => {
    const first = makeActor([segment('lo', 0)]);
    const second = makeActor([segment('hi', 10)]);
    const { state, context } = setup({ currentTime: 1 }, { videoBufferActor: first.actor });

    context.videoBufferActor.set(second.actor);

    await flush();

    expect(state.playingVideoTrackId.get()).toBeUndefined();

    state.currentTime.set(11);

    await flush();

    expect(state.playingVideoTrackId.get()).toBe('hi');

    context.videoBufferActor.set(undefined);

    await flush();

    expect(state.playingVideoTrackId.get()).toBeUndefined();
  });

  it('clears and stops tracking after cleanup', async () => {
    const { actor } = makeActor([segment('lo', 0), segment('hi', 4)]);
    const { state, cleanup } = setup({ currentTime: 1 }, { videoBufferActor: actor });

    await flush();
    cleanup();

    expect(state.playingVideoTrackId.get()).toBeUndefined();

    state.currentTime.set(5);

    await flush();

    expect(state.playingVideoTrackId.get()).toBeUndefined();
  });

  it('reports the segment appended last where segments overlap', async () => {
    const { actor } = makeActor([segment('lo', 4), segment('hi', 3.98)]);
    const { state } = setup({ currentTime: 5 }, { videoBufferActor: actor });

    await flush();

    expect(state.playingVideoTrackId.get()).toBe('hi');
  });
});
