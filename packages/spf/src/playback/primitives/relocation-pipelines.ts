/**
 * Non-zero-PTS relocation pipelines — the config-supplied, loader-facing half of the `establishStartMediaTime` behavior
 * (`../behaviors/establish-start-media-time`). The reactor there owns the lifecycle and the `derive` coordination seam;
 * this file supplies the `messagePipelines` the segment/text loaders run to _fill and act on_ that behavior's state.
 * It's the relocation analog of `track-switching`'s config-supplied constraint/rule chain — a pluggable strategy handed
 * to the machinery via config, not applied inline — supplied to the loaders rather than applied by the behavior, so the
 * two coordinate through the shared `mediaContainerData` / `startMediaTime` signals alone, never by import.
 *
 * DOM-free: it composes the loader vocabularies (`segment-load-pipeline`, `text-segment-load-pipeline`) through their
 * structural sink seams and shifts cues via the structural `Cue` type, so it names no `SourceBuffer`,
 * `TextTracksActor`, or `VTTCue`. The A/V pipeline is a plain `messagePipelines` array:
 *
 * - `discover` — init `track_id` + `mdhd` timescale for the buffered media track, then that same track's `tfdt`
 *   baseMediaDecodeTime, matched by `track_id` so a muxed segment reads the media track's origin, not the first `traf`
 *   — writes `state.mediaContainerData`.
 * - `stamp` — reads that track's derived origin back and relocates via `timestampOffset = −startMediaTime`. Steps read
 *   composition `state` from their call-time `deps` (no closures, no context).
 *
 * Continuity ranges (`EXT-X-DISCONTINUITY`): the playlist parser places a new range right after the media before it.
 * `discover` also reads the decode time of the first segment loaded from each range, and `stamp` adds that range's
 * {@link discontinuityShift} to the offset, so media whose decode clock jumps at the discontinuity (wall-clock
 * timestamps, stitched content) still lands where the playlist placed it. Media that continues (a Mux encoder
 * reconnect) keeps the one offset.
 *
 * The text half (`relocatingTextPipelines`) is the same idea for the text-segment loader: a `resolveWithMetadata →
 * relocateCues → dispatchCues` pipeline that shifts cues onto the same 0-based timeline, reading the primary A/V
 * track's `startMediaTime` (the reactor's consumed value) via `deps`.
 */
import type { StateSignals } from '../../core/composition/define-behavior';
import { effect } from '../../core/signals/effect';
import { peek, type Signal, update } from '../../core/signals/primitives';
import { findMediaTrack, type MediaHandlerType, readBaseMediaDecodeTime } from '../../media/mp4/timestamp-origin';
import { resolveVttSegmentMetadata, type TextSegmentMetadata } from '../../media/text/resolve-vtt-metadata';
import type { Cue, MaybeResolvedPresentation, MediaContainerData } from '../../media/types';
import { findTrackById, getTracksByType } from '../../media/utils/tracks';
import { type RequestCredentialsPolicy, resolveRequestCredentials } from '../../network/credentials-fetch';
import type { DeriveStartMediaTime } from './derive-start-media-time';
import { peekHead } from './head-peek';
import { dispatchStep, fetchStep, type LoadStep, type MessagePipelines, type StepDeps } from './segment-load-pipeline';
import {
  dispatchCuesStep,
  type TextFrame,
  type TextLoadStep,
  type TextStepDeps,
  textStepWiring,
} from './text-segment-load-pipeline';

/** The composition signals these steps read — the view asserted from the opaque `deps.state`. */
interface RelocationSlots {
  presentation?: MaybeResolvedPresentation;
  mediaContainerData?: Record<string, MediaContainerData>;
  selectedVideoTrackId?: string;
  selectedAudioTrackId?: string;
}

type ContainerSlot = Signal<Record<string, MediaContainerData> | undefined>;

/** Assert the relocation state view from the opaque step deps — this module knows the signals the composition provides. */
function relocationState(deps: StepDeps): StateSignals<RelocationSlots> {
  return deps.state as unknown as StateSignals<RelocationSlots>;
}

