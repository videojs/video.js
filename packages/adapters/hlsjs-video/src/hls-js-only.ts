import type {
  EngineAdapter,
  MediaError,
  MediaLiveCapability,
  MediaResolution,
  MediaSourceCapability,
  MediaStreamTypeCapability,
} from '@videojs/media';
import { HTMLVideoAdapter } from '@videojs/media/dom';
import { MediaTracksMixin, type WithMediaTracks } from '@videojs/media/media-tracks';
import type { MixinReturn } from '@videojs/utils/types';
import Hls, { type HlsConfig } from 'hls.js';

import { HlsJsAirPlayMixin } from './airplay-bridge';
import { countBytesLoaded } from './bytes-loaded';
import { createCapLevelController, DEFAULT_MIN_AUTO_RESOLUTION, type RenditionCapPolicy } from './cap-level';
import { HlsJsChaptersMixin } from './chapters';
import { setupDrm } from './drm';
import { HlsJsErrorsMixin } from './errors';
import { HlsJsLiveMixin } from './live';
import { HlsJsMediaTracksMixin } from './media-tracks';
import { HlsJsMetadataTracksMixin } from './metadata-tracks';
import { HlsJsPreloadMixin } from './preload';
import { withRequestCredentials } from './request-credentials';
import { HlsJsStreamTypeMixin } from './stream-type';
import { HlsJsTextTracksMixin, withPreservedTextTracks } from './text-tracks';

const defaultHlsConfig: Partial<HlsConfig> = {
  // hls.js gives up on a playlist after two retries, which a live stream exhausts within seconds of a network drop.
  // About two minutes of reloads lets playback recover from a brief outage while a 4xx still fails at once.
  // hls.js replaces the whole policy rather than merging it, so the request timeouts keep their hls.js values.
  playlistLoadPolicy: {
    default: {
      ...Hls.DefaultConfig.playlistLoadPolicy.default,
      timeoutRetry: { maxNumRetry: 6, retryDelayMs: 0, maxRetryDelayMs: 0 },
      errorRetry: { maxNumRetry: 30, retryDelayMs: 1000, maxRetryDelayMs: 4000 },
    },
  },
  backBufferLength: 30,
  renderTextTracksNatively: false,
  liveDurationInfinity: true,
  // Runs hls.js's capping loop, which every rendition cap is evaluated on, not
  // only the one named after it. `capRenditionToPlayerSize` is the live switch.
  capLevelToPlayerSize: true,
  capLevelOnFPSDrop: true,
  autoStartLoad: false,
};

/** Deprecated options that hls.js maps onto `playlistLoadPolicy` only while no policy is set. */
const deprecatedPlaylistOptions = [
  'levelLoadingTimeOut',
  'levelLoadingMaxRetry',
  'levelLoadingRetryDelay',
  'levelLoadingMaxRetryTimeout',
] as const;

function withDefaultConfig(config: Partial<HlsConfig>): Partial<HlsConfig> {
  const merged = { ...defaultHlsConfig, ...config };

  if (!config.playlistLoadPolicy && deprecatedPlaylistOptions.some((option) => config[option] !== undefined)) {
    delete merged.playlistLoadPolicy;
  }

  return merged;
}

export interface HlsJsOnlyMediaParams {
  /** Options forwarded to the hls.js constructor, merged over {@link defaultHlsConfig}. */
  config: Partial<HlsConfig>;
}

class HlsJsOnlyAdapterCore extends HTMLVideoAdapter implements EngineAdapter<Hls, HTMLVideoElement> {
  /** Engine this media plays through, reported to analytics such as Mux Data. */
  static readonly engineName: string = 'hlsjs';

