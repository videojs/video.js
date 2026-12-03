/**
 * Core SPF Types
 *
 * Based on CMAF-HAM (Common Media Application Format - Hypothetical Application Model) Protocol-agnostic representation
 * of streaming media content.
 *
 * @see https://github.com/streaming-video-technology-alliance/common-media-library
 */

// =============================================================================
// Base Types
// =============================================================================

/** Base identifier type for all HAM objects. */
export interface Ham {
  id: string;
  /**
   * Format-/protocol-specific values that aren't part of the generic CMAF-HAM model — kept in an open bag so the model
   * stays format-neutral (mirrors how CMAF-HAM itself stashes protocol extras rather than growing the model). Typed
   * reads go through dedicated accessors (e.g. `getMediaPlaylistMetadata`).
   */
  metadata?: Record<string, unknown>;
}

/** Addressable resource with optional byte range. */
export interface AddressableObject {
  url: string;
  byteRange?: {
    start: number;
    end: number;
  };
}

// =============================================================================
// Platform-agnostic Media Element
// =============================================================================

/**
 * Platform-agnostic media element interface. Captures minimal shape needed for orchestration without DOM dependencies.
 * HTMLMediaElement satisfies this interface.
 */
export interface MediaElementLike {
  preload: string;
  /**
   * DOM attribute-reflection surface, present on real elements. Where it exists, reflected IDL properties like
   * `preload` report a browser-dependent UA default even when no attribute was authored — so consumers that need author
   * intent must gate property reads on attribute presence. A non-DOM implementation may omit it; its properties carry
   * no UA defaults and are authored by construction.
   */
  hasAttribute?(qualifiedName: string): boolean;
}

// =============================================================================
// Time and Duration
// =============================================================================

/** Time span with start time and duration. Used for segments and other timed ranges. */
export interface TimeSpan {
  startTime: number;
  duration: number;
}

// =============================================================================
// Enums
// =============================================================================

/** Track content type. */
export type TrackType = 'video' | 'audio' | 'text';

// =============================================================================
// Frame Rate
// =============================================================================

/**
 * Video frame rate expressed as numerator/denominator.
 *
 * Examples: - 30 fps: { frameRateNumerator: 30 } - 29.97 fps: { frameRateNumerator: 30000, frameRateDenominator: 1001 }
 */
export interface FrameRate {
  frameRateNumerator: number;
  frameRateDenominator?: number;
}

// =============================================================================
// Partially Resolved Tracks (before media playlist is fetched)
// =============================================================================

/**
 * Generic type for partially resolved tracks. Removes fields that come from media playlist parsing.
 *
 * @param T - Track type to make partially resolved (must extend Track)
 */
export type PartiallyResolved<T extends Track = Track> = Omit<T, 'segments' | 'initialization' | keyof TimeSpan> & {
  segments?: never;
  duration?: never;
  startTime?: never;
  initialization?: never;
};

/**
 * Partially resolved video track from multivariant playlist. Has metadata but no segments or initialization yet (media
 * playlist not fetched).
 */
export type PartiallyResolvedVideoTrack = PartiallyResolved<VideoTrack>;

/**
 * Partially resolved audio track from multivariant playlist. Has metadata but no segments or initialization yet (media
 * playlist not fetched).
 */
export type PartiallyResolvedAudioTrack = PartiallyResolved<AudioTrack>;

// =============================================================================
// Resolved Track Types (with segments from media playlist)
// =============================================================================

/**
 * Base track type containing common properties for all resolved tracks. A resolved track has segments, duration, and
 * initialization data. All URLs are fully qualified (parsers resolve relative URLs).
 */
/**
 * Track startTime is always 0 — the presentation-timeline origin (and future multi-period base). The live
 * sliding-window edge is `segments[0].startTime`, derived — never stored here.
 */
