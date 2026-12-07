import { isUndefined } from '@videojs/utils/predicate';

import {
  type AudioTrack,
  getMediaPlaylistMetadata,
  isResolvedTrack,
  MEDIA_PLAYLIST_METADATA_KEY,
  type MediaPlaylistKey,
  type MediaPlaylistMetadata,
  type PartiallyResolvedAudioTrack,
  type PartiallyResolvedTextTrack,
  type PartiallyResolvedTrack,
  type PartiallyResolvedVideoTrack,
  type ResolvedTrack,
  type Segment,
  type TextTrack,
  type VideoTrack,
} from '../types';
import { matchTag, parseByteRange, parseExtInfDuration } from './parse-attributes';
import { type ResolveKeyUri, resolveKeyUri, resolveUrl } from './resolve-url';

/**
 * MPEG-2 Transport Stream (IANA `video/MP2T`, lowercased for `isTypeSupported`). Video + audio TS — there is no
 * `audio/mp2t`.
 */
export const MPEG_TS_MIME = 'video/mp2t';
/** Raw ADTS AAC packed-audio (HLS `.aac` segments; IANA `audio/aac`). */
export const RAW_AAC_MIME = 'audio/aac';

// Non-fMP4 container MIMEs keyed by segment file extension. fMP4 (the MSE
// default) always carries an EXT-X-MAP init segment, so a media playlist with
// no init segment and one of these extensions is a non-fMP4 rendition,
// relabeled from the fMP4 default. Extend with `.mp3` → 'audio/mpeg' etc.
const CONTAINER_MIME_BY_EXTENSION: Record<string, string> = {
  '.ts': MPEG_TS_MIME,
  '.aac': RAW_AAC_MIME,
};

/** The non-fMP4 container MIMEs the parser detects — all currently treated as unplayable. */
export const NON_FMP4_CONTAINER_MIMES = new Set(Object.values(CONTAINER_MIME_BY_EXTENSION));

/**
 * Non-fMP4 container MIME for a (resolved, absolute) segment URL, by file extension, ignoring the query string.
 * `undefined` for fMP4 / unrecognized.
 */
function containerMimeFromSegment(url: string | undefined): string | undefined {
  if (!url) return undefined;

  let path: string;

  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    path = url.toLowerCase().split('?')[0] ?? '';
  }

  const dot = path.lastIndexOf('.');

  return dot === -1 ? undefined : CONTAINER_MIME_BY_EXTENSION[path.slice(dot)];
}

/** Resolve unresolved track type to its resolved equivalent. */
type ResolveTrack<T> = T extends PartiallyResolvedVideoTrack
  ? VideoTrack
  : T extends PartiallyResolvedAudioTrack
    ? AudioTrack
    : T extends PartiallyResolvedTextTrack
      ? TextTrack
      : never;

/**
 * Position a freshly-parsed window (whose segment `startTime`s are snapshot- local, i.e. from 0) onto the timeline
 * established by the previous resolved snapshot. Carries the timeline forward using the media-sequence overlap and the
 * previous window's _actual_ segment durations — see `internal/design/spf/live-presentation-timeline-model.md`.
 *
 * - **Overlap** (`0 <= offset < previous.segments.length`): the new window's first segment is the same segment as
 *   `previous.segments[offset]`; anchor to its start (URLs checked — a mismatch warns).
 * - **Sequence went backwards** (non-conformant): reset to the local base.
 * - **Full turnover** (no overlap): estimate forward from the previous window's end across the unseen gap. This is the
 *   _only_ place EXT-X-TARGETDURATION is used for timing — an upper-bound estimate, since the actual rolled-off
 *   durations are gone (exact recovery is the deferred PDT decision).
 *
 * With `bridgeAcrossDiscontinuities` off, the PDT bridge only applies when both ends share a continuity range: across a
 * discontinuity on continuous media the PDT jump is wall-clock time the media never covered.
 *
 * Returns the rebased segments (the window edge is `segments[0].startTime`, derived — never stored on the track).
 */