/** The container-data slot, or `undefined` in a composition that declares none (which then relocates nothing). */
function containerSlot(deps: StepDeps): ContainerSlot | undefined {
  return relocationState(deps).mediaContainerData;
}

/** Synchronous RMW of the per-type entry — disjoint keys across producers, so no lost update. */
function writeContainer(slot: ContainerSlot, trackType: string, patch: Partial<MediaContainerData>): void {
  update(slot, (current) => ({ ...current, [trackType]: { ...current?.[trackType], ...patch } }));
}

/**
 * How far a continuity range's decode clock has moved from the origin range's, in seconds: compares where each range's
 * first loaded segment was placed with the decode time it carried. Differences up to this much are timestamp rounding
 * at a splice or clock drift, not a jump, and keep the origin's offset.
 */
export const DISCONTINUITY_SHIFT_TOLERANCE = 1;

/**
 * The extra `timestampOffset` a continuity range needs on top of the origin's `−startMediaTime`, so its media lands
 * where the playlist placed it. `0` for the origin's own range and for a range whose decode clock continues (within
 * {@link DISCONTINUITY_SHIFT_TOLERANCE}); `undefined` when no segment of the range has been read yet, or there is no
 * origin to compare with.
 */
export function discontinuityShift(
  container: MediaContainerData | undefined,
  discontinuitySequence: number | undefined
): number | undefined {
  const { timescale, discontinuitySequence: originRange, rangeOrigins } = container ?? {};
  if (timescale === undefined || originRange === undefined || discontinuitySequence === undefined) return undefined;

  if (discontinuitySequence === originRange) return 0;

  const origin = rangeOrigins?.[originRange];
  const range = rangeOrigins?.[discontinuitySequence];
  if (!origin || !range) return undefined;

  // Each side is "placed start − native start" for that range's first segment;
  // equal when the decode clock runs on from the origin's.
  const shift =
    range.segmentStartTime -
    range.baseMediaDecodeTime / timescale -
    (origin.segmentStartTime - origin.baseMediaDecodeTime / timescale);

  return Math.abs(shift) <= DISCONTINUITY_SHIFT_TOLERANCE ? 0 : shift;
}

/** Whether any continuity range read so far needs its own offset — once one does, every append states its offset. */
function hasShiftedRange(container: MediaContainerData | undefined): boolean {
  return Object.keys(container?.rangeOrigins ?? {}).some(
    (range) => (discontinuityShift(container, Number(range)) ?? 0) !== 0
  );
}

/**
 * Resolve once `read()` returns a number. Shared by the A/V stamp (waits for the `derive`d origin — immediate for
 * per-type, the shared-`min` barrier for coordinated) and the text step (waits for the primary A/V origin). No bound:
 * for fMP4 the origin always establishes.
 */
function awaitDefined(read: () => number | undefined): Promise<number> {
  return new Promise((resolve) => {
    let stop: (() => void) | undefined;

    stop = effect(() => {
      const value = read();

      if (value !== undefined) {
        stop?.();
        resolve(value);
      }
    });
  });
}

/** {@link awaitDefined}, but settling with `undefined` once `signal` aborts, so an abandoned wait doesn't linger. */
function awaitDefinedUnlessAborted(read: () => number | undefined, signal: AbortSignal): Promise<number | undefined> {
  if (signal.aborted) return Promise.resolve(undefined);

  return new Promise((resolve) => {
    let stop: (() => void) | undefined;

    const onAbort = () => {
      stop?.();
      resolve(undefined);
    };

    signal.addEventListener('abort', onAbort, { once: true });
    stop = effect(() => {
      const value = read();

      if (value !== undefined) {
        stop?.();
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      }
    });
  });
}

/**
 * Relocation pipelines for one track type — a plain config `messagePipelines`. Keyed by **track type** (`'video'` /
 * `'audio'`), so ABR rungs of a type share the origin (discover skips once the type's value is present). The steps
 * read/write `state.mediaContainerData[trackType]` via their call-time `deps`; the stamp applies the same
 * `deriveStartMediaTime` seam the reactor uses, read from the composition config at call time, so the buffer offset and
 * the model's `startMediaTime` agree. A composition whose config carries no `deriveStartMediaTime`, or whose state
 * declares no `mediaContainerData`, doesn't relocate: the steps leave appends native.
 */