export type Track = Ham &
  AddressableObject &
  TimeSpan & {
    type: TrackType;
    codecs?: string[]; // Optional per HLS spec
    mimeType: string;
    language?: string | undefined;
    bandwidth: number;
    initialization?: AddressableObject;
    segments: Segment[];
    /**
     * Media-timeline (decode/encode) coordinate of the track's timeline origin (presentation-0) — the media-time base
     * value of the coordinate model, peer to `startTime` (presentation). Derived from the container
     * (`tfdt.baseMediaDecodeTime ÷ mdhd.timescale`); the relocation offset is `−startMediaTime` (targets presentation-0
     * — `Track.startTime` plays no part), never stored.
     *
     * Optional: `undefined` means not yet established, or never establishable (e.g. text tracks carry no container
     * origin); a near-zero/native origin is established as `0` (no relocation). Established once per source by the
     * `establishStartMediaTime` reactor. See `internal/design/spf/presentation-timeline-model.md`.
     */
    startMediaTime?: number;
    /**
     * Wall-clock time (epoch seconds) at the track's timeline origin (presentation-0) — pure playlist arithmetic over
     * any PDT-bearing segment: `segment.startDate − segment.startTime`, invariant along a linear timeline. Optional:
     * absent when no segment carries `startDate`.
     *
     * The wall-clock member of the coordinate triple (peer to `startTime` and `startMediaTime`). For live it is the
     * anchor segments are PDT-placed against on every parse; equal `startDate` across tracks marks the same
     * presentation instant. See `internal/design/spf/live-presentation-timeline-model.md`.
     */
    startDate?: number;
  };

/**
 * Per-track-type origin-establishment data, accumulated across appends (the media track's `track_id` + `mdhd` timescale
 * from the init, `tfdt` baseMediaDecodeTime of that same track from the first media segment) — hence optional. The
 * transient input the `establishStartMediaTime` reactor reduces into `Track.startMediaTime`.
 *
 * `trackId` is the ISO-BMFF `track_ID` of the buffered media track (`vide`/`soun`), read from the init's `tkhd`; it
 * ties the timescale to the _same_ track's `baseMediaDecodeTime` (matched via `tfhd.track_id`) so a muxed segment
 * carrying a second track (e.g. `clcp` captions) reads the right `tfdt` rather than the first one.
 *
 * `segmentStartTime` is the 0-based presentation start of the segment `baseMediaDecodeTime` was read from — _not_ a
 * container value (it's the playlist position), but co-located because the origin is `baseMediaDecodeTime/timescale −
 * segmentStartTime`: the first _loaded_ segment isn't necessarily the 0th (a non-zero initial `currentTime`, or
 * live/DVR), so the decode time alone isn't the stream origin.
 *
 * `discontinuitySequence` is the continuity range the origin was read from. `rangeOrigins` holds the same pair
 * (`baseMediaDecodeTime`, `segmentStartTime`) for every continuity range a segment has been loaded from, the origin's
 * included, so a range whose decode clock doesn't continue from the origin's can be relocated on its own.
 */
export interface MediaContainerData {
  trackId?: number;
  timescale?: number;
  baseMediaDecodeTime?: number;
  segmentStartTime?: number;
  discontinuitySequence?: number;
  rangeOrigins?: Record<number, RangeOrigin>;
}

/** The decode time read from a continuity range's first loaded segment, and that segment's presentation start. */
export interface RangeOrigin {
  baseMediaDecodeTime: number;
  segmentStartTime: number;
}

/**
 * Raw media-segment bytes — a complete buffer or a byte stream. The transport-neutral payload the loader pipeline
 * carries; `AppendData` (the MSE `SourceBuffer` append input in `media/dom/mse`) is an alias of this at the DOM
 * boundary.
 */
export type SegmentData = ArrayBuffer | AsyncIterable<Uint8Array>;

