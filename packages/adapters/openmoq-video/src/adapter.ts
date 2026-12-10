import { type Level, Player, type PlayerOptions, type PlayerState } from '@openmoq/playa';
import {
  MediaError,
  MediaReadyState,
  type MediaReadyStateValue,
  type MediaStreamType,
  MediaStreamTypes,
  type Video,
} from '@videojs/media';
import { MediaTracksMixin } from '@videojs/media/media-tracks';
import { abortable } from '@videojs/utils/events';
import { noop } from '@videojs/utils/function';
import { isUndefined } from '@videojs/utils/predicate';

import { OpenMoqMediaTracksMixin } from './media-tracks';

/**
 * Connection fields for one broadcast, passed to the Playa `Player` as-is.
 *
 * @internal
 */
export type OpenMoqSource = Pick<PlayerOptions, 'url' | 'namespace' | 'catalogTrackName' | 'certHash' | 'draftVersion'>;

type CatalogVideoTrack = Player['videoGroups'][number]['tracks'][number];

interface LiveEdgeAnchor {
  currentTime: number;
  wallTime: number;
}

// LOC play time runs through stalls, so a LOC stall holds `currentTime` and ends on the next drawn frame instead.
interface Stall {
  currentTime: number;
  onCanvas: boolean;
  renderedAtUs: number | undefined;
}

/** @internal */
export interface OpenMoqAdapterProps {
  src: string;
  source: OpenMoqSource | null;
}

class OpenMoqAdapterCore extends EventTarget implements Partial<Video> {
  static readonly defaultProps: OpenMoqAdapterProps = {
    src: '',
    source: null,
  };

  /** Engine this media plays through, reported to analytics such as Mux Data. */
  static readonly engineName: string = 'openmoq-playa';

  #video: HTMLVideoElement | null = null;
  #canvas: HTMLCanvasElement | null = null;
  #player: Player | null = null;
  #unsubscribes: (() => void)[] = [];
  #source: OpenMoqSource | null = OpenMoqAdapterCore.defaultProps.source;
  #readyState: MediaReadyStateValue = MediaReadyState.HAVE_NOTHING;
  #playerState: PlayerState | null = null;
  #error: MediaError | null = null;
  #volume = 1;
  #muted = false;
  #catalogTrack: CatalogVideoTrack | undefined;
  #liveEdgeAnchor: LiveEdgeAnchor | null = null;
  #stall: Stall | null = null;
  #pausedProgressInterval: ReturnType<typeof setInterval> | null = null;
  // Aborted on every load, detach and pause, so a pending `play()` rejects as on a media element.
  #playAbort = new AbortController();
  // Guards async player creation across source changes and attach/detach cycles.
  #generation = 0;
  #loading: Promise<void> = Promise.resolve();
  #teardown: Promise<void> = Promise.resolve();

  /** The Playa `Player` for the current source (null until one is created, and once its load fails). */
  get engine(): Player | null {
    return this.#player;
  }

  get target(): HTMLVideoElement | null {
    return this.#video;
  }

