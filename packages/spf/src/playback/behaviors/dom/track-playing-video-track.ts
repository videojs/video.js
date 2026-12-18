/**
 * **Reports the video track on screen.** ABR switches the track it loads ahead of playback, so `selectedVideoTrackId`
 * changes seconds before the picture does. This behavior follows the picture instead: it writes the track of the
 * buffered video segment that contains the playhead to `playingVideoTrackId`, which the adapter reflects as the active
 * rendition.
 */

import { defineBehavior } from '../../../core/composition/define-behavior';
import { effect } from '../../../core/signals/effect';
import { type ReadonlySignal, type Signal, untrack } from '../../../core/signals/primitives';
import { segmentAtTime } from '../../../media/buffer/forward-buffer';
import type { SourceBufferActor } from '../../actors/dom/source-buffer';

export interface PlayingVideoTrackState {
  currentTime?: number;
  /**
   * Id of the video track whose buffered segment the playhead is in. Unlike `selectedVideoTrackId`, which is the track
   * loading next and can be a whole buffer ahead, this is the track on screen. `undefined` until the playhead is in a
   * buffered segment of the current source.
   */
  playingVideoTrackId?: string;
}

export interface PlayingVideoTrackContext {
  videoBufferActor?: SourceBufferActor;
}

function trackPlayingVideoTrackSetup({
  state,
  context,
}: {
  state: {
    currentTime: ReadonlySignal<PlayingVideoTrackState['currentTime']>;
    playingVideoTrackId: Signal<PlayingVideoTrackState['playingVideoTrackId']>;
  };
  context: { videoBufferActor: ReadonlySignal<PlayingVideoTrackContext['videoBufferActor']> };
}): () => void {
  return effect(() => {
    const actor = context.videoBufferActor.get();
    if (!actor) return;

    // Created untracked so the playhead reads stay with the inner effect and only a new buffer re-runs this one.
    const stopTracking = untrack(() =>
      effect(() => {
        const currentTime = state.currentTime.get();
        if (currentTime === undefined) return;

        const segment = segmentAtTime(actor.snapshot.get().context.segments, currentTime);

        // In a gap, or seeking into what is not buffered yet, the last frame shown is still on screen.
        if (segment) state.playingVideoTrackId.set(segment.trackId);
      })
    );

    // A new buffer means a new source, whose playhead has not reached any of its segments yet.
    return () => {
      stopTracking();
      state.playingVideoTrackId.set(undefined);
    };
  });
}

/**
 * Track which video track is on screen in `state.playingVideoTrackId`: the track of the buffered segment that contains
 * the playhead. Clears when the video buffer is replaced or removed.
 *
 * @example
 *   const cleanup = trackPlayingVideoTrack.setup({ state, context });
 */
export const trackPlayingVideoTrack = defineBehavior({
  stateKeys: ['currentTime', 'playingVideoTrackId'],
  contextKeys: ['videoBufferActor'],
  setup: trackPlayingVideoTrackSetup,
});
