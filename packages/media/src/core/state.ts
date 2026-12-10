import type {
  ErrorLike,
  MediaDiagnostic,
  MediaCrossOriginType,
  MediaFeatureAvailability,
  MediaStreamType,
  TextTrackKind,
} from './types';

export type { TextTrackKind };

export interface MediaPlaybackState {
  /**
   * Whether playback is paused.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/paused
   */
  paused: boolean;
  /**
   * Whether playback has reached the end.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/ended
   */
  ended: boolean;
  /** Whether playback has started for the current source. Seeking without playing does not start it. */
  started: boolean;
  /**
   * Whether playback is stalled waiting for data.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/waiting_event
   */
  waiting: boolean;
  /**
   * Whether the media starts playing on its own once it can.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/autoplay
   */
  autoplay: boolean;
  /**
   * Whether the media is trying to autoplay: `autoplay` is set, and playback hasn't started yet. Clears when playback
   * starts, when `pause()` cancels it, and when the autoplay is refused. Browsers don't announce a refusal, so it shows
   * as the media being able to play through but staying paused; embeds report one with a `pause` or `error` event.
   * Controls treat it as playback that's about to begin.
   */
  autoplaying: boolean;
  /**
   * Whether playback restarts from the beginning when it reaches the end.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/loop
   */
  loop: boolean;
  /**
   * Start playback. Updates `paused` immediately when the media starts.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play
   */
  play(): Promise<void>;
  /**
   * Pause playback. Updates `paused` immediately, and cancels a pending autoplay.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/pause
   */
  pause(): void;
  /** Turn looping on or off. Updates `loop` immediately, since the media fires no event for it. */
  setLoop(loop: boolean): void;
}

export interface MediaVolumeState {
  /**
   * Volume level from 0 (silent) to 1 (max).
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/volume
   */
  volume: number;
  /**
   * Whether audio is muted.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/muted
   */
  muted: boolean;
  /**
   * Whether volume can be programmatically set on this platform.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/volume
   */
  volumeAvailability: MediaFeatureAvailability;
  /**
   * Whether the media can be muted. Separate from `volumeAvailability` because the two come apart: an embed can take a
   * mute command while offering no way to set a level, and iOS Safari refuses a volume write on media that mutes
   * perfectly well.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/muted
   */
  mutedAvailability: MediaFeatureAvailability;
  /**
   * Set volume (clamped 0-1). Returns the clamped value.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/volume
   */
  setVolume(volume: number): number;
  /**
   * Set the muted state, updating the store immediately. Unmuting at volume 0 restores volume to 0.25. Returns the new
   * muted value.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/muted
   */
  setMuted(muted: boolean): boolean;
}

export interface MediaTimeState {
  /**
   * Current playback position in seconds.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/currentTime
   */
  currentTime: number;
  /**
   * Total duration in seconds (0 if unknown).
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/duration
   */
  duration: number;
  /**
   * Whether a seek operation is in progress.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/seeking
   */
  seeking: boolean;
  /**
   * Seek to a time in seconds. Returns the actual position after seek.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/currentTime
   */
  seek(time: number): Promise<number>;
}

export interface MediaSourceState {
  /**
   * Current media source URL (empty string if none).
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/currentSrc
   */
  currentSrc: string;
  /**
   * Whether enough data is loaded to begin playback.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/readyState
   */
  canPlay: boolean;
}

export interface MediaStreamTypeState {
  /**
   * Current stream delivery type.
   *
   * Components use this to show live-specific UI (for example, a live indicator or a "jump to live edge" button) or
   * hide the time display.
   *
   * @see https://github.com/video-dev/media-ui-extensions/blob/main/proposals/0010-stream-type.md
   */
  streamType: MediaStreamType;
}

/** Resolved content metadata exposed by the player store. */
export interface MediaMetadataState {
  /** The resolved content title. Set it through the player, not through the store. */
  title: string;
  /**
   * The resolved poster URL, independent of the media component's own `poster`. Set it through the player, not through
   * the store.
   */
  poster: string;
}

export interface MediaLiveState {
  /**
   * Playback time where the live edge begins.
   *
   * Playback is live when `currentTime >= liveEdgeStart`. `NaN` when the stream is not live or the value is unknown.
   *
   * @see https://github.com/video-dev/media-ui-extensions/blob/main/proposals/0007-live-edge.md
   */
  liveEdgeStart: number;
  /**
   * Describes the kind of live window available. This value is not a duration.
   *
   * `0` for a sliding live window, `Infinity` for a live event with playback history, and `NaN` for on-demand or
   * unknown.
   */
  targetLiveWindow: number;
}

