import { listen } from '@videojs/utils/dom';

import type { Behavior, Empty } from '../../../core/composition/define-behavior';
import { effect } from '../../../core/signals/effect';
import { peek, type ReadonlySignal } from '../../../core/signals/primitives';
import { SEGMENT_TIME_EPSILON } from '../../../media/types';
import type { BufferedRange, SourceBufferActor, SourceBufferActorContext } from '../../actors/dom/source-buffer';

export interface JumpBufferHolesContext {
  mediaElement?: HTMLMediaElement | undefined;
  videoBufferActor?: SourceBufferActor | undefined;
  audioBufferActor?: SourceBufferActor | undefined;
}

export interface JumpBufferHolesConfig {
  /**
   * Largest hole, in seconds, the playhead is moved across. A larger hole is left to stall. Default
   * {@link DEFAULT_MAX_BUFFER_HOLE}.
   */
  maxBufferHole?: number;
  /**
   * How close, in seconds, a stalled playhead must be to the end of its buffered range to count as stalled at the hole
   * after it. Default {@link DEFAULT_BUFFER_HOLE_NUDGE_WINDOW}.
   */
  bufferHoleNudgeWindow?: number;
}

/** Covers splice gaps and small timestamp offsets between continuity ranges. */
export const DEFAULT_MAX_BUFFER_HOLE = 1;
/** Matches the end-of-stream freeze window: browsers stall a few frames short of a range end. */
export const DEFAULT_BUFFER_HOLE_NUDGE_WINDOW = 0.2;

/** Lands the playhead just inside the next range, clear of rounding at its start. */
const LAND_PAST_HOLE = 0.01;

type AppendedSegments = SourceBufferActorContext['segments'];

/** Whether the fully appended segments cover `[start, end]` without a gap. */
function coversRange(segments: AppendedSegments, start: number, end: number): boolean {
  const complete = segments.filter((segment) => !segment.partial).sort((a, b) => a.startTime - b.startTime);

  let reached = start;

  for (const segment of complete) {
    const segmentEnd = segment.startTime + segment.duration;
    if (segmentEnd <= reached) continue;

    if (segment.startTime > reached + SEGMENT_TIME_EPSILON) return false;

    reached = segmentEnd;

    if (reached >= end - SEGMENT_TIME_EPSILON) return true;
  }

  return reached >= end - SEGMENT_TIME_EPSILON;
}

/**
 * The start of the buffered range after a hole the playhead is stuck at, or `undefined` when there's nothing to skip.
 * The playhead is stuck at a hole when it sits in no buffered range or within `nudgeWindow` of its range's end. The
 * hole is skipped only when it's at most `maxHole` long and every SourceBuffer has fully appended the segments that
 * span it: then no pending load will fill it.
 */
function findHoleEnd(
  currentTime: number,
  buffered: readonly BufferedRange[],
  appended: readonly AppendedSegments[],
  { maxHole, nudgeWindow }: { maxHole: number; nudgeWindow: number }
): number | undefined {
  const next = buffered.find((range) => range.start > currentTime + SEGMENT_TIME_EPSILON);
  if (!next || appended.length === 0) return undefined;

  const current = buffered.find((range) => range.start <= currentTime && currentTime <= range.end);
  if (current && current.end - currentTime > nudgeWindow) return undefined;

  const previousEnd = buffered.filter((range) => range.end <= currentTime).at(-1)?.end;
  const holeStart = current?.end ?? previousEnd ?? currentTime;
  if (next.start - holeStart > maxHole) return undefined;

  return appended.every((segments) => coversRange(segments, holeStart, next.start)) ? next.start : undefined;
}

function toRanges(buffered: TimeRanges): BufferedRange[] {
  return Array.from({ length: buffered.length }, (_, index) => ({
    start: buffered.start(index),
    end: buffered.end(index),
  }));
}

function jumpBufferHolesSetup({
  context,
  config,
}: {
  context: {
    mediaElement: ReadonlySignal<JumpBufferHolesContext['mediaElement']>;
    // Contributed by the buffer-actor behaviors, per engine variant; read
    // defensively (see the behavior definition).
    videoBufferActor?: ReadonlySignal<JumpBufferHolesContext['videoBufferActor']>;
    audioBufferActor?: ReadonlySignal<JumpBufferHolesContext['audioBufferActor']>;
  };
  config?: JumpBufferHolesConfig;
}): () => void {
  const limits = {
    maxHole: config?.maxBufferHole ?? DEFAULT_MAX_BUFFER_HOLE,
    nudgeWindow: config?.bufferHoleNudgeWindow ?? DEFAULT_BUFFER_HOLE_NUDGE_WINDOW,
  };

  const jump = () => {
    const mediaElement = peek(context.mediaElement);
    if (!mediaElement || mediaElement.ended) return;

    // Only once playback has actually stopped: a browser that plays through a
    // hole on its own would otherwise get a visible seek.
    const stalled =
      mediaElement.seeking || (!mediaElement.paused && mediaElement.readyState < HTMLMediaElement.HAVE_FUTURE_DATA);
    if (!stalled) return;

    const appended: AppendedSegments[] = [];

    for (const slot of [context.videoBufferActor, context.audioBufferActor]) {
      const actor = slot ? peek(slot) : undefined;

      if (actor) appended.push(peek(actor.snapshot).context.segments);
    }

    const holeEnd = findHoleEnd(mediaElement.currentTime, toRanges(mediaElement.buffered), appended, limits);

    if (holeEnd !== undefined) mediaElement.currentTime = holeEnd + LAND_PAST_HOLE;
  };

  const stopListening = effect(() => {
    const mediaElement = context.mediaElement.get();
    if (!mediaElement) return;

    const stopWaiting = listen(mediaElement, 'waiting', jump);
    const stopSeeking = listen(mediaElement, 'seeking', jump);

    return () => {
      stopWaiting();
      stopSeeking();
    };
  });

  // A seek can land in a hole before the segments around it are appended;
  // check again as they arrive.
  const stopWatchingAppends = effect(() => {
    context.videoBufferActor?.get()?.snapshot.get();
    context.audioBufferActor?.get()?.snapshot.get();
    jump();
  });

  return () => {
    stopListening();
    stopWatchingAppends();
  };
}

/**
 * Moves the playhead across a small hole in the buffered media that no pending load will fill, once playback stalls at
 * it or a seek lands in it. Browsers differ on holes: Chromium stalls at any audio hole, even a 30 ms splice gap, while
 * Firefox plays through small ones and WebKit merges them.
 *
 * **Permanent holes only.** A hole is skipped when every SourceBuffer has fully appended the segments that span it, so
 * no load in flight or still to come will fill it. A hole waiting for a segment is left alone.
 *
 * **After a stall, never before.** The check runs on `waiting` and `seeking`, and again when appends arrive, and acts
 * only while playback is stopped: seeking, or playing without enough data to continue.
 *
 * A `Behavior<>` literal rather than `defineBehavior`, like `endOfStream`: it reads `videoBufferActor` and
 * `audioBufferActor` without declaring them, since an audio-only or video-only engine contributes only one.
 */
export const jumpBufferHoles: Behavior<
  Empty,
  { mediaElement: ReadonlySignal<JumpBufferHolesContext['mediaElement']> },
  JumpBufferHolesConfig
> = {
  stateKeys: [],
  contextKeys: ['mediaElement'],
  setup: jumpBufferHolesSetup,
};