export function relocationPipelinesFor(trackType: 'video' | 'audio'): MessagePipelines {
  const { readInitTrackInfo, readSegmentOrigin, stampStartMediaTime } = relocationStepsFor(trackType);

  return () => ({
    remove: [dispatchStep],
    'append-init': [fetchStep, readInitTrackInfo, dispatchStep],
    'append-segment': [fetchStep, readSegmentOrigin, stampStartMediaTime, dispatchStep],
  });
}

/** The relocation steps by role, for a composition that interleaves its own (e.g. the TS transmux pipelines). */
export interface RelocationSteps {
  readInitTrackInfo: LoadStep;
  readSegmentOrigin: LoadStep;
  stampStartMediaTime: LoadStep;
}

/** The relocation steps themselves, for a composition that interleaves its own (e.g. the TS transmux pipelines). */
export function relocationStepsFor(trackType: 'video' | 'audio'): RelocationSteps {
  const handlerType: MediaHandlerType = trackType === 'video' ? 'vide' : 'soun';

  /**
   * Init step: head-peek the buffered media track's `track_id` + `mdhd` timescale into `mediaContainerData[trackType]`.
   * Matching by handler (`vide`/`soun`) skips a muxed `clcp` caption track, and the `track_id` lets `readSegmentOrigin`
   * read _this_ track's `tfdt` rather than the first `traf` in the segment.
   */
  const readInitTrackInfo: LoadStep = async (frame, _signal, deps) => {
    const { op } = frame;
    if (op.type !== 'append-init' || !frame.data) return;

    const slot = containerSlot(deps);
    if (!slot || peek(slot)?.[trackType]?.timescale !== undefined) return; // already have it (any rung of this type)

    frame.data = await peekHead(frame.data, (bytes) => {
      const track = findMediaTrack(bytes, handlerType);
      if (track === undefined) return false;

      writeContainer(slot, trackType, { trackId: track.trackId, timescale: track.timescale });
      return true;
    });
  };

  /**
   * Media-segment step: head-peek the `tfdt` baseMediaDecodeTime of the media track's `traf` (matched by the `track_id`
   * discovered from the init), recording the segment's 0-based `startTime` with it — the origin is `bmdt/ts −
   * segmentStartTime`, so the first _loaded_ segment need not be the 0th. The first segment loaded from each later
   * continuity range is read the same way, into `rangeOrigins`. Without a discovered `track_id` (non-fMP4 / mock init)
   * there's no media track to relocate, so the step no-ops and the append stays native.
   */
  const readSegmentOrigin: LoadStep = async (frame, _signal, deps) => {
    const { op } = frame;
    if (op.type !== 'append-segment' || !frame.data) return;

    const slot = containerSlot(deps);
    if (!slot) return;

    const container = peek(slot)?.[trackType];
    const established = container?.baseMediaDecodeTime !== undefined;
    const { discontinuitySequence } = op.meta;
    if (established && (discontinuitySequence === undefined || container.rangeOrigins?.[discontinuitySequence])) return;

    const { trackId } = container ?? {};
    if (trackId === undefined) return; // init didn't identify a media track — nothing to match

    const segmentStartTime = op.meta.startTime;

    frame.data = await peekHead(frame.data, (bytes) => {
      const baseMediaDecodeTime = readBaseMediaDecodeTime(bytes, trackId);
      if (baseMediaDecodeTime === undefined) return false;

      const rangeOrigins =
        discontinuitySequence === undefined
          ? peek(slot)?.[trackType]?.rangeOrigins
          : {
              ...peek(slot)?.[trackType]?.rangeOrigins,
              [discontinuitySequence]: { baseMediaDecodeTime, segmentStartTime },
            };

      writeContainer(
        slot,
        trackType,
        established ? { rangeOrigins } : { baseMediaDecodeTime, segmentStartTime, discontinuitySequence, rangeOrigins }
      );
      return true;
    });
  };

  /**
   * Stamp step — tier-agnostic apply. Relocate by the `derive`d `startMediaTime` for this type (`offset =
   * −startMediaTime`). Applies the **same** `derive` the reactor uses, over the shared `mediaContainerData` signal — so
   * the buffer offset matches the model's stamped `startMediaTime`, and it's robust to `established` + late tracks (the
   * signal persists; the model value may not be re-stamped after the reactor goes sticky). Awaited: per-type resolves
   * at once (own origin discovered earlier in this pipeline); shared-`min` waits until every selected A/V origin is in
   * — the barrier, filled by the other type's discover step. The segment's continuity range adds its
   * {@link discontinuityShift}. A total of `0` (0-PTS / below threshold) leaves the append native — setting
   * `timestampOffset` at all can ripple — until some range needs its own offset; from then on every append states it,
   * so going back to an unshifted range resets it.
   */
  const stampStartMediaTime: LoadStep = async (frame, signal, deps) => {
    if (frame.op.type !== 'append-segment') return;

    // SAFETY: `config` is the composition config threaded through the loader; `deriveStartMediaTime` is optional on it.
    const derive = (deps.config as { deriveStartMediaTime?: DeriveStartMediaTime }).deriveStartMediaTime;
    if (!derive) return;

    const state = relocationState(deps);
    const slot = state.mediaContainerData;
    if (!slot) return;

    // Liveness guard: if THIS type's own origin wasn't discovered — `readSegmentOrigin`
    // ran earlier in this pipeline and found no `tfdt` (mock / TS / containerless) — the
    // source isn't relocatable, so leave the append native and DON'T wait. Only a
    // discoverable type awaits the derived origin (which for shared-`min` legitimately
    // blocks on the other selected type — the barrier).
    const own = peek(slot)?.[trackType];

    if (own?.timescale === undefined || own.baseMediaDecodeTime === undefined || own.segmentStartTime === undefined) {
      return;
    }

    const startMediaTime = await awaitDefined(() => {
      const containerData = slot.get();
      if (!containerData) return undefined;

      return derive(containerData, {
        selectedVideoTrackId: state.selectedVideoTrackId?.get(),
        selectedAudioTrackId: state.selectedAudioTrackId?.get(),
      })[trackType];
    });

    if (signal.aborted) return;

    const container = peek(slot)?.[trackType];
    const shift = discontinuityShift(container, frame.op.meta.discontinuitySequence) ?? 0;
    const timestampOffset = shift - startMediaTime;
    if (timestampOffset === 0 && !hasShiftedRange(container)) return;

    frame.meta = { ...(frame.meta ?? frame.op.meta), timestampOffset };
  };

  return { readInitTrackInfo, readSegmentOrigin, stampStartMediaTime };
}

