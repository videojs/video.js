import {
  type AudioTrackListLike,
  type EngineAdapter,
  type MediaContentData,
  MediaError,
  type TimeRangeLike,
  type VideoRenditionListLike,
} from '@videojs/media';
import { isNull, isUndefined } from '@videojs/utils/predicate';

import { NativeAudioTrackList } from './audio-track-list';
import { type NativeEngineHandle, requireEngineStore, toEngineHandle } from './engine-store';
import type { NativeEvents, NativeMedia } from './native-capability';
import type { PlayerEvent, PlayerTimeRange } from './NativeEngineStore';
import { type PlayerSurface, PlayerSurfaceHost } from './player-surface-host';
import { NativeVideoRenditionList } from './video-rendition-list';

export interface ReactNativeMediaProps {
  /** URL of the media to load. */
  src: string;
}

export const reactNativeMediaDefaultProps: ReactNativeMediaProps = {
  src: '',
};

function toTimeRanges(ranges: readonly PlayerTimeRange[]): TimeRangeLike {
  return {
    length: ranges.length,
    start: (index) => rangeAt(ranges, index).start,
    end: (index) => rangeAt(ranges, index).end,
  };
}

// Out-of-range access throws on the web too (`IndexSizeError`).
function rangeAt(ranges: readonly PlayerTimeRange[], index: number): PlayerTimeRange {
  const range = ranges[index];
  if (isUndefined(range)) throw new RangeError(`Index ${index} is out of range for ${ranges.length} time ranges.`);

  return range;
}

const EMPTY_TIME_RANGES = toTimeRanges([]);

type PlayerEventType = PlayerEvent['type'];

const PLAYER_EVENT_TYPES: readonly PlayerEventType[] = [
  'loadstart',
  'emptied',
  'loadedmetadata',
  'durationchange',
  'progress',
  'canplay',
  'canplaythrough',
  'error',
  'play',
  'pause',
  'playing',
  'waiting',
  'ended',
  'seeking',
  'seeked',
  'timeupdate',
  'ratechange',
  'contentdatachange',
  'audiotrackchange',
  'videorenditionchange',
  'videorenditionactivechange',
];

const isPlayerEventType = (type: string): type is PlayerEventType =>
  PLAYER_EVENT_TYPES.includes(type as PlayerEventType);

/**
 * Media adapter over a native player addressed by a {@link NativeEngineHandle}.
 *
 * Commands forward to the `VideoJSEngineStore` TurboModule, and every readable property reads its synchronous getters,
 * which return the native state snapshot without waiting on the player's thread. Commands write their effect into that
 * snapshot before returning, so `paused` reads `false` straight after `play()`, as on the web. Events from the
 * handle-tagged `onPlayerEvent` channel are re-emitted; their payloads are left to listeners that want a value without
 * a round trip, since an in-flight payload can be older than the snapshot.
 *
 * Satisfies `NativeMedia`, and at runtime `isMediaSourceCapable` too, which is what core's platform-neutral `playback`,
 * `time`, `buffer`, `error`, `metadata`, `playbackRate`, `quality` and `audioTrack` features check for. It exposes
 * `audioTracks` but not the rest of the web's audio track capability: a native player's tracks come from the source, so
 * there is nothing to add or remove. `src` and `loop` are the adapter's own, as attributes are an element's: it
 * forwards them to native but doesn't read them back.
 */