/** Resolved video track with segments. */
export type VideoTrack = Track &
  Required<Pick<Track, 'initialization' | 'codecs'>> & {
    type: 'video';

    // Optional metadata from multivariant (per HLS spec)
    width?: number;
    height?: number;
    frameRate?: FrameRate;
    /**
     * Audio groups (`EXT-X-STREAM-INF:AUDIO`) this video rendition can pair with. A list because one rendition is
     * typically listed across multiple `EXT-X-STREAM-INF` entries — one per audio group (the HLS cross-product) — which
     * the parser collapses into a single track carrying every group it advertised.
     */
    audioGroupIds?: string[];
  };

/** Resolved audio track with segments. */
export type AudioTrack = Track &
  Required<Pick<Track, 'initialization' | 'codecs'>> & {
    type: 'audio';
    groupId: string;
    name: string;
    sampleRate: number;
    channels: number;
    default?: boolean;
    autoselect?: boolean;
  };

/** Resolved text track with segments. */
export type TextTrack = Track & {
  type: 'text';
  groupId: string;
  label: string;
  kind: 'subtitles' | 'captions';
  default?: boolean;
  autoselect?: boolean;
  forced?: boolean;
};

/**
 * Predicate that answers "can this environment decode this track?" — the capability-probing surface, read by the
 * track-switching hard-constraint pre-pass (`excludeUnplayableTracks`) to drop undecodable renditions before selection.
 * Kept DOM-free here (a plain function type over a minimal track shape) so DOM-free behaviors can consume it; the DOM
 * implementation (`canPlayTrack` in `media/dom/capabilities.ts`) wraps `MediaSource.isTypeSupported`.
 *
 * Takes the minimal codec-bearing shape both video and audio candidates carry. `mimeType` is optional so unprobeable
 * candidates (no MIME) can be passed straight through as playable rather than dropped.
 *
 * `config` is the composition's config, handed along by `excludeUnplayableTracks` so an extended probe can read the
 * props it defines off it — `canPlayTrackWithDrm` reads `drm` and `keySystems` — through a cast, the way the selection
 * rules read their own. Untyped here because the predicate composes into configs that share nothing else; a probe that
 * needs nothing from it ignores it.
 */
export type CanPlayTrack = (
  track: {
    mimeType?: string;
    codecs?: string[];
    metadata?: Record<string, unknown>;
  },
  config?: unknown
) => boolean;

/**
 * Minimal text-track cue shape — start time, end time, and display text.
 *
 * Host-agnostic representation. `VTTCue` structurally satisfies this interface, so DOM consumers pass `VTTCue` values
 * directly. Non-DOM hosts (workers, test fakes, non-browser engines) can satisfy the same shape without pulling in DOM
 * types.
 */
export interface Cue {
  startTime: number;
  endTime: number;
  text: string;
}

/**
 * Media element with an iterable text-track list, host-agnostic.
 *
 * Extends `MediaElementLike` with the minimum surface needed to observe which text tracks are currently mounted on the
 * media. `HTMLMediaElement` structurally satisfies this (its `textTracks` is a `TextTrackList`, which is iterable with
 * `{ id }` items).
 */
export interface MediaElementWithTextTracks extends MediaElementLike {
  readonly textTracks: Iterable<{ readonly id: string }>;
}

/**
 * Partially resolved text track from multivariant playlist. Has metadata but no segments or initialization yet (media
 * playlist not fetched).
 */
export type PartiallyResolvedTextTrack = PartiallyResolved<TextTrack>;

/** Union of all resolved track types. */
export type ResolvedTrack = VideoTrack | AudioTrack | TextTrack;

/** Union of all partially resolved track types. */
export type PartiallyResolvedTrack =
  | PartiallyResolvedVideoTrack
  | PartiallyResolvedAudioTrack
  | PartiallyResolvedTextTrack;

// =============================================================================
// Switching and Selection Sets
// =============================================================================

/**
 * Generic switching set type. A group of tracks that can be switched between seamlessly.
 *
 * @param T - Track type (VideoTrack, AudioTrack, or TextTrack)
 */