  #engine: Hls | null = null;
  #bytesLoaded: { readonly bytes: number };
  #capPolicy: RenditionCapPolicy = {
    maxAutoResolution: undefined,
    capToPlayerSize: true,
    minAutoResolution: DEFAULT_MIN_AUTO_RESOLUTION,
  };

  constructor(params: HlsJsOnlyMediaParams) {
    super();
    const config = withDefaultConfig(params.config);

    this.#engine = new Hls({
      ...config,
      // Layered over whatever controller the config already names, so a
      // `capLevelController` passed through `source.engine` keeps working.
      capLevelController: createCapLevelController(this.#capPolicy, config.capLevelController),
      // Likewise layered over the config's own loader hooks: the element's
      // `crossorigin="use-credentials"` sends cookies with every request.
      ...withRequestCredentials(config, () => this.target?.crossOrigin),
    });

    setupDrm(this.#engine);
    this.#bytesLoaded = countBytesLoaded(this.#engine);
  }

  get engine() {
    return this.#engine;
  }

  /**
   * Hls.js's estimate of download bandwidth, in bits per second, or `undefined` before it has measured one.
   *
   * @internal
   */
  get bandwidthEstimate(): number | undefined {
    const estimate = this.#engine?.bandwidthEstimate;

    return estimate && Number.isFinite(estimate) ? estimate : undefined;
  }

  /**
   * Bytes of media hls.js downloaded for the current source.
   *
   * @internal
   */
  get bytesLoaded(): number | undefined {
    return this.#engine ? this.#bytesLoaded.bytes : undefined;
  }

  /**
   * Seconds behind the live edge, while a live stream plays.
   *
   * @internal
   */
  get liveLatency(): number | undefined {
    const engine = this.#engine;

    return engine?.latestLevelDetails?.live ? engine.latency : undefined;
  }

  /**
   * Seconds behind the live edge hls.js aims for, while a live stream plays.
   *
   * @internal
   */
  get targetLiveLatency(): number | undefined {
    const engine = this.#engine;

    return engine?.latestLevelDetails?.live ? (engine.targetLatency ?? undefined) : undefined;
  }

  /** Ceiling on automatic rendition selection. See `HlsSource.maxAutoResolution`. */
  get maxAutoResolution(): MediaResolution | undefined {
    return this.#capPolicy.maxAutoResolution;
  }

  set maxAutoResolution(value: MediaResolution | undefined) {
    if (this.#capPolicy.maxAutoResolution === value) return;

    this.#capPolicy.maxAutoResolution = value;
    this.#capPolicy.controller?.apply();
  }

  /** Whether the rendered size caps selection. See `HlsSource.capRenditionToPlayerSize`. */
  get capRenditionToPlayerSize(): boolean {
    return this.#capPolicy.capToPlayerSize;
  }

  set capRenditionToPlayerSize(value: boolean | undefined) {
    // Defaults resolve here rather than in the caller, so the getters report the
    // cap that is actually in force instead of what a source happened to name.
    const next = value ?? true;
    if (this.#capPolicy.capToPlayerSize === next) return;

    this.#capPolicy.capToPlayerSize = next;
    this.#capPolicy.controller?.apply();
  }

  /** Floor on the player-size cap. See `HlsSource.minAutoResolution`. */
  get minAutoResolution(): MediaResolution {
    return this.#capPolicy.minAutoResolution ?? DEFAULT_MIN_AUTO_RESOLUTION;
  }

  set minAutoResolution(value: MediaResolution | undefined) {
    const next = value ?? DEFAULT_MIN_AUTO_RESOLUTION;
    if (this.#capPolicy.minAutoResolution === next) return;

    this.#capPolicy.minAutoResolution = next;
    this.#capPolicy.controller?.apply();
  }

  get src() {
    return this.#engine?.url ?? '';
  }

  set src(src: string) {
    // Attaching, detaching, and loading a source each reset every text track on
    // the element, sideloaded ones included. See `withPreservedTextTracks`.
    withPreservedTextTracks(this.target as HTMLVideoElement | null, () => this.#engine?.loadSource(src));
  }

  attach(target: HTMLVideoElement) {
    super.attach(target);
    withPreservedTextTracks(target, () => this.#engine?.attachMedia(target));
  }

  detach() {
    withPreservedTextTracks(this.target as HTMLVideoElement | null, () => this.#engine?.detachMedia());
    super.detach();
  }

  destroy() {
    this.detach();
    this.#engine?.destroy();
    this.#engine = null;
  }
}

interface HlsJsMediaCapabilities
  extends MediaStreamTypeCapability, MediaLiveCapability, Pick<MediaSourceCapability, 'preload'> {
  readonly error: MediaError | null;
}

const HlsJsOnlyAdapterComposed = HlsJsAirPlayMixin(
  HlsJsPreloadMixin(
    HlsJsLiveMixin(
      HlsJsStreamTypeMixin(
        HlsJsMediaTracksMixin(
          HlsJsChaptersMixin(
            HlsJsMetadataTracksMixin(HlsJsTextTracksMixin(HlsJsErrorsMixin(MediaTracksMixin(HlsJsOnlyAdapterCore))))
          )
        )
      )
    )
  )
) as unknown as MixinReturn<WithMediaTracks<typeof HlsJsOnlyAdapterCore>, HlsJsMediaCapabilities>;

export class HlsJsOnlyAdapter extends HlsJsOnlyAdapterComposed {}