  /** Bind the `<video>`; each load also takes the `<canvas>` beside it, which Playa needs only for LOC video. */
  attach(target: HTMLVideoElement | null): void {
    if (!target) {
      this.detach();
      return;
    }

    if (this.#video === target) return;

    if (this.#video) this.detach();

    this.#video = target;
    this.#reload();
  }

  detach(): void {
    if (!this.#video) return;

    this.#generation++;
    this.#abortPlay();
    this.#release();
    this.#error = null;
    this.#video = null;
    this.#canvas = null;
  }

  destroy(): void {
    this.detach();
  }

  get src(): string {
    return this.#source?.url ?? '';
  }
  /**
   * Relay URL. It only replaces the URL of the current `source`; with no `source` there is no namespace, so nothing
   * loads.
   */
  set src(value: string) {
    if (__DEV__ && value && !this.#source?.namespace)
      console.warn('[openmoq-video] `src` only sets the relay URL; set `source` with a `namespace` to load a stream.');

    this.source = value ? { namespace: '', ...this.#source, url: value } : null;
  }

  get currentSrc(): string {
    return this.#player || this.#error ? this.src : '';
  }

  get source(): OpenMoqSource | null {
    return this.#source;
  }
  /** A source equal field by field to the current one keeps the stream; `load()` reconnects it. */
  set source(value: OpenMoqSource | null) {
    const same = isSameSource(this.#source, value);

    this.#source = value;

    if (same) return;

    this.#reload();
    this.dispatchEvent(new Event('sourcechange'));
  }

  get readyState(): MediaReadyStateValue {
    return this.#readyState;
  }

  load(): void {
    this.#reload();
  }

  get paused(): boolean {
    return this.#player?.state !== 'playing';
  }

  get ended(): boolean {
    return this.#playerState === 'ended';
  }

  get seeking(): boolean {
    return false;
  }

  get streamType(): MediaStreamType {
    if (this.#readyState < MediaReadyState.HAVE_METADATA) return MediaStreamTypes.UNKNOWN;

    return this.#catalogTrack?.isLive === false ? MediaStreamTypes.ON_DEMAND : MediaStreamTypes.LIVE;
  }

  // Playa cannot seek back yet, so live is a sliding window.
  get targetLiveWindow(): number {
    return this.streamType === MediaStreamTypes.LIVE ? 0 : Number.NaN;
  }

  // Playa exposes no live edge, so it is estimated: it starts at the newest group and then runs on wall time from
  // `playing`. A pause leaves the playhead behind it, and so does a CMAF stall (LOC play time runs through stalls).
  get liveEdgeStart(): number {
    if (this.streamType !== MediaStreamTypes.LIVE || this.ended) return Number.NaN;

    const anchor = this.#liveEdgeAnchor;
    if (!anchor) return this.currentTime;

    return anchor.currentTime + (performance.now() - anchor.wallTime) / 1000;
  }

  get error(): MediaError | null {
    return this.#error;
  }

  async play(): Promise<void> {
    const { signal } = this.#playAbort;

    await abortable(this.#loading, signal);
    signal.throwIfAborted();

    const player = this.#player;
    if (player?.state !== 'loading' && player?.state !== 'paused') return;

    player.play();
  }

  pause(): void {
    this.#abortPlay('The play() request was interrupted by a call to pause().');

    // Playa throws when pausing from any state but `playing`.
    if (this.#player?.state === 'playing') this.#player.pause();
  }

  get volume(): number {
    return this.#volume;
  }
  // Throws as `HTMLMediaElement` does; Playa would clamp the level, and its `<video>` throws on a non-finite one.
  set volume(value: number) {
    if (!Number.isFinite(value)) throw new TypeError('The provided volume is non-finite.');

    if (value < 0 || value > 1) {
      throw new DOMException(`The volume provided (${value}) is outside the range [0, 1].`, 'IndexSizeError');
    }

    if (this.#volume === value) return;

    this.#volume = value;

    if (this.#player) {
      this.#player.setVolume(value);
    } else {
      this.dispatchEvent(new Event('volumechange'));
    }
  }

  get muted(): boolean {
    return this.#muted;
  }
  set muted(value: boolean) {
    if (this.#muted === value) return;

    this.#muted = value;

    const player = this.#player;

    if (!player) {
      this.dispatchEvent(new Event('volumechange'));
    } else if (value) {
      player.mute();
    } else {
      // Playa activates LOC audio inside `unmute()`, which must run within the user gesture.
      player.unmute().then(
        () => this.#syncMuted(player),
        (cause) => {
          if (__DEV__ && player === this.#player)
            console.warn('[openmoq-video] Failed to start audio on unmute.', cause);

          this.#syncMuted(player);
        }
      );
    }
  }

  // CMAF: <video>.currentTime; LOC: elapsed playback time, held through a stall.
  get currentTime(): number {
    const stall = this.#stall;
    const time = stall?.onCanvas ? stall.currentTime : this.#player?.currentTime;

    return (time ?? 0) / 1000;
  }
  // Seeking is not supported yet. A settled seek is still announced, so callers awaiting `seeked` resume.
  set currentTime(_value: number) {
    this.dispatchEvent(new Event('seeking'));
    queueMicrotask(() => this.dispatchEvent(new Event('seeked')));
  }

  get duration(): number {
    if (this.streamType === MediaStreamTypes.LIVE) return Number.POSITIVE_INFINITY;

    return (this.#catalogTrack?.trackDuration ?? Number.NaN) / 1000;
  }

  #reload(): void {
    const generation = ++this.#generation;

    this.#abortPlay();
    this.#loading = this.#rebuild(generation).catch((cause) => {
      // A load the adapter has already failed and released may still reject.
      if (generation !== this.#generation || (this.#error && !this.#player)) return;

      if (__DEV__) console.warn('[openmoq-video] Failed to load the source.', cause);

      const message = cause instanceof Error ? cause.message : String(cause);

      this.#failLoad(new MediaError(message, MediaError.MEDIA_ERR_NETWORK, true));
    });
  }

  async #rebuild(generation: number): Promise<void> {
    // A failed load has already released its Player, but its error is cleared only on `emptied`.
    const replaced = !!this.#player || !!this.#error;

    this.#release();
    this.#error = null;

    if (replaced) this.dispatchEvent(new Event('emptied'));

    // Players borrow the same `<video>`, and a destroyed one still clears its `src` on the way out.
    await this.#teardown;

    const source = this.#source;
    const video = this.#video;
    if (generation !== this.#generation || !source?.url || !source.namespace || !video) return;

    const canvas = video.parentNode?.querySelector('canvas') ?? null;
    // Playa may build a LOC renderer even after `destroy()`, so it always gets a canvas. LOC video without a real one
    // fails at `ready`.
    const player = new Player(null, {
      ...source,
      video,
      canvas: canvas ?? document.createElement('canvas'),
      volume: this.#volume,
      muted: this.#muted,
    });

    this.#canvas = canvas;
    this.#player = player;
    this.#unsubscribes = [
      player.on('ready', () => this.#onReady(player, video, canvas)),
      player.on('qualitychange', ({ level }) => this.#onQualityChange(player, canvas, level)),
      player.on('play', () => this.#onPlay()),
      player.on('pause', () => this.#onPause()),
      player.on('playing', () => this.#onPlaying()),
      player.on('timeupdate', () => this.#onTimeUpdate(player)),
      player.on('stall', () => this.#onStall(player)),
      player.on('unstall', () => this.#endStall()),
      player.on('volumechange', ({ volume }) => this.#onVolumeChange(volume)),
      player.on('statechange', ({ state }) => this.#onStateChange(state)),
      player.on('ended', () => this.dispatchEvent(new Event('ended'))),
      player.on('error', ({ severity, code, message }) => this.#onError(severity, code, message)),
    ];
    this.#playerState = player.state;
    this.dispatchEvent(new Event('loadstart'));

    await player.load();
  }

  #abortPlay(message = 'The play() request was interrupted by a new load request.'): void {
    this.#playAbort.abort(new DOMException(message, 'AbortError'));
    this.#playAbort = new AbortController();
  }

  #release(): void {
    const player = this.#player;
    const streamTypeKnown = this.streamType !== MediaStreamTypes.UNKNOWN;
    const targetLiveWindow = this.targetLiveWindow;

    for (const unsubscribe of this.#unsubscribes) unsubscribe();

    this.#unsubscribes = [];
    this.#player = null;
    this.#playerState = null;
    this.#readyState = MediaReadyState.HAVE_NOTHING;
    this.#catalogTrack = undefined;
    this.#liveEdgeAnchor = null;
    this.#stall = null;
    this.#stopPausedProgress();

    if (player) this.#teardown = player.destroy().catch(noop);

    // Back to the host template's state: Playa leaves the last LOC frame on the canvas.
    if (this.#video) this.#video.hidden = false;

    if (this.#canvas) {
      this.#canvas.hidden = true;
      this.#canvas.width = 0;
      this.#canvas.height = 0;
    }

    if (!streamTypeKnown) return;

    this.dispatchEvent(new Event('streamtypechange'));
    this.#dispatchTargetLiveWindowChange(targetLiveWindow);
  }

  #dispatchTargetLiveWindowChange(previous: number): void {
    if (Object.is(previous, this.targetLiveWindow)) return;

    this.dispatchEvent(new Event('targetlivewindowchange'));
  }

  #fail(error: MediaError): void {
    if (this.#error) return;

    this.#error = error;
    this.dispatchEvent(new Event('error'));
  }

  #failLoad(error: MediaError): void {
    this.#release();
    this.#fail(error);
  }

  // Playa draws LOC video only on a canvas. Audio-only LOC has no video level and needs none.
  #failIfCanvasMissing(player: Player, canvas: HTMLCanvasElement | null): boolean {
    if (canvas || player.activeMediaType !== 'canvas' || player.levels.length === 0) return false;

    const reason = 'LOC video needs a <canvas> beside the <video>; none was found under its parent.';

    if (__DEV__) console.warn(`[openmoq-video] ${reason}`);

    const error = new MediaError(reason, MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED, true);

    error.data = { reason: 'canvas-required', activeMediaType: player.activeMediaType };
    this.#failLoad(error);
    return true;
  }

  #onReady(player: Player, video: HTMLVideoElement, canvas: HTMLCanvasElement | null): void {
    if (this.#failIfCanvasMissing(player, canvas)) return;

    const onCanvas = player.activeMediaType === 'canvas';
    const level = player.levels[player.currentLevel] ?? player.levels[0];

    if (canvas) {
      video.hidden = onCanvas;
      canvas.hidden = !onCanvas;

      if (level) sizeCanvas(canvas, level);
    }

    if (this.#readyState >= MediaReadyState.HAVE_METADATA) return;

    const targetLiveWindow = this.targetLiveWindow;
    // Playa has no `isLive`, so liveness is read once from the catalog at `ready`; catalog updates are not reported.
    const catalogTracks = player.videoGroups.flatMap((group) => group.tracks);

    this.#catalogTrack = catalogTracks.find((track) => track.name === level?.trackName) ?? catalogTracks[0];
    this.#readyState = MediaReadyState.HAVE_METADATA;
    this.dispatchEvent(new Event('loadedmetadata'));
    this.dispatchEvent(new Event('durationchange'));
    this.dispatchEvent(new Event('streamtypechange'));
    this.#dispatchTargetLiveWindowChange(targetLiveWindow);
  }

  #onQualityChange(player: Player, canvas: HTMLCanvasElement | null, level: Level): void {
    if (this.#failIfCanvasMissing(player, canvas)) return;

    if (canvas) sizeCanvas(canvas, level);
  }

  // Playa reaches `ended` without the `timeupdate` and `pause` (when playing) a media element fires before `ended`.
  #onStateChange(state: PlayerState): void {
    const previous = this.#playerState;

    this.#playerState = state;

    if (state !== 'paused') this.#stopPausedProgress();

    if (state !== 'ended') return;

    this.#stall = null;
    this.dispatchEvent(new Event('timeupdate'));

    if (previous === 'playing') this.dispatchEvent(new Event('pause'));
  }

  // Only a fatal error stops playback; Playa keeps going after a recoverable one.
  #onError(severity: 'fatal' | 'recoverable', code: number, message: string): void {
    if (severity !== 'fatal') return;

    const error = new MediaError(message, MediaError.MEDIA_ERR_CUSTOM, true);

    error.data = { playaErrorCode: code };
    this.#fail(error);
  }

  // Playa keeps reporting `muted: true` until `unmute()` settles, so only the level is taken from here.
  #onVolumeChange(volume: number): void {
    this.#volume = volume;
    this.dispatchEvent(new Event('volumechange'));
  }

  // Only the adapter mutes and unmutes Playa, so its mute is read back once an unmute settles.
  #syncMuted(player: Player): void {
    if (player !== this.#player || player.muted === this.#muted) return;

    this.#muted = player.muted;
    this.dispatchEvent(new Event('volumechange'));
  }

  #onPlay(): void {
    const stall = this.#stall;

    // Playa's CMAF time can be ahead of the stall by the time it resumes, with no new data, so only a later advance ends it.
    if (stall && !stall.onCanvas && this.#player) stall.currentTime = this.#player.currentTime;

    this.dispatchEvent(new Event('play'));

    if (this.#readyState >= MediaReadyState.HAVE_FUTURE_DATA) this.#dispatchPlaying();
    else this.dispatchEvent(new Event('waiting'));
  }

  // Playa emits no `timeupdate` with `pause`, which a media element fires just before it.
  #onPause(): void {
    this.dispatchEvent(new Event('timeupdate'));
    this.dispatchEvent(new Event('pause'));

    if (this.streamType === MediaStreamTypes.LIVE) this.#startPausedProgress();
  }

  // The store re-reads `liveEdgeStart` only on events, and nothing fires while paused, so the edge would look frozen.
  #startPausedProgress(): void {
    this.#stopPausedProgress();
    this.#pausedProgressInterval = setInterval(() => this.dispatchEvent(new Event('progress')), 1_000);
  }

  #stopPausedProgress(): void {
    if (this.#pausedProgressInterval === null) return;

    clearInterval(this.#pausedProgressInterval);
    this.#pausedProgressInterval = null;
  }

  // Playa reports its first rendered frame, which the MSE path presents before `play()`. Starting after it is announced
  // by `#onPlay`.
  #onPlaying(): void {
    if (this.#stall) {
      this.#endStall();
      return;
    }

    if (this.#readyState === MediaReadyState.HAVE_ENOUGH_DATA) return;

    this.#readyState = MediaReadyState.HAVE_ENOUGH_DATA;

    for (const type of ['loadeddata', 'canplay', 'canplaythrough']) {
      this.dispatchEvent(new Event(type));
    }

    if (!this.paused) this.#dispatchPlaying();
  }

  // Before the first frame the store already shows waiting from `play`, and while paused there is nothing to show.
  #onStall(player: Player): void {
    if (this.#readyState < MediaReadyState.HAVE_FUTURE_DATA || this.paused) return;

    const onCanvas = player.activeMediaType === 'canvas';

    this.#stall = { currentTime: player.currentTime, onCanvas, renderedAtUs: player.videoPresentation?.renderedAtUs };
    this.#readyState = MediaReadyState.HAVE_CURRENT_DATA;
    this.dispatchEvent(new Event('timeupdate'));
    this.dispatchEvent(new Event('waiting'));
  }

  // Time-based, since Playa sends no `unstall` for a stall it cancels or skips (jump to live, gap-jump).
  #onTimeUpdate(player: Player): void {
    const stall = this.#stall;

    if (stall && hasResumed(player, stall)) this.#endStall();

    this.dispatchEvent(new Event('timeupdate'));
  }

  #endStall(): void {
    if (!this.#stall) return;

    this.#stall = null;
    this.#readyState = MediaReadyState.HAVE_ENOUGH_DATA;
    this.dispatchEvent(new Event('canplay'));

    if (!this.paused) this.#dispatchPlaying();

    this.dispatchEvent(new Event('canplaythrough'));
  }

  #dispatchPlaying(): void {
    // Playa resumes LOC at live, but its LOC play time counts only time played, so the edge is re-anchored.
    if (!this.#liveEdgeAnchor || this.#player?.activeMediaType === 'canvas') {
      this.#liveEdgeAnchor = { currentTime: this.currentTime, wallTime: performance.now() };
    }

    this.dispatchEvent(new Event('playing'));
  }
}

/** @internal */
export class OpenMoqAdapter extends OpenMoqMediaTracksMixin(MediaTracksMixin(OpenMoqAdapterCore)) {}

// Every field counts, including any `PlayerOptions` field passed beside the typed ones, since the Player gets them all.
// A `certHash` is compared by its bytes: a page usually decodes a new buffer from the same hex on every render.
function isSameSource(a: OpenMoqSource | null, b: OpenMoqSource | null): boolean {
  if (a === b) return true;

  if (!a || !b) return false;

  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);

  for (const key of keys) {
    // SAFETY: an own key of either source, read as one of its fields.
    const field = key as keyof OpenMoqSource;
    const same = field === 'certHash' ? isSameBytes(a.certHash, b.certHash) : Object.is(a[field], b[field]);
    if (!same) return false;
  }

  return true;
}

function isSameBytes(a?: ArrayBuffer, b?: ArrayBuffer): boolean {
  if (!a || !b) return a === b;

  if (a.byteLength !== b.byteLength) return false;

  const bytesA = new Uint8Array(a);
  const bytesB = new Uint8Array(b);

  return bytesA.every((byte, index) => byte === bytesB[index]);
}

function hasResumed(player: Player, stall: Stall): boolean {
  if (!stall.onCanvas) return player.currentTime > stall.currentTime;

  const renderedAtUs = player.videoPresentation?.renderedAtUs;

  return !isUndefined(renderedAtUs) && renderedAtUs !== stall.renderedAtUs;
}

// Playa draws each frame scaled to the canvas bitmap and never resizes it. Assigning a dimension clears the bitmap,
// even when the value is unchanged.
function sizeCanvas(canvas: HTMLCanvasElement, { width, height }: Level): void {
  if (canvas.width === width && canvas.height === height) return;

  canvas.width = width;
  canvas.height = height;
}