export type SwitchingSetOf<T extends Track = Track> = Ham & {
  type: T['type'];
  tracks: (PartiallyResolved<T> | T)[];
};

/** Video switching set - contains only video tracks (partially resolved or fully resolved). */
export type VideoSwitchingSet = SwitchingSetOf<VideoTrack>;

/** Audio switching set - contains only audio tracks (partially resolved or fully resolved). */
export type AudioSwitchingSet = SwitchingSetOf<AudioTrack>;

/** Text switching set - contains only text tracks (partially resolved or fully resolved). */
export type TextSwitchingSet = SwitchingSetOf<TextTrack>;

/** Switching set - a group of tracks that can be switched between seamlessly. Discriminated by track type. */
export type SwitchingSet = VideoSwitchingSet | AudioSwitchingSet | TextSwitchingSet;

/**
 * Generic selection set type. Groups switching sets by track type.
 *
 * @param T - Track type (VideoTrack, AudioTrack, or TextTrack)
 */
export type SelectionSetOf<T extends Track = Track> = Ham & {
  type: T['type'];
  switchingSets: SwitchingSetOf<T>[];
};

/** Video selection set - contains only video switching sets. */
export type VideoSelectionSet = SelectionSetOf<VideoTrack>;

/** Audio selection set - contains only audio switching sets. */
export type AudioSelectionSet = SelectionSetOf<AudioTrack>;

/** Text selection set - contains only text switching sets. */
export type TextSelectionSet = SelectionSetOf<TextTrack>;

/** Selection set - groups switching sets by track type. Discriminated union ensures type-safe track access. */
export type SelectionSet = VideoSelectionSet | AudioSelectionSet | TextSelectionSet;

// =============================================================================
// Segment
// =============================================================================

/**
 * Media segment with timing information. Follows CMAF-HAM composition pattern.
 *
 * `startDate` is the absolute wall-clock time of the segment's first sample, in **epoch seconds** (unit-consistent with
 * `startTime`/`duration`), derived from `#EXT-X-PROGRAM-DATE-TIME` (explicit or interpolated forward via `EXTINF`).
 * Unlike the per-track-relative `startTime`, it is comparable across tracks, so it is the cross-track sync anchor for
 * demuxed audio/video and the exact recovery value on a full live-window turnover. Optional: absent when the source
 * carries no PDT (allowed by RFC 8216, required by Apple's HLS authoring spec — so present on conformant content).
 *
 * `discontinuitySequence` is the segment's continuity range: `#EXT-X-DISCONTINUITY-SEQUENCE` plus the
 * `#EXT-X-DISCONTINUITY` tags before it in the playlist. It is stable across live reloads, so segments that share it
 * share one PDT-to-`startTime` offset. Absent on segments not parsed from an HLS media playlist.
 */
export type Segment = Ham & AddressableObject & TimeSpan & { startDate?: number; discontinuitySequence?: number };

/**
 * Floating-point tolerance for matching segments by `startTime`. Two segments are considered the same position when
 * `Math.abs(a.startTime - b.startTime) < SEGMENT_TIME_EPSILON`. Used by the source-buffer dedup and segment-loader
 * quality-aware filter to tolerate sub-millisecond drift in segment timestamps across multiple playlists / quality
 * levels.
 */
export const SEGMENT_TIME_EPSILON = 0.0001;

// =============================================================================
// Media Playlist Metadata
// =============================================================================

/**
 * One `#EXT-X-KEY` declaration whose `METHOD` isn't `NONE`, raw attribute values as authored. For Widevine and
 * PlayReady, Mux carries a complete PSSH / PRO as a `data:` URI — the manifest-driven init-data source for EME session
 * creation. `KEYFORMATVERSIONS` is deliberately not captured: nothing consumes it, and Mux emits the non-spec singular
 * `KEYFORMATVERSION` anyway.
 */