function placeOnPreviousTimeline(
  previous: ResolvedTrack,
  segments: Segment[],
  mediaSequence: number,
  targetDuration: number,
  bridgeAcrossDiscontinuities = true
): Segment[] {
  const prevSegments = previous.segments;
  const localBase = segments[0]?.startTime ?? 0;

  if (prevSegments.length === 0 || segments.length === 0) {
    return segments;
  }

  const prevMediaSequence = getMediaPlaylistMetadata(previous)?.mediaSequence ?? 0;
  const offset = mediaSequence - prevMediaSequence;

  let anchor: number;

  if (offset >= 0 && offset < prevSegments.length) {
    const overlap = prevSegments[offset]!;

    if (overlap.url !== segments[0]!.url) {
      console.warn(
        `[parseMediaPlaylist] media-sequence aligns previous[${offset}] with the new window's first segment, ` +
          `but URLs differ (${overlap.url} vs ${segments[0]!.url}); sequence numbers may be unreliable.`
      );
    }

    anchor = overlap.startTime;
  } else if (offset < 0) {
    console.warn(`[parseMediaPlaylist] media-sequence went backwards (offset ${offset}); resetting timeline.`);
    anchor = localBase;
  } else {
    const last = prevSegments[prevSegments.length - 1]!;
    const newFirst = segments[0]!;

    const sameRange = last.discontinuitySequence === newFirst.discontinuitySequence;

    if (
      last.startDate !== undefined &&
      newFirst.startDate !== undefined &&
      (bridgeAcrossDiscontinuities || sameRange)
    ) {
      // PDT bridges the gap exactly — the spec-consistent cross-reload reference,
      // immune to the target-duration over-estimate when actual segment durations
      // differ from the declared ceiling. (`startDate` is intrinsic PDT, unaffected
      // by the new window's local positioning.)
      anchor = last.startTime + (newFirst.startDate - last.startDate);
    } else {
      anchor = last.startTime + last.duration + (offset - prevSegments.length) * targetDuration;
      console.warn(
        `[parseMediaPlaylist] full window turnover (offset ${offset} >= ${prevSegments.length}); ` +
          'no PDT to bridge — estimating from previous end.'
      );
    }
  }

  const shift = anchor - localBase;

  return shift === 0 ? segments : segments.map((segment) => ({ ...segment, startTime: segment.startTime + shift }));
}

/**
 * Place a window on the frozen wall-clock anchor — the track's `startDate` (wall clock at media-time 0). The anchoring
 * PDT-bearing segment lands at `segment.startDate − anchor`, so the window sits on the shared presentation timeline
 * rather than a local-from-zero one (the `startDate` recomputed afterwards then reads back as the anchor — idempotent).
 * This is the **main live path on every parse**: first resolves place against the pre-stamped shell anchor, and reloads
 * re-place from PDT so drift can't accumulate and a long-stall turnover re-places with no overlap bridging (the HLS
 * authoring spec's §8.1 EXTINF-accuracy rule bounds the per-reload correction to ~one video frame). Falls back to the
 * local base when no segment carries PDT — there's nothing to anchor against (callers guard this for reloads, where the
 * local base would reset the timeline).
 */
function placeOnAnchor(segments: Segment[], anchor: number): Segment[] {
  const anchorSegment = segments.find((segment) => !isUndefined(segment.startDate));
  if (!anchorSegment || isUndefined(anchorSegment.startDate)) return segments;

  const shift = anchorSegment.startDate - anchor - anchorSegment.startTime;
  if (shift === 0) return segments;

  return segments.map((segment) => ({ ...segment, startTime: segment.startTime + shift }));
}

/**
 * Place a window by the PDT offset of a continuity range that `reference` already placed: the same track's previous
 * window on a reload, or another track of the stream on a first parse. Each range keeps its own `startDate − startTime`
 * offset, so a PDT jump at a discontinuity never moves segments of an earlier range, and PDT drift within a range is
 * still corrected. A range first seen in this window is placed by its position after the anchoring segment (EXTINF),
 * which assumes media timestamps continue across the discontinuity. Returns `undefined` when no PDT-bearing segment in
 * the window belongs to a known range.
 */