export interface MediaBufferState {
  /**
   * Buffered time ranges as [start, end] tuples.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/buffered
   */
  buffered: [number, number][];
  /**
   * Seekable time ranges as [start, end] tuples.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/seekable
   */
  seekable: [number, number][];
}

export interface MediaFullscreenState {
  /**
   * Whether fullscreen mode is currently active.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API
   */
  isFullscreen: boolean;
  /**
   * Whether fullscreen can be requested on this platform.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Document/fullscreenEnabled
   */
  fullscreenAvailability: MediaFeatureAvailability;
  /**
   * Enter fullscreen mode. Tries container first, falls back to media component.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen
   */
  requestFullscreen(): Promise<void>;
  /**
   * Exit fullscreen mode.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Document/exitFullscreen
   */
  exitFullscreen(): Promise<void>;
}

export interface MediaControlsState {
  /** Whether the user has recently interacted with the player. */
  userActive: boolean;
  /** Whether controls should be visible. */
  controlsVisible: boolean;
  /**
   * Keep controls visible during a sustained interaction.
   *
   * The returned function releases the lock. Multiple concurrent locks are supported and each release function is
   * idempotent.
   */
  requestControlsLock(): () => void;
  /** Toggle controls visibility, or force it with `forceShow`. Returns the new `controlsVisible` value. */
  toggleControls(forceShow?: boolean): boolean;
  /**
   * Whether the viewer chose to show (`true`) or hide (`false`) the controls, as with a native player's Show controls
   * menu item and like a media element's `controls`. `undefined` leaves them to the skin, which can hide them until
   * playback starts. `false` keeps `controlsVisible` false.
   */
  controls?: boolean | undefined;
  /**
   * Whether the skin hides the controls until playback starts, read from the container's
   * `--media-controls-before-start` when the player attaches and on each context menu request.
   */
  controlsHiddenBeforeStart?: boolean | undefined;
  /**
   * Show (`true`) or hide (`false`) the controls; `true` also shows them before playback starts. `undefined` leaves
   * them to the skin again.
   */
  setControls?(controls: boolean | undefined): void;
}

export interface MediaPlaybackRateState {
  /**
   * Available playback rates.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/playbackRate
   */
  readonly playbackRates: readonly number[];
  /**
   * Current playback rate.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/playbackRate
   */
  playbackRate: number;
  /**
   * Whether the media can change its playback rate. `unsupported` when the attached media has no `playbackRate` at all,
   * such as an embed whose provider takes no speed command.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/playbackRate
   */
  playbackRateAvailability: MediaFeatureAvailability;
  /**
   * Set the playback rate, clamped to the rates the media accepts.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/playbackRate
   */
  setPlaybackRate(rate: number): void;
}

export interface MediaVideoRendition {
  /** Rendition id, used by `selectVideoRendition`. */
  id: string;
  width?: number;
  height?: number;
  bitrate?: number;
  frameRate?: number;
  codec?: string;
  selected: boolean;
}

export interface MediaQualityState {
  /** Video renditions available for manual quality selection. */
  videoRenditionList: MediaVideoRendition[];
  /** Video rendition currently playing, including when automatic ABR is selected. */
  activeVideoRendition: MediaVideoRendition | null;
  /** Select a video rendition by `id`, or automatic ABR with `"auto"`. */
  selectVideoRendition(id: string): void;
}

export interface MediaAudioTrack {
  /** Track id, used by `selectAudioTrack`. */
  id: string;
  kind?: string;
  label: string;
  language: string;
  enabled: boolean;
}

export interface MediaAudioTrackState {
  /** Audio tracks available for manual track selection. */
  audioTrackList: MediaAudioTrack[];
  /** Select an audio track by `id`. */
  selectAudioTrack(id: string): void;
}

/**
 * A text cue as plain data.
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/API/VTTCue
 * @see https://developer.mozilla.org/en-US/docs/Web/API/DataCue
 */
