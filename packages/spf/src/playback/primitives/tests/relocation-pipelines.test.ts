import { describe, expect, it, vi } from 'vite-plus/test';

import { signal } from '../../../core/signals/primitives';
import { initSegment, mediaSegment, trak } from '../../../media/mp4/tests/synthetic-boxes';
import type { Cue, MaybeResolvedPresentation, MediaContainerData, RangeOrigin } from '../../../media/types';
import type { DeriveStartMediaTime } from '../derive-start-media-time';
import { discontinuityShift, relocatingTextPipelines, relocationPipelinesFor } from '../relocation-pipelines';
import type { Frame, StepDeps } from '../segment-load-pipeline';
import type { TextFrame, TextStepDeps } from '../text-segment-load-pipeline';

// A caption-first muxing: the `clcp` traf precedes the media traf, so a
// first-`traf` read would pair the media track's timescale with the caption
// track's baseMediaDecodeTime (300000/6000 = 50s) instead of its own
// (60000/6000 = 10s). Track-id matching is what keeps the origin honest here.
const captionFirstInit = initSegment(
  trak({ handler: 'clcp', trackId: 2, timescale: 30000 }),
  trak({ handler: 'vide', trackId: 1, timescale: 6000 })
);
const captionFirstSegment = mediaSegment(
  { trackId: 2, baseMediaDecodeTime: 300000 }, // captions first
  { trackId: 1, baseMediaDecodeTime: 60000 } // media track second
);

async function* streamOf(bytes: Uint8Array): AsyncIterable<Uint8Array> {
  yield bytes;
}

function makeDeps(): {
  deps: StepDeps;
  slot: ReturnType<typeof signal<Record<string, MediaContainerData> | undefined>>;
} {
  const slot = signal<Record<string, MediaContainerData> | undefined>(undefined);

  return { deps: { state: { mediaContainerData: slot }, context: {}, config: {} }, slot };
}

/**
 * The discover steps at their pipeline positions: `[fetch, discover, dispatch]`. Only the stamp step reads
 * `deriveStartMediaTime`, so the discover steps need none.
 */
function discoverSteps(trackType: 'video' | 'audio') {
  const pipelines = relocationPipelinesFor(trackType)();

  return { readInitTrackInfo: pipelines['append-init'][1]!, readSegmentOrigin: pipelines['append-segment'][1]! };
}

describe('relocationPipelinesFor', () => {
  it('matches the media track by track_id across a muxed init and segment', async () => {
    const { deps, slot } = makeDeps();
    const { readInitTrackInfo, readSegmentOrigin } = discoverSteps('video');
    const signalNotAborted = new AbortController().signal;

    const initFrame = {
      op: { type: 'append-init', meta: { trackId: 'v', language: undefined }, url: 'init.mp4' },
      data: streamOf(captionFirstInit),
    } as unknown as Frame;

    await readInitTrackInfo(initFrame, signalNotAborted, deps);

    // The `vide` track — id 1, timescale 6000 — not the caption track (id 2).
    expect(slot.get()?.video).toEqual({ trackId: 1, timescale: 6000 });

    const segmentFrame = {
      op: { type: 'append-segment', meta: { id: 's0', startTime: 0, duration: 6, trackId: 'v' } },
      data: streamOf(captionFirstSegment),
    } as unknown as Frame;

    await readSegmentOrigin(segmentFrame, signalNotAborted, deps);

    // Track 1's tfdt (60000), never the caption track's (300000).
    const video = slot.get()?.video;

    expect(video?.baseMediaDecodeTime).toBe(60000);
    expect(video!.baseMediaDecodeTime! / video!.timescale!).toBe(10);
  });

  it('leaves the append native when the init has no matching media track', async () => {
    const { deps, slot } = makeDeps();
    const { readInitTrackInfo, readSegmentOrigin } = discoverSteps('audio');
    const signalNotAborted = new AbortController().signal;

    // Video-only muxing: no `soun` track for the audio pipeline to match.
    const initFrame = {
      op: { type: 'append-init', meta: { trackId: 'a', language: undefined }, url: 'init.mp4' },
      data: streamOf(captionFirstInit),
    } as unknown as Frame;

    await readInitTrackInfo(initFrame, signalNotAborted, deps);
    expect(slot.get()?.audio).toBeUndefined();

    // Without a discovered track_id, the segment step no-ops (no origin to relocate by).
    const segmentFrame = {
      op: { type: 'append-segment', meta: { id: 's0', startTime: 0, duration: 6, trackId: 'a' } },
      data: streamOf(captionFirstSegment),
    } as unknown as Frame;

    await readSegmentOrigin(segmentFrame, signalNotAborted, deps);
    expect(slot.get()?.audio?.baseMediaDecodeTime).toBeUndefined();
  });
});