export interface MediaPlaylistKey {
  /** `METHOD` — e.g. `SAMPLE-AES`, `AES-128`. Never `NONE`. */
  method: string;
  /** `URI`, resolved against the playlist URL (absolute `data:` / `skd://` pass through). */
  uri?: string;
  /** `KEYFORMAT` — key-system identity; absent means `identity` per RFC 8216. */
  keyFormat?: string;
  /** `KEYID` — non-spec but common extension attribute, hex as authored (`0x…`). */
  keyId?: string;
  /** `IV` — hex as authored (`0x…`). */
  iv?: string;
}

/**
 * Playlist-level metadata surfaced from a parsed media playlist. HLS delivery specifics — not part of the generic
 * CMAF-HAM model — so they live under `Ham.metadata` (read via `getMediaPlaylistMetadata`) rather than as first-class
 * `Track` fields:
 *
 * - `targetDuration` (`#EXT-X-TARGETDURATION`) — reload-cadence basis.
 * - `mediaSequence` (`#EXT-X-MEDIA-SEQUENCE`, default 0) — sequence number of `segments[0]`; the join key for merging
 *   successive reload snapshots.
 * - `playlistType` (`#EXT-X-PLAYLIST-TYPE`) — `VOD` / `EVENT` / undefined.
 * - `endList` (`#EXT-X-ENDLIST`) — playlist is complete; stop reloading.
 */
export interface MediaPlaylistMetadata {
  targetDuration: number;
  mediaSequence: number;
  playlistType?: 'VOD' | 'EVENT';
  endList: boolean;
  /**
   * Whether this rendition carries encrypted segments — any `#EXT-X-KEY` whose `METHOD` isn't `NONE`. Detection only:
   * enough to tell that playback needs decryption support, not enough to perform it.
   *
   * Deliberately _not_ a model-level `protection` shape. CMAF-HAM puts `protection` on `SwitchingSet`, but that can't
   * express two real cases: a clear lead (`METHOD=NONE` segments followed by encrypted ones — protection varies along
   * the timeline within one rendition) or key rotation (its single `defaultKid` can't represent a key changing over
   * time). The structured declarations live in `keys`; this remains the summary fact. Per-rendition because that's
   * HLS's granularity — `EXT-X-KEY` is a media-playlist tag.
   *
   * Conservative for a clear lead: a rendition whose opening segments are clear still reads as encrypted, so it's
   * judged unplayable rather than played until it breaks.
   */
  encrypted?: boolean;
  /**
   * Structured `#EXT-X-KEY` declarations (`METHOD` ≠ `NONE`), deduped by full attribute identity (rotation-heavy
   * playlists re-declare the same key before each segment run) and present only when the rendition carries any.
   * `encrypted` derives from this list; see its note on why protection stays HLS-vocabulary metadata rather than a
   * model-level `protection` shape.
   */
  keys?: readonly MediaPlaylistKey[];
  /**
   * `EXT-X-SERVER-CONTROL` `HOLD-BACK` (seconds) — the server's declared distance from the live edge for clients
   * playing _complete_ segments. Absent when the server doesn't advertise it, in which case the spec default (3 ×
   * target duration) applies. Deliberately HLS vocabulary living in the playlist metadata rather than on `Track`:
   * whether a wall-clock holdback generalizes across delivery formats is unresolved.
   *
   * `PART-HOLD-BACK` is **not** captured — it only applies to clients playing partial segments, and using it while
   * fetching whole segments would put the playhead ahead of the last complete segment. Add it with LL-HLS support.
   */
  holdBack?: number;
  /**
   * Whether the server is delivering this rendition as Low-Latency HLS — any of `#EXT-X-PART`, `#EXT-X-PART-INF`, or
   * `EXT-X-SERVER-CONTROL`'s `PART-HOLD-BACK`.
   *
   * Detection only, and deliberately so: partial segments are ignored by the parser and the loader fetches whole
   * segments, so an LL-HLS playlist plays as standard live at standard latency. Recording the fact is what lets a
   * composition _say_ that rather than silently under-delivering the latency the publisher configured.
   */
  lowLatency?: boolean;
}