// ============================================================================
// TEXT (cue relocation)
// ============================================================================

/**
 * Resolve step for the relocation text pipeline. Reuses the injected host resolver (the loader's folded
 * `resolveSegment`, via `textStepWiring`) for cues and fetches the `X-TIMESTAMP-MAP` header in parallel, stashing it on
 * `frame.metadata` for `relocateCuesStep`. Replaces the base `resolveCuesStep` (which fetches cues only) — text's
 * native `<track>` parser discards the header, so the map needs its own raw-bytes fetch.
 */
const resolveWithMetadataStep = async <C extends Cue>(
  frame: TextFrame<C>,
  signal: AbortSignal,
  deps: TextStepDeps
): Promise<void> => {
  const { url } = frame.op.segment;
  const { requestCredentials } = deps.config as { requestCredentials?: RequestCredentialsPolicy };
  const [cues, metadata] = await Promise.all([
    textStepWiring<C>(deps).resolveSegment(url),
    resolveVttSegmentMetadata(url, { credentials: resolveRequestCredentials(requestCredentials, { url }) }),
  ]);

  if (signal.aborted) return;

  frame.cues = cues;
  frame.metadata = metadata;
};

/**
 * The primary A/V track's {@link discontinuityShift} for a cue segment's continuity range. `0` when there's nothing to
 * shift by: no relocating primary track, no range, or the origin's own range. Otherwise waits until the primary track
 * has read a segment from that range.
 */