describe('relocationPipelinesFor — stamp', () => {
  const notAborted = new AbortController().signal;

  // The stamp is the third append-segment step: [fetch, readSegmentOrigin, stamp, dispatch].
  function stampFor(config: { deriveStartMediaTime?: DeriveStartMediaTime }) {
    const stamp = relocationPipelinesFor('video')()['append-segment'][2]!;
    const mediaContainerData = signal<Record<string, MediaContainerData> | undefined>({
      video: { trackId: 1, timescale: 6000, baseMediaDecodeTime: 60000, segmentStartTime: 0 },
    });
    const deps: StepDeps = { state: { mediaContainerData }, context: {}, config };
    const frame = {
      op: { type: 'append-segment', meta: { id: 's0', startTime: 0, duration: 6, trackId: 'v' } },
    } as unknown as Frame;

    return { run: () => stamp(frame, notAborted, deps), frame };
  }

  it('relocates by the deriveStartMediaTime it reads from the composition config', async () => {
    const { run, frame } = stampFor({ deriveStartMediaTime: () => ({ video: 10 }) });

    await run();

    expect(frame.meta?.timestampOffset).toBe(-10);
  });

  it('leaves the append native when the config carries no deriveStartMediaTime', async () => {
    const { run, frame } = stampFor({});

    await run();

    expect(frame.meta).toBeUndefined();
  });
});

describe('relocatingTextPipelines', () => {
  // relocateCues is the middle step: [resolveWithMetadata, relocateCues, dispatchCues].
  const relocateCues = relocatingTextPipelines<Cue>()[1]!;
  const notAborted = new AbortController().signal;

  // Apple-style map: local 0 → MPEGTS 900000 (10s) ⇒ mapCorrection = 10.
  const appleMap = { timestampMap: { mpegts: 900000, local: 0 } };

  const presWithVideo = (startMediaTime: number | undefined): MaybeResolvedPresentation =>
    ({
      selectionSets: [{ type: 'video', switchingSets: [{ tracks: [{ id: 'v', type: 'video', startMediaTime }] }] }],
    }) as unknown as MaybeResolvedPresentation;

  const presTextOnly = (): MaybeResolvedPresentation =>
    ({
      selectionSets: [{ type: 'text', switchingSets: [{ tracks: [{ id: 't', type: 'text' }] }] }],
    }) as unknown as MaybeResolvedPresentation;

  const makeState = (presentation: MaybeResolvedPresentation) => ({
    presentation: signal<MaybeResolvedPresentation | undefined>(presentation),
    selectedVideoTrackId: signal<string | undefined>(undefined),
    selectedAudioTrackId: signal<string | undefined>(undefined),
  });

  const cue = (startTime: number, endTime: number): Cue => ({ startTime, endTime, text: 'x' }) as unknown as Cue;

  it('fetches the segment header with the mode the request policy resolves for it', async () => {
    const resolveWithMetadata = relocatingTextPipelines<Cue>()[0]!;
    const url = 'https://cdn.example.com/sub-0.vtt';
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('WEBVTT\n\n'));
    const resolveSegment = vi.fn(async () => []);
    const deps = {
      state: {},
      context: {},
      config: { resolveSegment, requestCredentials: () => 'include' },
    } as unknown as TextStepDeps;
    const frame = { op: { segment: { url } } } as unknown as TextFrame<Cue>;

    try {
      await resolveWithMetadata(frame, notAborted, deps);

      expect(fetch).toHaveBeenCalledWith(url, { credentials: 'include' });
    } finally {
      fetch.mockRestore();
    }
  });

  it('waits for the selected A/V origin instead of shifting cues by the full map correction', async () => {
    // A/V exists but nothing selected yet — the race. Must WAIT, not resolve with 0
    // (which would shift every cue by the full +10s mapCorrection).
    const state = makeState(presWithVideo(undefined));
    const deps = { state, context: {}, config: {} } as unknown as TextStepDeps;
    const c = cue(5, 6);
    const frame = { cues: [c], metadata: appleMap } as unknown as TextFrame<Cue>;

    let completed = false;
    const done = Promise.resolve(relocateCues(frame, notAborted, deps)).then(() => {
      completed = true;
    });

    await Promise.resolve();
    expect(completed).toBe(false);
    expect(c.startTime).toBe(5);

    state.selectedVideoTrackId.set('v');
    await Promise.resolve();
    expect(completed).toBe(false);
    expect(c.startTime).toBe(5);

    state.presentation.set(presWithVideo(8));
    await done;

    expect(completed).toBe(true);
    expect(c.startTime).toBe(7);
    expect(c.endTime).toBe(8);
  });

  it('uses the audio origin in a composition with no video selection signal', async () => {
    // An audio + text composition never declares `selectedVideoTrackId`.
    // SAFETY: test fixtures; the step reads only these fields.
    const presentation = {
      selectionSets: [{ type: 'audio', switchingSets: [{ tracks: [{ id: 'a', type: 'audio', startMediaTime: 10 }] }] }],
    } as unknown as MaybeResolvedPresentation;
    const state = {
      presentation: signal<MaybeResolvedPresentation | undefined>(presentation),
      selectedAudioTrackId: signal<string | undefined>('a'),
    };
    // SAFETY: as above; no `selectedVideoTrackId` is the point of the test.
    const deps = { state, context: {}, config: {} } as unknown as TextStepDeps;
    const c = cue(5, 6);
    // SAFETY: as above.
    const frame = { cues: [c], metadata: appleMap } as unknown as TextFrame<Cue>;

    await relocateCues(frame, notAborted, deps);

    // delta = mapCorrection(10) − startMediaTime(10) = 0 ⇒ cue unchanged.
    expect(c.startTime).toBe(5);
  });

  it('relocates a genuinely text-only source by offset 0 without hanging', async () => {
    // No A/V tracks ⇒ no origin will ever come; resolve immediately with startMediaTime 0.
    const state = makeState(presTextOnly());
    const deps = { state, context: {}, config: {} } as unknown as TextStepDeps;
    const c = cue(5, 6);
    const frame = { cues: [c], metadata: appleMap } as unknown as TextFrame<Cue>;

    await relocateCues(frame, notAborted, deps);

    // delta = mapCorrection(10) − 0 = 10.
    expect(c.startTime).toBe(15);
    expect(c.endTime).toBe(16);
  });
});