function placeOnKnownRange(reference: ResolvedTrack, segments: Segment[]): Segment[] | undefined {
  const rangeOffsets = new Map<number, number>();

  for (const segment of reference.segments) {
    const { discontinuitySequence, startDate } = segment;

    if (isUndefined(discontinuitySequence) || isUndefined(startDate) || rangeOffsets.has(discontinuitySequence)) {
      continue;
    }

    rangeOffsets.set(discontinuitySequence, startDate - segment.startTime);
  }

  let shift: number | undefined;

  for (const segment of segments) {
    const { discontinuitySequence, startDate } = segment;
    if (isUndefined(discontinuitySequence) || isUndefined(startDate)) continue;

    const offset = rangeOffsets.get(discontinuitySequence);
    if (isUndefined(offset)) continue;

    shift = startDate - offset - segment.startTime;
    break;
  }

  if (isUndefined(shift)) return undefined;

  if (shift === 0) return segments;

  return segments.map((segment) => ({ ...segment, startTime: segment.startTime + shift }));
}

/**
 * Parse HLS media playlist and resolve track with segments.
 *
 * `previous` is what was known about this track before this parse: the partially-resolved track from the multivariant
 * playlist on the first resolve, or the previously-resolved snapshot on a live reload. Its metadata is carried onto the
 * result either way; when it's already resolved (has segments), its timeline is carried forward so the new window lands
 * on a stable, advancing timeline (see {@link placeOnPreviousTimeline}).
 *
 * @param text - Media playlist text content
 * @param previous - Prior track state (unresolved shell, or previous resolved snapshot)
 * @returns Resolved track with segments (type inferred from input)
 */
/** Seams a composition can replace when parsing a media playlist. */
export interface ParseMediaPlaylistConfig {
  /**
   * How an `EXT-X-KEY` URI becomes the value on the parsed key. Defaults to {@link resolveKeyUri}, which resolves
   * relative `identity` key files and leaves opaque DRM identifiers (`data:`, `skd://`) alone.
   */
  resolveKeyUri?: ResolveKeyUri;
  /**
   * Treat `#EXT-X-DISCONTINUITY` as a PDT jump over continuous media timestamps (a Mux encoder reconnect) rather than a
   * jump of the media timeline. Live reloads then place each continuity range by its own PDT offset, so a range after
   * the jump continues from the media before it, and the track's `startDate` stays frozen. Defaults to `false`: every
   * window is placed by PDT against the track's single `startDate`.
   */
  continuousMediaAcrossDiscontinuities?: boolean;
  /**
   * A resolved track of the same stream that is already on the timeline. With `continuousMediaAcrossDiscontinuities`, a
   * first parse places by its continuity-range offsets, so a rendition or audio track selected after a reconnect lines
   * up with the tracks already playing instead of landing an outage ahead. Ignored on reloads.
   */
  timelineReference?: ResolvedTrack;
}