export interface MediaTextCue<Value = unknown> {
  /** The cue's own id, or one derived from its position in the track when it has none. */
  id: string;
  startTime: number;
  /** Equals `startTime` for a point. */
  endTime: number;
  /** The cue's text, or an empty string when it carries only data. */
  text: string;
  /**
   * Structured data: a data cue's `value`, or JSON parsed from the text of a `metadata` cue when it is an object or
   * array.
   */
  value?: Value;
  /** What `value` holds, such as `org.id3`. */
  type?: string;
}

/**
 * The mode of a text track.
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/API/TextTrack/mode
 */
export type TextTrackMode = 'showing' | 'disabled' | 'hidden';

/**
 * A text track.
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/API/TextTrack
 */
export interface MediaTextTrack<Kind extends string = TextTrackKind> {
  /** Track id, used by `selectSubtitlesTrack`. */
  id: string;
  kind: Kind;
  label: string;
  language: string;
  mode: TextTrackMode;
  /** Where the track came from: the media, or the app through the player. */
  source: TextTrackSource;
}

/** Where a text track came from: the media, or the app through the player. */
export type TextTrackSource = 'media' | 'app';

/**
 * Picks text tracks by kind, label, or language, or with a function. Each given field must match; a kind list matches
 * any kind in it.
 */
export type TextTrackFilter =
  | {
      kind?: TextTrackKind | readonly TextTrackKind[] | undefined;
      label?: string | undefined;
      language?: string | undefined;
    }
  | ((track: MediaTextTrack) => boolean);

/** One text track's cues, as plain data. */
export interface MediaTrackCues<Value = unknown> {
  /** The track the cues belong to, as `textTrackList` lists it. */
  track: MediaTextTrack;
  /** Every cue, ordered by start time. */
  cues: MediaTextCue<Value>[];
  /** The cues active at the current time. A point stays active for one second. */
  activeCues: MediaTextCue<Value>[];
}

/** The first `kind="metadata" label="thumbnails"` track. */
export interface MediaThumbnailsTrack {
  /** The track's cues, whose text points at thumbnail images. */
  cues: MediaTextCue[];
  /** The `<track>` element's `src` for resolving relative cue text URLs. */
  src: string | null;
  /**
   * The media component's CORS mode, mapped through the CORS-settings-attribute rules, or `null` when it is not in CORS
   * mode. Thumbnail UI fetches the sprite sheets the cues point at with this mode, since a cross-origin `<track>` only
   * loads at all when the media component is CORS-enabled.
   */
  crossOrigin: MediaCrossOriginType | null;
}

/**
 * Text track state. Member prefixes follow the authored track identity: `subtitles` covers `kind="captions"` and
 * `kind="subtitles"`, `chapters` is `kind="chapters"`, and `thumbnails` is `label="thumbnails"`.
 */
export interface MediaTextTrackState {
  /** Every text track: the media's, then those the app added through the player. `source` tells them apart. */
  textTrackList: MediaTextTrack[];
  /** Whether a captions/subtitles track is showing. */
  subtitlesShowing: boolean;
  /**
   * Toggle captions/subtitles visibility. Showing enables one caption/subtitle track. A track already showing stays
   * selected. Otherwise, selection prefers the last track shown, then a track matching the browser language, then the
   * first available track. Returns whether a track is showing.
   */
  toggleSubtitles(forceShow?: boolean): boolean;
  /** Show the captions/subtitles track with `id`, or turn captions/subtitles off with `null`. */
  selectSubtitlesTrack(id: string | null): void;
  /**
   * Cues from the media's first `kind="chapters"` track, with cue ends clamped to a finite media duration. When the
   * media has none, cues from the first chapters track the app added, where a chapter without an end runs to the next
   * one and the last to the end of the media.
   */
  chaptersCues: MediaTextCue[];
  /** The first thumbnails track, or `null` when there is none. */
  thumbnailsTrack: MediaThumbnailsTrack | null;
}

/** Cues for the text tracks being read. */
export interface MediaTextCuesState {
  /**
   * Cues for the tracks being read: `metadata` and `chapters` tracks that aren't disabled, except the thumbnails track,
   * plus any track a `watchTextCues()` filter matches. In `textTrackList` order.
   */
  textCues: MediaTrackCues[];
  /**
   * Read cues for more tracks, such as captions for an interactive transcript. Cues are tracked until the returned
   * function is called.
   */
  watchTextCues(filter: TextTrackFilter): () => void;
}