// Video at timescale 6000. The origin range (0) starts at decode time 10 s with
// its first loaded segment placed at 0 s. Range 1's first segment is placed at
// 12 s, right after range 0, and carries decode time 22.033 s when the clock
// runs on (a ~33 ms splice) or 52 s when it jumps 30 s.
const TIMESCALE = 6000;
const at = (seconds: number) => Math.round(seconds * TIMESCALE);
const origin = { baseMediaDecodeTime: at(10), segmentStartTime: 0 };
const continued = { baseMediaDecodeTime: at(22.033), segmentStartTime: 12 };
const jumped = { baseMediaDecodeTime: at(52), segmentStartTime: 12 };

function containerWith(range1?: RangeOrigin): MediaContainerData {
  const container = { trackId: 1, timescale: TIMESCALE, ...origin, discontinuitySequence: 0 };

  return range1
    ? { ...container, rangeOrigins: { 0: origin, 1: range1 } }
    : { ...container, rangeOrigins: { 0: origin } };
}

describe('discontinuityShift', () => {
  it('is 0 for the origin range', () => {
    expect(discontinuityShift(containerWith(jumped), 0)).toBe(0);
  });

  it('is 0 for a range whose decode clock runs on from the origin', () => {
    expect(discontinuityShift(containerWith(continued), 1)).toBe(0);
  });

  it('is the jump, so the range lands where the playlist placed it', () => {
    // Native 52 s − startMediaTime 10 s − 30 s = 12 s, its placed start.
    expect(discontinuityShift(containerWith(jumped), 1)).toBeCloseTo(-30, 6);
  });

  it('is undefined until a segment of the range has been read', () => {
    expect(discontinuityShift(containerWith(), 1)).toBeUndefined();
  });
});