export function parseMediaPlaylist<T extends PartiallyResolvedTrack>(
  text: string,
  previous: T | ResolveTrack<T>,
  config: ParseMediaPlaylistConfig = {}
): ResolveTrack<T> {
  const resolveKey = config.resolveKeyUri ?? resolveKeyUri;
  const lines = text.split(/\r?\n/);

  // Segments and resources resolve relative to media playlist URL (per HLS spec)
  const baseUrl = previous.url;

  // Parse playlist
  const segments: Segment[] = [];
  let initSegmentUrl: string | undefined;
  let initSegmentByteRange: { start: number; end: number } | undefined;

  let currentDuration = 0;
  let currentByteRange: { start: number; end: number } | undefined;
  let currentTime = 0;
  let segmentIndex = 0;
  let previousByteRangeEnd: number | undefined;
  // Absolute wall-clock of the next segment's first sample, in epoch seconds.
  // Seeded by an explicit `#EXT-X-PROGRAM-DATE-TIME` (which re-anchors, e.g.
  // across a discontinuity) and advanced by each segment's duration so segments
  // without their own tag are interpolated forward (per RFC 8216).
  let currentStartDate: number | undefined;
  // Continuity range of the next segment: EXT-X-DISCONTINUITY-SEQUENCE plus
  // every EXT-X-DISCONTINUITY seen so far.
  let discontinuitySequence = 0;

  // Playlist-level metadata (surfaced for live reload pacing / merge / termination).
  let targetDuration = 0;
  let mediaSequence = 0;
  let playlistType: 'VOD' | 'EVENT' | undefined;
  let endList = false;
  let holdBack: number | undefined;
  // Low-Latency HLS delivery. Any of the partial-segment tags is enough: the
  // parser ignores parts and the loader fetches whole segments, so this records
  // that the publisher configured LL-HLS, not that we honour it.
  let lowLatency = false;
  // Every EXT-X-KEY with a real METHOD, deduped by full attribute identity —
  // rotation-heavy playlists re-declare the same key before each segment run.
  // `encrypted` derives from this list, so a clear lead (METHOD=NONE first, a
  // real key later) still reads as encrypted.
  const keys: MediaPlaylistKey[] = [];
  const seenKeys = new Set<string>();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || (trimmed.startsWith('#') && !trimmed.startsWith('#EXT'))) continue;

    if (trimmed.startsWith('#EXT-X-TARGETDURATION:')) {
      targetDuration = Number.parseInt(trimmed.slice('#EXT-X-TARGETDURATION:'.length), 10) || 0;
      continue;
    }

    if (trimmed.startsWith('#EXT-X-MEDIA-SEQUENCE:')) {
      mediaSequence = Number.parseInt(trimmed.slice('#EXT-X-MEDIA-SEQUENCE:'.length), 10) || 0;
      continue;
    }

    if (trimmed.startsWith('#EXT-X-DISCONTINUITY-SEQUENCE:')) {
      discontinuitySequence = Number.parseInt(trimmed.slice('#EXT-X-DISCONTINUITY-SEQUENCE:'.length), 10) || 0;
      continue;
    }

    if (trimmed === '#EXT-X-DISCONTINUITY') {
      discontinuitySequence++;
      continue;
    }

    if (trimmed.startsWith('#EXT-X-PROGRAM-DATE-TIME:')) {
      const parsed = Date.parse(trimmed.slice('#EXT-X-PROGRAM-DATE-TIME:'.length).trim());

      currentStartDate = Number.isNaN(parsed) ? currentStartDate : parsed / 1000;
      continue;
    }

    if (trimmed.startsWith('#EXT-X-PLAYLIST-TYPE:')) {
      const value = trimmed.slice('#EXT-X-PLAYLIST-TYPE:'.length).trim();

      playlistType = value === 'VOD' || value === 'EVENT' ? value : undefined;
      continue;
    }

    const key = matchTag(trimmed, 'EXT-X-KEY');

    if (key) {
      const method = key.get('METHOD');

      if (method !== undefined && method !== 'NONE') {
        const uri = key.get('URI');
        const keyFormat = key.get('KEYFORMAT');
        const keyId = key.get('KEYID');
        const iv = key.get('IV');
        const identity = [method, uri, keyFormat, keyId, iv].join(' ');

        if (!seenKeys.has(identity)) {
          seenKeys.add(identity);
          keys.push({
            method,
            ...(uri !== undefined && { uri: resolveKey(uri, baseUrl) }),
            ...(keyFormat !== undefined && { keyFormat }),
            ...(keyId !== undefined && { keyId }),
            ...(iv !== undefined && { iv }),
          });
        }
      }

      continue;
    }

    // #EXT-X-SERVER-CONTROL — HOLD-BACK supplies the latency target. PART-HOLD-BACK
    // is read for its presence only, as an LL-HLS signal; see MediaPlaylistMetadata
    // on why its value stays out of `holdBack` until LL-HLS support lands.
    const serverControl = matchTag(trimmed, 'EXT-X-SERVER-CONTROL');

    if (serverControl) {
      const value = serverControl.get('HOLD-BACK');

      if (value !== undefined) {
        const parsed = Number.parseFloat(value);

        if (Number.isFinite(parsed) && parsed > 0) holdBack = parsed;
      }

      // Advertised for clients playing partial segments — its presence is an
      // LL-HLS signal even though the value stays deliberately unread.
      if (serverControl.get('PART-HOLD-BACK') !== undefined) lowLatency = true;

      continue;
    }

    // Partial segments: noted, then skipped. `#EXT-X-PART` lines would otherwise
    // fall through as unrecognized `#EXT` tags, so LL-HLS delivery went unnoticed.
    if (trimmed.startsWith('#EXT-X-PART-INF') || trimmed.startsWith('#EXT-X-PART:')) {
      lowLatency = true;
      continue;
    }

    if (
      trimmed === '#EXTM3U' ||
      trimmed.startsWith('#EXT-X-VERSION:') ||
      trimmed.startsWith('#EXT-X-INDEPENDENT-SEGMENTS')
    ) {
      continue;
    }

    // #EXT-X-MAP - Init segment
    const mapAttrs = matchTag(trimmed, 'EXT-X-MAP');

    if (mapAttrs) {
      const uri = mapAttrs.get('URI');

      if (uri) {
        initSegmentUrl = resolveUrl(uri, baseUrl);
        const byteRangeStr = mapAttrs.get('BYTERANGE');

        if (byteRangeStr) {
          initSegmentByteRange = parseByteRange(byteRangeStr, 0) ?? undefined;
        }
      }

      continue;
    }

    // #EXTINF - Segment duration
    if (trimmed.startsWith('#EXTINF:')) {
      currentDuration = parseExtInfDuration(trimmed.slice(8));
      continue;
    }

    // #EXT-X-BYTERANGE - Segment byte range
    if (trimmed.startsWith('#EXT-X-BYTERANGE:')) {
      currentByteRange = parseByteRange(trimmed.slice(17), previousByteRangeEnd) ?? undefined;
      continue;
    }

    if (trimmed === '#EXT-X-ENDLIST') {
      endList = true;
      continue;
    }

    // Segment URI
    if (!trimmed.startsWith('#') && currentDuration > 0) {
      const segment: Segment = {
        id: `segment-${mediaSequence + segmentIndex}`,
        url: resolveUrl(trimmed, baseUrl),
        duration: currentDuration,
        startTime: currentTime,
        discontinuitySequence,
      };

      if (!isUndefined(currentStartDate)) {
        segment.startDate = currentStartDate;
        // Interpolate forward: the next segment without an explicit tag inherits
        // this anchor plus this segment's duration.
        currentStartDate += currentDuration;
      }

      if (currentByteRange) {
        segment.byteRange = currentByteRange;
        previousByteRangeEnd = currentByteRange.end + 1;
      } else {
        previousByteRangeEnd = undefined;
      }

      segments.push(segment);
      currentTime += currentDuration;
      segmentIndex++;

      currentDuration = 0;
      currentByteRange = undefined;
    }
  }

  const complete = endList || playlistType === 'VOD';

  // Position this window on the timeline. PDT is primary: whenever the track
  // carries a wall-clock anchor (`startDate` — pre-stamped on the shell for a
  // first resolve, recomputed-and-stable for a reload) and the new window has
  // PDT to place with, place from PDT against that frozen anchor
  // (`placeOnAnchor`) — self-correcting across reloads, history-free across
  // turnovers. Media-sequence/EXTINF carry-forward is the fallback for
  // PDT-less windows; a first resolve with neither anchors at the local base 0.
  //
  // With `continuousMediaAcrossDiscontinuities`, a window is placed by the PDT
  // offset of a continuity range already on the timeline instead: the track's
  // previous window on a reload, the `timelineReference` on a first parse. A
  // reload made only of new ranges carries forward without bridging the PDT
  // jump; a first parse with no known range falls back to the anchor.
  const continuousMedia = config.continuousMediaAcrossDiscontinuities === true;
  const anchor = previous.startDate;
  const hasPdt = segments.some((segment) => !isUndefined(segment.startDate));
  const reload = isResolvedTrack(previous) && previous.segments.length > 0;
  const rangeReference = isResolvedTrack(previous) && reload ? previous : config.timelineReference;
  const rangePlaced =
    continuousMedia && !isUndefined(rangeReference) ? placeOnKnownRange(rangeReference, segments) : undefined;

  let placed: Segment[];

  if (rangePlaced) {
    placed = rangePlaced;
  } else if (continuousMedia && isResolvedTrack(previous) && reload) {
    placed = placeOnPreviousTimeline(previous, segments, mediaSequence, targetDuration, false);
  } else if (!isUndefined(anchor) && hasPdt) {
    placed = placeOnAnchor(segments, anchor);
  } else if (isResolvedTrack(previous)) {
    placed = placeOnPreviousTimeline(previous, segments, mediaSequence, targetDuration);
  } else {
    placed = segments;
  }

  // `duration` is the track's duration: Infinity while the playlist can still
  // grow (unended live), finite once complete (VOD / ENDLIST). Paired with
  // `startTime: 0` below, it spans the presentation origin to the last placed
  // segment's end — so it's measured off `placed`, not the local EXTINF sum:
  // for a window that has slid, the sum is the window's length, not its span.
  // Never the target duration.
  const lastPlaced = placed[placed.length - 1];
  const placedEnd = lastPlaced ? lastPlaced.startTime + lastPlaced.duration : 0;
  const trackDuration = complete ? placedEnd : Number.POSITIVE_INFINITY;

  // Wall-clock anchor: `startDate − startTime` for the first PDT-bearing
  // segment (constant along a linear timeline). Maps this track's origin to
  // wall clock; recomputed each parse, so it stays stable as the window slides
  // and is comparable across tracks for A/V alignment. With continuous media
  // the anchor the track already carries is kept: once earlier ranges scroll
  // out, the first PDT-bearing segment carries a later range's offset.
  const anchorSegment = placed.find((segment) => !isUndefined(segment.startDate));
  const startDate =
    continuousMedia && !isUndefined(anchor) && (reload || hasPdt)
      ? anchor
      : anchorSegment && !isUndefined(anchorSegment.startDate)
        ? anchorSegment.startDate - anchorSegment.startTime
        : undefined;

  // Build initialization (VTT may not have init segment)
  const initialization =
    previous.type === 'text' && !initSegmentUrl
      ? undefined
      : initSegmentUrl
        ? { url: initSegmentUrl, ...(initSegmentByteRange ? { byteRange: initSegmentByteRange } : {}) }
        : { url: '' };

  // Container detection: fMP4 always carries an EXT-X-MAP init segment, so its
  // absence plus a recognized non-fMP4 segment extension (`.ts` → MPEG-TS,
  // `.aac` → raw ADTS AAC) marks a non-fMP4 rendition (high-precision — never
  // trips on fMP4, which mandates the map). Relabel from the fMP4 default
  // `video/mp4` / `audio/mp4` to the container MIME so capability probing prunes
  // it (these containers are currently treated as unplayable; see `canPlayTrack`).
  const detectedContainer = initSegmentUrl ? undefined : containerMimeFromSegment(placed[0]?.url);
  const mimeType = previous.type !== 'text' && detectedContainer ? detectedContainer : previous.mimeType;

  // Generic resolution: All type-specific fields already on `previous` track
  // Just add parsed properties (startTime, duration, segments, initialization, metadata)
  return {
    ...previous,
    mimeType,
    startTime: 0,
    startDate,
    duration: trackDuration,
    segments: placed,
    initialization,
    metadata: {
      ...previous.metadata,
      [MEDIA_PLAYLIST_METADATA_KEY]: {
        targetDuration,
        mediaSequence,
        playlistType,
        lowLatency,
        endList,
        holdBack,
        encrypted: keys.length > 0,
        ...(keys.length > 0 && { keys }),
      } satisfies MediaPlaylistMetadata,
    },
  } as unknown as ResolveTrack<T>;
}