export class ReactNativeMedia
  extends PlayerSurfaceHost<NativeEvents>
  implements NativeMedia<NativeEvents>, EngineAdapter<NativeEngineHandle, PlayerSurface>
{
  #handle: NativeEngineHandle | null;
  #ownsHandle: boolean;
  #subscription: { remove(): void } | null = null;
  #src = reactNativeMediaDefaultProps.src;
  #loop = false;
  #defaultPlaybackRate = 1;
  #error: { code: number; message: string; value: MediaError } | null = null;
  #contentData: MediaContentData | null = null;
  #audioTracks = new NativeAudioTrackList(
    () => (isNull(this.#handle) ? [] : requireEngineStore().getAudioTracks(this.#handle)),
    (index) => {
      if (!isNull(this.#handle)) requireEngineStore().selectAudioTrack(this.#handle, index);
    }
  );
  #videoRenditions = new NativeVideoRenditionList(
    () => (isNull(this.#handle) ? [] : requireEngineStore().getVideoRenditions(this.#handle)),
    (index) => {
      if (!isNull(this.#handle)) requireEngineStore().selectVideoRendition(this.#handle, index);
    }
  );

  /**
   * @param options - Pass `handle` to adopt an externally owned native player; it will not be destroyed with this
   *   adapter. Omit it to create and own one.
   */
  constructor(options?: { handle?: NativeEngineHandle }) {
    super();

    const store = requireEngineStore();
    const adopted = options?.handle;

    this.#ownsHandle = isUndefined(adopted);
    this.#handle = this.#ownsHandle ? toEngineHandle(store.createPlayer(null)) : adopted!;

    this.#subscription = store.onPlayerEvent((event) => {
      if (event.handle !== this.#handle) return;

      this.#handleNativeEvent(event.type);
    });

    // when adopting a handle, native may already have renditions loaded so pick them up
    this.#videoRenditions.refresh();
    this.#audioTracks.refresh();
  }

  /** The native player handle. `EngineAdapter`'s engine reference. */
  get engine(): NativeEngineHandle | null {
    return this.#handle;
  }

  /**
   * Readable during render — the handle is created in the constructor, so a surface can bind it on first paint with no
   * null pass.
   */
  get handle(): NativeEngineHandle | null {
    return this.#handle;
  }

  /**
   * URL of the media to load. Reads back the value last set. Setting a new URL loads it, keeps playing if the player
   * was playing, and resets `playbackRate` to `defaultPlaybackRate`. Setting an empty string doesn't unload the current
   * media.
   */
  get src(): string {
    return this.#src;
  }

  /** The same value as `src`. */
  get currentSrc(): string {
    // mirror src for now.  ReactNativeMedia doesn't support <source> elements yet
    return this.#src;
  }

  set src(value: string) {
    if (this.#src === value) return;

    this.#src = value;

    // An empty src has no native equivalent — the spec has no clear operation,
    // so an idle player stays idle rather than being handed ''.
    if (isNull(this.#handle) || value === '') return;

    requireEngineStore().setSource(this.#handle, value);
    this.#resetPlaybackRate();
  }

  /**
   * Whether playback starts over when it reaches the end instead of ending. Reads back the value last set. `Video` has
   * no `loop` prop, so set it here.
   */
  get loop(): boolean {
    return this.#loop;
  }

  set loop(value: boolean) {
    if (this.#loop === value) return;

    this.#loop = value;

    if (isNull(this.#handle)) return;

    requireEngineStore().setLoop(this.#handle, value);
  }

  /**
   * Starts or resumes playback, from the beginning if the media has ended. The promise resolves once the command is
   * sent, not when playback starts, and rejects if the adapter has been destroyed.
   */
  play(): Promise<void> {
    if (isNull(this.#handle)) {
      return Promise.reject(new Error('@videojs/react-native: the native player has been destroyed.'));
    }

    requireEngineStore().play(this.#handle);
    return Promise.resolve();
  }

  /** Pauses playback. */
  pause(): void {
    if (isNull(this.#handle)) return;

    requireEngineStore().pause(this.#handle);
  }

  /** Reloads the current source from scratch. */
  load(): void {
    if (isNull(this.#handle)) return;

    requireEngineStore().load(this.#handle);
    this.#resetPlaybackRate();
  }

  /** Whether playback is paused. */
  get paused(): boolean {
    return isNull(this.#handle) ? true : requireEngineStore().isPaused(this.#handle);
  }

  /** Whether playback has reached the end of the media. Seeking or playing again clears it. */
  get ended(): boolean {
    return isNull(this.#handle) ? false : requireEngineStore().isEnded(this.#handle);
  }

  /** Seconds. Setting it seeks, and reads back the target straight away while `seeking`. */
  get currentTime(): number {
    return isNull(this.#handle) ? 0 : requireEngineStore().getCurrentTime(this.#handle);
  }

  set currentTime(value: number) {
    if (isNull(this.#handle)) return;

    requireEngineStore().setCurrentTime(this.#handle, value);
  }

  /** Seconds; `NaN` until known and `Infinity` for live. */
  get duration(): number {
    return isNull(this.#handle) ? Number.NaN : requireEngineStore().getDuration(this.#handle);
  }

  /**
   * Buffered time ranges, in seconds. On Android this is at most one range, from the current position to the end of the
   * buffer.
   */
  get buffered(): TimeRangeLike {
    return isNull(this.#handle) ? EMPTY_TIME_RANGES : toTimeRanges(requireEngineStore().getBuffered(this.#handle));
  }

  /**
   * Time ranges that can be seeked to, in seconds. iOS reports the ranges the player gives for the media. Android
   * reports one range from `0` to the length of the media or of the live window, or none when the media can't be
   * seeked.
   */
  get seekable(): TimeRangeLike {
    return isNull(this.#handle) ? EMPTY_TIME_RANGES : toTimeRanges(requireEngineStore().getSeekable(this.#handle));
  }

  /**
   * Playback speed, where `1` is normal. Setting it applies the value without clamping it to a range; `0` and negative
   * values are ignored.
   */
  get playbackRate(): number {
    return isNull(this.#handle) ? this.#defaultPlaybackRate : requireEngineStore().getPlaybackRate(this.#handle);
  }

  /** Must be positive; native ignores anything else. */
  set playbackRate(value: number) {
    if (isNull(this.#handle)) return;

    requireEngineStore().setPlaybackRate(this.#handle, value);
  }

  /** The rate a new source starts at. */
  get defaultPlaybackRate(): number {
    return this.#defaultPlaybackRate;
  }

  set defaultPlaybackRate(value: number) {
    this.#defaultPlaybackRate = value;
  }

  /**
   * Metadata the media itself carries: `title` and `poster`, each set only when the media supplies it. `storyboard` is
   * always `null`. Returns the same object until one of the values changes.
   */
  get contentData(): MediaContentData {
    // One object while native reports the same values, so the metadata feature doesn't see a new one per read. Nothing
    // native can supply a `storyboard`.
    const native = isNull(this.#handle) ? {} : requireEngineStore().getContentData(this.#handle);
    const cached = this.#contentData;
    if (!isNull(cached) && cached.title === native.title && cached.poster === native.poster) return cached;

    this.#contentData = { ...native, storyboard: null };
    return this.#contentData;
  }

  /** The current playback error, or `null` when there is none. Returns the same object until the error changes. */
  get error(): MediaError | null {
    // One `MediaError` while native reports the same error, so readers comparing by identity don't see a new one per
    // read. An empty message falls back to `MediaError`'s default for the code.
    const native = isNull(this.#handle) ? null : requireEngineStore().getError(this.#handle);

    if (isNull(native)) {
      this.#error = null;
      return null;
    }

    if (this.#error?.code !== native.code || this.#error.message !== native.message) {
      this.#error = { ...native, value: new MediaError(native.message, native.code) };
    }

    return this.#error.value;
  }

  /**
   * The current source's audio tracks, as an `AudioTrackListLike`. Setting a track's `enabled` to `true` switches
   * playback to it; native plays one track at a time, so setting it to `false` does nothing. The list fires `change`
   * when the tracks or the enabled one change. Empty until the source reports its tracks.
   */
  get audioTracks(): AudioTrackListLike {
    return this.#audioTracks;
  }

  /**
   * The current source's video renditions, as a `VideoRenditionListLike`. Setting `selectedIndex`, or a rendition's
   * `selected`, fixes playback to that rendition, though iOS only caps playback at its bitrate and size. Setting
   * `selectedIndex` to `-1` returns to adaptive selection. The list fires `change` when the renditions or the selection
   * change, and `activechange` when the playing rendition changes. Empty until the source reports its renditions.
   */
  get videoRenditions(): VideoRenditionListLike {
    return this.#videoRenditions;
  }

  /** Whether a seek is in progress. */
  get seeking(): boolean {
    return isNull(this.#handle) ? false : requireEngineStore().isSeeking(this.#handle);
  }

  /**
   * How much of the media is ready to play: `0` nothing, `1` metadata, `2` data at the current position, `3` data ahead
   * of it, `4` enough to keep playing. Android never reports `3`.
   */
  get readyState(): number {
    return isNull(this.#handle) ? 0 : requireEngineStore().getReadyState(this.#handle);
  }

  /** Stops listening to the native player, and destroys it if this adapter created it. Safe to call more than once. */
  override destroy(): void {
    if (this.destroyed) return;

    this.#subscription?.remove();
    this.#subscription = null;

    if (!isNull(this.#handle) && this.#ownsHandle) {
      requireEngineStore().destroyPlayer(this.#handle);
    }

    this.#handle = null;
    // these refresh()-es clear the track lists because the handle is gone
    this.#audioTracks.refresh();
    this.#videoRenditions.refresh();
    super.destroy();
  }

  // A media element's load starts the new source at `defaultPlaybackRate`.
  #resetPlaybackRate(): void {
    if (isNull(this.#handle) || this.playbackRate === this.#defaultPlaybackRate) return;

    requireEngineStore().setPlaybackRate(this.#handle, this.#defaultPlaybackRate);
  }

  #handleNativeEvent(type: string): void {
    if (!isPlayerEventType(type)) {
      if (__DEV__) {
        console.warn(`@videojs/react-native: unrecognized native player event '${type}'.`);
      }

      return;
    }

    // A media element reports these on its `audioTracks` and `videoRenditions` lists rather than itself.
    if (type === 'audiotrackchange') return this.#audioTracks.sync();

    if (type === 'videorenditionchange') return this.#videoRenditions.sync('change');

    if (type === 'videorenditionactivechange') return this.#videoRenditions.sync('activechange');

    // A new source starts with no tracks or renditions; re-read before listeners rebind to the lists.
    if (type === 'loadstart' || type === 'emptied') {
      this.#audioTracks.refresh();
      this.#videoRenditions.refresh();
    }

    this.emit(type);
  }
}