/** Key under `Ham.metadata` where {@link MediaPlaylistMetadata} is stored. */
export const MEDIA_PLAYLIST_METADATA_KEY = 'mediaPlaylist';

/** Typed read of the media-playlist metadata stashed in `ham.metadata`. */
export function getMediaPlaylistMetadata(ham: Pick<Ham, 'metadata'>): MediaPlaylistMetadata | undefined {
  return ham.metadata?.[MEDIA_PLAYLIST_METADATA_KEY] as MediaPlaylistMetadata | undefined;
}

// =============================================================================
// Multivariant Playlist Metadata
// =============================================================================

/**
 * One `#EXT-X-SESSION-DATA` tag from a multivariant playlist: arbitrary session-level data keyed by a reverse-DNS
 * `DATA-ID`, carried either inline (`VALUE`) or by reference (`URI`). A playlist may repeat a `DATA-ID` with different
 * `LANGUAGE`s, so entries are a list, not a map. The parser records what the tag says; fetching a `uri` is the business
 * of whichever behavior recognizes the `DATA-ID` (e.g. `com.apple.hls.chapters`).
 */
export interface SessionDataEntry {
  /** `DATA-ID` — identifies the datum (reverse-DNS by convention). */
  dataId: string;
  /** `VALUE` — the inline datum. A tag carries either `value` or `uri`, never both. */
  value?: string;
  /** `URI` — where the datum lives, fully resolved against the playlist URL. */
  uri?: string;
  /**
   * `FORMAT` of the resource at `uri` — `JSON` (a JSON document, the default) or `RAW` (an opaque binary). Only present
   * alongside `uri`; the spec says to ignore `FORMAT` on an inline `VALUE`.
   */
  format?: 'JSON' | 'RAW';
  /** `LANGUAGE` — RFC 5646 tag for the language of `value`. */
  language?: string;
}

/**
 * Playlist-level metadata surfaced from a parsed multivariant playlist. Like {@link MediaPlaylistMetadata}, these are
 * HLS delivery specifics with no CMAF-HAM counterpart, so they live under `Ham.metadata` (read via
 * `getMultivariantPlaylistMetadata` / `getSessionData`) rather than as first-class `Presentation` fields.
 */
export interface MultivariantPlaylistMetadata {
  /** Every `#EXT-X-SESSION-DATA` tag, in playlist order. */
  sessionData: SessionDataEntry[];
}

/** Key under `Ham.metadata` where {@link MultivariantPlaylistMetadata} is stored. */
export const MULTIVARIANT_PLAYLIST_METADATA_KEY = 'multivariantPlaylist';

/** Typed read of the multivariant-playlist metadata stashed in `ham.metadata`. */
export function getMultivariantPlaylistMetadata(ham: Pick<Ham, 'metadata'>): MultivariantPlaylistMetadata | undefined {
  // SAFETY: `parseMultivariantPlaylist` is the only writer of this key, and it
  // writes a `MultivariantPlaylistMetadata`.
  return ham.metadata?.[MULTIVARIANT_PLAYLIST_METADATA_KEY] as MultivariantPlaylistMetadata | undefined;
}

/**
 * The presentation's `#EXT-X-SESSION-DATA` entries, optionally narrowed to one `DATA-ID`. Empty when the playlist
 * carried none, so consumers need no presence check.
 */
export function getSessionData(ham: Pick<Ham, 'metadata'>, dataId?: string): SessionDataEntry[] {
  const entries = getMultivariantPlaylistMetadata(ham)?.sessionData ?? [];

  return dataId === undefined ? entries : entries.filter((entry) => entry.dataId === dataId);
}

// =============================================================================
// Stream Type
// =============================================================================

