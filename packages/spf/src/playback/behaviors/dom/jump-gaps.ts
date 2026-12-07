import { listen } from '@videojs/utils/dom';

import type { Behavior, Empty } from '../../../core/composition/define-behavior';
import { effect } from '../../../core/signals/effect';
import { peek, type ReadonlySignal } from '../../../core/signals/primitives';
import { SEGMENT_TIME_EPSILON } from '../../../media/types';
import type { BufferedRange, SourceBufferActor, SourceBufferActorContext } from '../../actors/dom/source-buffer';

export interface JumpGapsContext {
  mediaElement?: HTMLMediaElement | undefined;
  videoBufferActor?: SourceBufferActor | undefined;
  audioBufferActor?: SourceBufferActor | undefined;
}

export interface JumpGapsConfig {
  /**
   * Largest gap, in seconds, the playhead is moved across. A larger gap is left to stall. Default
   * {@link DEFAULT_MAX_GAP}.
   */
  maxGap?: number;
  /**
   * How close, in seconds, a stalled playhead must be to the end of its buffered range to count as stalled at the gap
   * after it. Default {@link DEFAULT_GAP_NUDGE_WINDOW}.
   */
  gapNudgeWindow?: number;
}

/** Well above the frame-length gap a live encoder reconnect leaves at its splice. */
export const DEFAULT_MAX_GAP = 1;
/** Matches the end-of-stream freeze window: browsers stall a few frames short of a range end. */
export const DEFAULT_GAP_NUDGE_WINDOW = 0.2;

/** Lands the playhead just inside the next range, clear of rounding at its start. */
const LAND_PAST_GAP = 0.01;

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
 * The start of the buffered range after a gap the playhead is stuck at, or `undefined` when there's nothing to skip.
 * The playhead is stuck at a gap when it sits in no buffered range or within `nudgeWindow` of its range's end. The gap
 * is skipped only when it's at most `maxGap` long and every SourceBuffer has fully appended the segments that span it:
 * then no pending load will fill it.
 */
function findGapEnd(
  currentTime: number,
  buffered: readonly BufferedRange[],
  appended: readonly AppendedSegments[],
  { maxGap, nudgeWindow }: { maxGap: number; nudgeWindow: number }
): number | undefined {
  const next = buffered.find((range) => range.start > currentTime + SEGMENT_TIME_EPSILON);
  if (!next || appended.length === 0) return undefined;

  const current = buffered.find((range) => range.start <= currentTime && currentTime <= range.end);
  if (current && current.end - currentTime > nudgeWindow) return undefined;

  const previousEnd = buffered.filter((range) => range.end <= currentTime).at(-1)?.end;
  const gapStart = current?.end ?? previousEnd ?? currentTime;
  if (next.start - gapStart > maxGap) return undefined;

  return appended.every((segments) => coversRange(segments, gapStart, next.start)) ? next.start : undefined;
}

function toRanges(buffered: TimeRanges): BufferedRange[] {
  return Array.from({ length: buffered.length }, (_, index) => ({
    start: buffered.start(index),
    end: buffered.end(index),
  }));
}

function jumpGapsSetup({
  context,
  config,
}: {
  context: {
    mediaElement: ReadonlySignal<JumpGapsContext['mediaElement']>;
    // Contributed by the buffer-actor behaviors, per engine variant; read
    // defensively (see the behavior definition).
    videoBufferActor?: ReadonlySignal<JumpGapsContext['videoBufferActor']>;
    audioBufferActor?: ReadonlySignal<JumpGapsContext['audioBufferActor']>;
  };
  config?: JumpGapsConfig;
}): () => void {
  const limits = {
    maxGap: config?.maxGap ?? DEFAULT_MAX_GAP,
    nudgeWindow: config?.gapNudgeWindow ?? DEFAULT_GAP_NUDGE_WINDOW,
  };

  const jump = () => {
    const mediaElement = peek(context.mediaElement);
    if (!mediaElement || mediaElement.ended) return;

    // Only once playback has actually stopped: a browser that plays through a
    // gap on its own would otherwise get a visible seek.
    const stalled =
      mediaElement.seeking || (!mediaElement.paused && mediaElement.readyState < HTMLMediaElement.HAVE_FUTURE_DATA);
    if (!stalled) return;

    const appended: AppendedSegments[] = [];

    for (const slot of [context.videoBufferActor, context.audioBufferActor]) {
      const actor = slot ? peek(slot) : undefined;

      if (actor) appended.push(peek(actor.snapshot).context.segments);
    }

    const gapEnd = findGapEnd(mediaElement.currentTime, toRanges(mediaElement.buffered), appended, limits);

    if (gapEnd !== undefined) mediaElement.currentTime = gapEnd + LAND_PAST_GAP;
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

  // A seek can land in a gap before the segments around it are appended;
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
 * Moves the playhead across a small gap in the buffered media that no pending load will fill, once playback stalls at
 * it or a seek lands in it. Browsers differ on gaps: Chromium stalls at any audio gap, even a 30 ms splice gap, while
 * Firefox plays through small ones and WebKit merges them.
 *
 * **Permanent gaps only.** A gap is skipped when every SourceBuffer has fully appended the segments that span it, so no
 * load in flight or still to come will fill it. A gap waiting for a segment is left alone.
 *
 * **After a stall, never before.** The check runs on `waiting` and `seeking`, and again when appends arrive, and acts
 * only while playback is stopped: seeking, or playing without enough data to continue.
 *
 * A `Behavior<>` literal rather than `defineBehavior`, like `endOfStream`: it reads `videoBufferActor` and
 * `audioBufferActor` without declaring them, since an audio-only or video-only engine contributes only one.
 */
export const jumpGaps: Behavior<
  Empty,
  { mediaElement: ReadonlySignal<JumpGapsContext['mediaElement']> },
  JumpGapsConfig
> = {
  stateKeys: [],
  contextKeys: ['mediaElement'],
  setup: jumpGapsSetup,
};