export interface MediaErrorState {
  /**
   * The current media error, or null if none.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/error
   */
  error: ErrorLike | null;
  /** Dismiss the current error by clearing it. */
  dismissError(): void;
}

export type RemotePlaybackConnectionState = 'disconnected' | 'connecting' | 'connected';

export interface MediaRemotePlaybackState {
  /**
   * Current remote playback connection state.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/RemotePlayback/state
   */
  remotePlaybackState: RemotePlaybackConnectionState;
  /**
   * Whether remote playback can be requested on this platform.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/RemotePlayback
   */
  remotePlaybackAvailability: MediaFeatureAvailability;
  /**
   * Prompt the user to pick a remote playback device. Exits fullscreen first when connecting.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/RemotePlayback/prompt
   */
  promptRemotePlayback(): Promise<void>;
}

export interface MediaPictureInPictureState {
  /**
   * Whether picture-in-picture mode is currently active.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Picture-in-Picture_API
   */
  isPictureInPicture: boolean;
  /**
   * Whether picture-in-picture can be requested on this platform.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Document/pictureInPictureEnabled
   */
  pictureInPictureAvailability: MediaFeatureAvailability;
  /**
   * Enter picture-in-picture mode, exiting fullscreen first. Rejects before metadata is loaded.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestPictureInPicture
   */
  requestPictureInPicture(): Promise<void>;
  /**
   * Exit picture-in-picture mode.
   *
   * @see https://developer.mozilla.org/en-US/docs/Web/API/Document/exitPictureInPicture
   */
  exitPictureInPicture(): Promise<void>;
}

export interface MediaStatsState {
  /** Whether the playback stats panel is open. */
  statsOpen: boolean;
  /** Open or close the playback stats panel. */
  setStatsOpen(open: boolean): void;
}

/**
 * How stats read the player, kept out of the stats feature's public state.
 *
 * @internal
 */
export interface MediaStatsReader {
  /**
   * Read the player's figures for debugging. Values change continuously and are not in the store, so a stats panel
   * reads them each second while open. The first read loads the code that measures them. Resolves to `undefined` while
   * there's no media to read.
   */
  readStats(): Promise<MediaStatsReading | undefined>;
}

/**
 * The player's figures for debugging, such as a stats panel shows. Each is measured when read, so a panel measures only
 * the figures it shows. `undefined` means unknown.
 *
 * @internal
 */
export interface MediaStatsReading {
  /** The engine playing the source, such as `hlsjs`, `shaka`, or `browser`. */
  readonly engine: string | undefined;
  /** How media data reaches the element: Media Source Extensions, or the browser's own loading. */
  readonly delivery: 'mse' | 'native' | undefined;
  readonly sourceUrl: string | undefined;
  /** Decoded frame width, in pixels. */
  readonly videoWidth: number | undefined;
  /** Decoded frame height, in pixels. */
  readonly videoHeight: number | undefined;
  /** Frames per second of media time, as measured from presented frames. */
  readonly frameRate: number | undefined;
  readonly decodedFrames: number | undefined;
  readonly droppedFrames: number | undefined;
  /** Estimated download bandwidth, in bits per second. */
  readonly bandwidthEstimate: number | undefined;
  /** Bytes of media downloaded since the source loaded. */
  readonly bytesLoaded: number | undefined;
  /** Seconds buffered ahead of the playhead. */
  readonly bufferAhead: number | undefined;
  /** Seconds behind the live edge. */
  readonly liveLatency: number | undefined;
  /** Seconds behind the live edge the engine aims for. */
  readonly targetLiveLatency: number | undefined;
  /** Width of the area the player draws video into, in CSS pixels. */
  readonly viewportWidth: number | undefined;
  /** Height of the area the player draws video into, in CSS pixels. */
  readonly viewportHeight: number | undefined;
  /** Device pixels per CSS pixel. */
  readonly pixelRatio: number | undefined;
  /** Milliseconds from the first play request to the first frame playing. */
  readonly startupTime: number | undefined;
  /** Times playback stalled waiting for data after it started, seeks aside. */
  readonly stalls: number | undefined;
  /** Seconds spent stalled, counting a stall still in progress. */
  readonly stallTime: number | undefined;
  /** The media's engine-specific facts. */
  readonly diagnostics: readonly MediaDiagnostic[] | undefined;
  /** Any other figure the media has, such as an engine's own, by property name, when it's a number or a string. */
  read(name: string): number | string | undefined;
}