async function primaryDiscontinuityShift(
  state: StateSignals<RelocationSlots>,
  discontinuitySequence: number | undefined,
  signal: AbortSignal
): Promise<number> {
  const primaryType = state.selectedVideoTrackId?.get() !== undefined ? 'video' : 'audio';
  const slot = state.mediaContainerData;
  const container = slot ? peek(slot)?.[primaryType] : undefined;
  if (!slot || discontinuitySequence === undefined || container?.discontinuitySequence === undefined) return 0;

  const shift = await awaitDefinedUnlessAborted(
    () => discontinuityShift(slot.get()?.[primaryType], discontinuitySequence),
    signal
  );

  return shift ?? 0;
}

/**
 * Relocate step — shifts each cue onto the 0-based presentation timeline: `cueFinal = cueNative − startMediaTime`,
 * where `startMediaTime` is the primary A/V track's origin (selected **video**, else **audio** — the single-anchor
 * rule, and defensive like the reactor's optional selection) and `cueNative` folds in the `X-TIMESTAMP-MAP` correction
 * (`mpegts/90000 − local`) for map-bearing VTT (Apple) or is the absolute cue time (no map, e.g. Mux). Text can resolve
 * before A/V establishes, so the origin is awaited; fMP4 always establishes it (0-PTS → 0), and a text-only source (no
 * A/V selected) simply gets offset 0. A cue segment from a later continuity range also takes that primary track's
 * {@link discontinuityShift} for the range, awaited until the primary track has loaded a segment from it.
 */
const relocateCuesStep = async <C extends Cue>(
  frame: TextFrame<C>,
  signal: AbortSignal,
  deps: TextStepDeps
): Promise<void> => {
  if (!frame.cues?.length) return;

  const state = deps.state as unknown as StateSignals<RelocationSlots>;
  const startMediaTime = await awaitDefined(() => {
    const presentation = state.presentation.get();
    if (!presentation) return undefined;

    const primaryId = state.selectedVideoTrackId?.get() ?? state.selectedAudioTrackId?.get();

    if (primaryId !== undefined) {
      // A/V selected: use its origin once stamped (undefined until then → keep waiting).
      return findTrackById(presentation, primaryId)?.startMediaTime;
    }

    // No A/V selected. Distinguish "not selected YET" from "text-only source". If the
    // presentation has A/V tracks, one WILL be selected and stamped — wait for it, or the
    // cues get shifted by the full `mapCorrection` (e.g. +10s on Apple X-TIMESTAMP-MAP
    // sources) when text relocation wins the race against A/V selection. Only a genuinely
    // text-only source (no A/V origin ever coming) legitimately relocates by offset 0.
    const hasAv =
      getTracksByType(presentation, 'video').length > 0 || getTracksByType(presentation, 'audio').length > 0;

    return hasAv ? undefined : 0;
  });

  if (signal.aborted) return;

  const shift = await primaryDiscontinuityShift(state, frame.op?.segment.discontinuitySequence, signal);

  if (signal.aborted) return;

  const { timestampMap } = (frame.metadata as TextSegmentMetadata | undefined) ?? {};
  const mapCorrection = timestampMap ? timestampMap.mpegts / 90000 - timestampMap.local : 0;
  const delta = mapCorrection - startMediaTime + shift;

  if (delta !== 0) {
    for (const cue of frame.cues) {
      cue.startTime += delta;
      cue.endTime += delta;
    }
  }
};

/**
 * Relocation text pipeline — the text analog of `relocationPipelinesFor(type)`. `resolveWithMetadata` (cues +
 * `X-TIMESTAMP-MAP`) → `relocateCues` (shift by the primary A/V origin) → `dispatchCues`.
 */
export const relocatingTextPipelines = <C extends Cue>(): TextLoadStep<C>[] => [
  resolveWithMetadataStep,
  relocateCuesStep,
  dispatchCuesStep,
];