/**
 * The source's semantic nature — live vs on-demand. A model concept (consumer-facing), distinct from completeness /
 * duration: a live stream that has _ended_ is still `'live'`.
 */
export type StreamType = 'live' | 'on-demand';

/**
 * Derive {@link StreamType} from a media playlist's metadata. Per the model, only `#EXT-X-PLAYLIST-TYPE:VOD` marks
 * on-demand; everything else (EVENT, or the tag absent) is live — completeness (`endList`) never factors in.
 */
export function deriveStreamType(metadata: MediaPlaylistMetadata | undefined): StreamType {
  return metadata?.playlistType === 'VOD' ? 'on-demand' : 'live';
}

// =============================================================================
// Media Playlist Info
// =============================================================================

/** Intermediate representation of a parsed media playlist. Used internally before assembling into full Track structure. */
export interface MediaPlaylistInfo {
  version: number;
  targetDuration: number;
  playlistType: 'VOD' | 'EVENT' | undefined;
  initSegment: AddressableObject | null;
  segments: Segment[];
  duration: number;
  endList: boolean;
}

// =============================================================================
// Presentation
// =============================================================================

/**
 * Presentation - a single playable period of content. Uses TimeSpan fields (startTime always 0, duration optional until
 * track resolved).
 *
 * Extends AddressableObject so `url` contains the original manifest URL. All URLs are fully qualified (parsers resolve
 * relative URLs).
 */
export type Presentation = Ham &
  AddressableObject &
  Partial<TimeSpan> & {
    selectionSets: SelectionSet[];
    /**
     * Live vs on-demand — the source's semantic nature. Populated once a media playlist is parsed (derived from
     * `#EXT-X-PLAYLIST-TYPE` via `deriveStreamType`); orthogonal to duration / completeness.
     */
    streamType?: StreamType;
  };

/**
 * State-shaped presentation that may or may not be resolved yet.
 *
 * The lifecycle is a single value: a caller writes `{ url }`, and the resolver populates the rest in place. `url` is
 * always present; resolved fields (`id`, `selectionSets`, duration) appear once parsing succeeds.
 *
 * Use `isResolvedPresentation` to narrow to `Presentation`.
 */
export type MaybeResolvedPresentation = AddressableObject & Partial<Omit<Presentation, keyof AddressableObject>>;

// =============================================================================
// Type Guards
// =============================================================================

/** Check if a track is resolved (has segments). Works for all track types with overloaded signatures for type narrowing. */
export function isResolvedTrack(track: PartiallyResolvedVideoTrack | VideoTrack): track is VideoTrack;
export function isResolvedTrack(track: PartiallyResolvedAudioTrack | AudioTrack): track is AudioTrack;
export function isResolvedTrack(track: PartiallyResolvedTextTrack | TextTrack): track is TextTrack;
export function isResolvedTrack(track: PartiallyResolvedTrack | ResolvedTrack): track is ResolvedTrack;
export function isResolvedTrack(track: PartiallyResolvedTrack | ResolvedTrack): track is ResolvedTrack {
  return 'segments' in track;
}

/** Check if a presentation has duration (at least one track resolved). Narrows type to include required duration. */
export function hasPresentationDuration(
  presentation: MaybeResolvedPresentation
): presentation is MaybeResolvedPresentation & { duration: number } {
  return presentation.duration !== undefined;
}

/**
 * Narrows a `MaybeResolvedPresentation` to a fully resolved `Presentation`.
 *
 * A presentation is resolved once `resolvePresentation` has parsed the manifest and populated both `id` and
 * `selectionSets`. Both must be present — a partial value with only one of them isn't usable, and letting it through
 * would have downstream behaviors crash when they access `selectionSets`.
 */
export function isResolvedPresentation(
  presentation: MaybeResolvedPresentation | undefined
): presentation is Presentation {
  return presentation !== undefined && presentation.id !== undefined && presentation.selectionSets !== undefined;
}