describe('relocationPipelinesFor — continuity ranges', () => {
  const notAborted = new AbortController().signal;
  const videoInit = initSegment(trak({ handler: 'vide', trackId: 1, timescale: TIMESCALE }));

  // SAFETY: test fixtures; the steps read only `op` and `data`.
  const segmentFrame = (startTime: number, discontinuitySequence: number, baseMediaDecodeTime: number) =>
    ({
      op: {
        type: 'append-segment',
        meta: { id: `s${startTime}`, startTime, duration: 4, trackId: 'v', discontinuitySequence },
      },
      data: streamOf(mediaSegment({ trackId: 1, baseMediaDecodeTime })),
    }) as unknown as Frame;

  it('reads the first segment of each range without moving the origin', async () => {
    const { deps, slot } = makeDeps();
    const { readInitTrackInfo, readSegmentOrigin } = discoverSteps('video');
    // SAFETY: as above.
    const initFrame = {
      op: { type: 'append-init', meta: { trackId: 'v' }, url: 'init.mp4' },
      data: streamOf(videoInit),
    } as unknown as Frame;

    await readInitTrackInfo(initFrame, notAborted, deps);
    await readSegmentOrigin(segmentFrame(0, 0, at(10)), notAborted, deps);
    await readSegmentOrigin(segmentFrame(4, 0, at(14)), notAborted, deps);
    await readSegmentOrigin(segmentFrame(12, 1, at(52)), notAborted, deps);
    await readSegmentOrigin(segmentFrame(16, 1, at(56)), notAborted, deps);

    expect(slot.get()?.video).toEqual(containerWith(jumped));
  });

  function stampFor(container: MediaContainerData, startMediaTime: number) {
    const stamp = relocationPipelinesFor('video')()['append-segment'][2]!;
    const mediaContainerData = signal<Record<string, MediaContainerData> | undefined>({ video: container });
    const deps: StepDeps = {
      state: { mediaContainerData },
      context: {},
      config: { deriveStartMediaTime: (() => ({ video: startMediaTime })) satisfies DeriveStartMediaTime },
    };

    return async (discontinuitySequence: number) => {
      // SAFETY: test fixture; the stamp reads only `op.type` and `op.meta`.
      const frame = {
        op: {
          type: 'append-segment',
          meta: { id: 's', startTime: 0, duration: 4, trackId: 'v', discontinuitySequence },
        },
      } as unknown as Frame;

      await stamp(frame, notAborted, deps);
      return frame.meta?.timestampOffset;
    };
  }

  it('offsets a range whose decode clock jumped by the jump', async () => {
    const offsetFor = stampFor(containerWith(jumped), 10);

    expect(await offsetFor(0)).toBe(-10);
    expect(await offsetFor(1)).toBeCloseTo(-40, 6);
  });

  it('keeps the one offset for a range whose decode clock runs on', async () => {
    const offsetFor = stampFor(containerWith(continued), 10);

    expect(await offsetFor(1)).toBe(-10);
  });

  it('states a zero offset once a range needed its own, so returning to it resets the buffer', async () => {
    const offsetFor = stampFor(containerWith(jumped), 0);

    expect(await offsetFor(0)).toBe(0);
    expect(await offsetFor(1)).toBeCloseTo(-30, 6);
  });

  it('leaves a zero-offset append native while no range needs its own', async () => {
    const offsetFor = stampFor(containerWith(continued), 0);

    expect(await offsetFor(0)).toBeUndefined();
  });
});

describe('relocatingTextPipelines — continuity ranges', () => {
  const relocateCues = relocatingTextPipelines<Cue>()[1]!;
  const notAborted = new AbortController().signal;
  // SAFETY: test fixture; the step reads only the selected track's `startMediaTime`.
  const presentation = {
    selectionSets: [{ type: 'video', switchingSets: [{ tracks: [{ id: 'v', type: 'video', startMediaTime: 10 }] }] }],
  } as unknown as MaybeResolvedPresentation;

  it('shifts cues of a jumped range by the primary track’s shift, once that track has read the range', async () => {
    const mediaContainerData = signal<Record<string, MediaContainerData> | undefined>({ video: containerWith() });
    const state = {
      presentation: signal<MaybeResolvedPresentation | undefined>(presentation),
      selectedVideoTrackId: signal<string | undefined>('v'),
      mediaContainerData,
    };
    // SAFETY: test fixtures; the step reads only these fields.
    const deps = { state, context: {}, config: {} } as unknown as TextStepDeps;
    // A cue at native 52 s (no X-TIMESTAMP-MAP): the first sample of range 1.
    // SAFETY: as above.
    const c = { startTime: 52, endTime: 53, text: 'x' } as unknown as Cue;
    // SAFETY: as above.
    const frame = { op: { segment: { discontinuitySequence: 1 } }, cues: [c] } as unknown as TextFrame<Cue>;

    let completed = false;
    const done = Promise.resolve(relocateCues(frame, notAborted, deps)).then(() => {
      completed = true;
    });

    await Promise.resolve();
    expect(completed).toBe(false);

    mediaContainerData.set({ video: containerWith(jumped) });
    await done;

    // 52 − startMediaTime 10 − jump 30 = 12, the range's placed start.
    expect(c.startTime).toBeCloseTo(12, 6);
  });
});
