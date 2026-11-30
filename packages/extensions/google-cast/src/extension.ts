import type { ExtensionPlayer, MediaOverride, PlayerTarget } from '@videojs/core/dom';
import type { MediaStreamType } from '@videojs/media';
import { getMediaElement, type HTMLMediaTargetLike } from '@videojs/media/dom';
import { isNil, isPlainObject, isUndefined } from '@videojs/utils/predicate';

import { GoogleCastProvider } from './provider';
import { requiresCastFramework } from './utils';

export interface GoogleCastExtensionProps {
  /** Source URL loaded on the Cast receiver. Falls back to the source the media is playing. */
  src?: string | undefined;
  /** MIME type of the Cast source. When unset, the receiver infers it from the URL. */
  contentType?: string | undefined;
  /** Stream type used on the Cast receiver. */
  streamType?: MediaStreamType | undefined;
  /**
   * Cast receiver application ID. Defaults to Google's default media receiver, which can't license DRM, so the cast
   * button stays disabled for DRM-protected sources until this is set.
   */
  receiver?: string | undefined;
  /**
   * Custom data sent to the Cast receiver with the load request. When unset, the media and the player's other
   * extensions supply it, such as a Mux source's `customData.mux`. Set it to replace that payload, or to `null` to send
   * none.
   */
  customData?: Record<string, unknown> | null | undefined;
}

/**
 * Player extension that adds Google Cast to whatever media the player attaches: a plain `<video>`, a media component,
 * or a media adapter. While a cast session is connected, playback members the player reads route to the receiver;
 * otherwise only `remote` is taken over so the cast button can prompt.
 *
 * Its `PlayerExtension` members are internal: the player drives them, and the element and hook that register it check
 * that it conforms.
 */
export class GoogleCastExtension implements GoogleCastExtensionProps {
  static readonly defaultProps: GoogleCastExtensionProps = {
    src: undefined,
    contentType: undefined,
    streamType: undefined,
    receiver: undefined,
    customData: undefined,
  };

  #src: string | undefined;
  #contentType: string | undefined;
  #streamType: MediaStreamType | undefined;
  #receiver: string | undefined;
  #customData: Record<string, unknown> | null | undefined;
  #player: ExtensionPlayer | null = null;
  #media: HTMLMediaTargetLike | null = null;
  #provider: GoogleCastProvider | null = null;
  #override: MediaOverride | null = null;
  #connected = false;

  constructor(props: GoogleCastExtensionProps = {}) {
    Object.assign(this, props);
  }

  /** @internal Player lifecycle; the player calls it. */
  connect(player: ExtensionPlayer) {
    this.#player = player;
  }

  /** @internal Player lifecycle; the player calls it. */
  disconnect() {
    this.#player = null;
  }

  /** @internal Player lifecycle; the player calls it. */
  attach({ media }: PlayerTarget) {
    // Every media the player resolves (native element, media component, adapter) exposes this surface.
    const target = media as HTMLMediaTargetLike;
    if (this.#media === target) return;

    this.detach();
    this.#media = target;

    if (requiresCastFramework() && !this.#provider) {
      this.#provider = new GoogleCastProvider(this, () => this.#canCast());
      this.#provider.remote.addEventListener('connect', this.#onStateChange);
      this.#provider.remote.addEventListener('disconnect', this.#onStateChange);
      this.#override = this.#createRemoteOverride();
    }

    this.#bindProvider();
    this.#provider?.updateAvailability();
    target.addEventListener('loadstart', this.#onLoadStart);
    target.addEventListener('sourcechange', this.#onSourceChange);
    target.addEventListener('emptied', this.#onEmptied);

    // A media swapped in mid-session may have started loading before the player attached it, so its `loadstart` has
    // already fired; follow its source now rather than waiting for one that may never come.
    this.#followSource();
  }

  /** @internal Player lifecycle; the player calls it. */
  detach() {
    this.#media?.removeEventListener('loadstart', this.#onLoadStart);
    this.#media?.removeEventListener('sourcechange', this.#onSourceChange);
    this.#media?.removeEventListener('emptied', this.#onEmptied);
    this.#media = null;
    this.#provider?.detach();
  }

  destroy() {
    this.detach();
    this.#provider?.destroy();
    this.#provider = null;
    this.#override = null;
    this.#connected = false;
  }

  /** @internal Read by the player to route media members to the receiver. */
  get mediaOverride() {
    return this.#override;
  }

  /**
   * Point the provider at the native element behind the media: its `<track>` children carry the real modes, and events
   * dispatched there already forward through any custom element or adapter to the player's listeners. A custom element
   * or adapter can swap that element (an engine change, for example), so this runs again on every `loadstart`.
   */
  #bindProvider() {
    const provider = this.#provider;
    const media = this.#media;
    if (!provider || !media) return;

    const element = (getMediaElement(media) as HTMLMediaTargetLike | null) ?? media;
    if (provider.target === element) return;

    if (provider.target) provider.detach();

    provider.attach(element);
  }

  /** Google's default receiver can't license DRM, so a protected source needs a custom `receiver`. */
  #canCast() {
    return !!this.#receiver || !isDrmProtected(this.#media);
  }

  #onSourceChange = () => this.#provider?.updateAvailability();

  #onStateChange = () => {
    if (!this.#provider) return;

    this.#connected = this.#provider.remote.state === 'connected';
    this.#override = this.#connected ? (this.#provider as MediaOverride) : this.#createRemoteOverride();
  };

  /** The media started loading a new source locally. */
  #onLoadStart = () => {
    this.#bindProvider();
    this.#followSource();
  };

  /** The media dropped its source. While casting, take it off the receiver too unless a castable source remains. */
  #onEmptied = () => {
    const provider = this.#provider;
    if (!provider || !this.#connected || !provider.loadedSrc || this.src) return;

    void provider.load();
  };

  /**
   * While casting, load the media's current source on the receiver unless it is already there. The provider claims the
   * source before it starts loading, so the several `loadstart`s one local load can produce reach the receiver once.
   */
  #followSource() {
    // Read the tracked state, not `provider.remote`: that getter loads the Cast SDK, which attaching must not do.
    const provider = this.#provider;
    if (!provider || !this.#connected) return;

    const { src } = this;
    if (!src || provider.loadedSrc === src) return;

    void provider.load();
  }

  #createRemoteOverride(): MediaOverride {
    const provider = this.#provider!;

    return {
      get remote() {
        return provider.remote;
      },
    };
  }

  /**
   * Source URL loaded on the Cast receiver. Falls back to the source the media is playing: its `src`, else the
   * `<source>` child the browser selected (`currentSrc`), else the first `<source>` child before selection has run. An
   * adapter reports the URL it plays on `src`; a `blob:` `currentSrc` is a MediaSource handle a receiver can't load.
   *
   * An embed (YouTube, Vimeo) has no fallback: its `src` is a provider page, not a stream a receiver can play, so it is
   * cast only when this is set explicitly. Without a source, nothing is loaded on the receiver.
   */
  get src() {
    if (!isUndefined(this.#src)) return this.#src;

    const media = this.#media;
    if (!media || !getMediaElement(media)) return '';

    if (media.src) return media.src;

    if (media.currentSrc && !media.currentSrc.startsWith('blob:')) return media.currentSrc;

    return media.querySelector<HTMLSourceElement>('source')?.src ?? '';
  }

  set src(value: string | undefined) {
    if (this.#src === value) return;

    this.#src = value;
    this.#load();
  }

  /** MIME type of the Cast source. When unset, the receiver infers it from the URL. */
  get contentType() {
    return this.#contentType;
  }

  set contentType(value: string | undefined) {
    if (this.#contentType === value) return;

    this.#contentType = value;
    this.#load();
  }

  /** Stream type used on the Cast receiver. Falls back to the media's `streamType` if it exposes one. */
  get streamType() {
    return this.#streamType ?? this.#media?.streamType;
  }

  set streamType(value: MediaStreamType | undefined) {
    if (this.#streamType === value) return;

    this.#streamType = value;
    this.#load();
  }

  /**
   * Cast receiver application ID. Read on session start; falls back to Google's default media receiver, which can't
   * license DRM, so the cast button stays disabled for DRM-protected sources until this is set.
   */
  get receiver() {
    return this.#receiver;
  }

  set receiver(value: string | undefined) {
    if (this.#receiver === value) return;

    this.#receiver = value;
    this.#provider?.updateAvailability();
    this.#load();
  }

  /**
   * Custom data sent to the Cast receiver with the load request. When unset, the media and the player's other
   * extensions supply it, such as a Mux source's `customData.mux`. Set it to replace that payload, or to `null` to send
   * none.
   */
  get customData() {
    return this.#customData;
  }

  set customData(value: Record<string, unknown> | null | undefined) {
    if (this.#customData === value) return;

    this.#customData = value;
    this.#load();
  }

  /**
   * The custom data the load request carries: `customData` when set, else what the media and the player's other
   * extensions offer through their `castCustomData`, merged one level deep so several of them can fill in the same
   * receiver key (`mux`, for example). The media is asked first, so an extension's values win.
   *
   * @internal Read by the provider when it builds a load request.
   */
  get requestCustomData(): Record<string, unknown> | null {
    if (!isUndefined(this.#customData)) return this.#customData;

    const contributors: unknown[] = [this.#media, ...(this.#player?.extensions ?? [])];

    return mergeCastCustomData(contributors.filter((contributor) => contributor !== this));
  }

  #load() {
    if (this.#provider?.remote.state === 'connected') {
      void this.#provider.load();
    }
  }
}

/** Something that offers Cast `customData`: a Mux media, or the Mux Data extension. */
interface CastCustomDataSource {
  readonly castCustomData?: unknown;
}

/** Merge each contributor's `castCustomData`, one level deep. `null` when none offers any. */
function mergeCastCustomData(contributors: unknown[]): Record<string, unknown> | null {
  let merged: Record<string, unknown> | null = null;

  for (const contributor of contributors) {
    // SAFETY: optional chaining reads `castCustomData` off anything; a contributor without one gives `undefined`.
    const data = (contributor as CastCustomDataSource | null)?.castCustomData;
    if (!isPlainObject(data)) continue;

    merged ??= {};

    for (const [key, value] of Object.entries(data)) {
      const current = merged[key];

      merged[key] = isPlainObject(current) && isPlainObject(value) ? { ...current, ...value } : value;
    }
  }

  return merged;
}

/** The parts of a media's `source` that carry DRM config, across the adapters that expose one. */
interface DrmSourceLike {
  drm?: unknown;
  engine?: {
    hlsJs?: { drmSystems?: unknown; emeEnabled?: boolean } | undefined;
    nativeHls?: { drmSystems?: unknown } | undefined;
  };
}

/**
 * Whether `media` plays a DRM-protected source: a Mux `drm.token`, license servers in `source.drm`, or an engine's own
 * DRM config. Reads the same fields the hls.js adapter treats as protected.
 */
function isDrmProtected(media: HTMLMediaTargetLike | null): boolean {
  // SAFETY: optional chaining reads the media's `source`; media without one gives `undefined`.
  const source = (media as { source?: DrmSourceLike | null } | null)?.source;
  if (!source) return false;

  const { drm, engine } = source;

  return (
    hasDrmConfig(drm) ||
    hasDrmConfig(engine?.hlsJs?.drmSystems) ||
    !!engine?.hlsJs?.emeEnabled ||
    hasDrmConfig(engine?.nativeHls?.drmSystems)
  );
}

/** Whether `value` is a DRM config with at least one set entry, such as a key system or a Mux `token`. */
function hasDrmConfig(value: unknown): boolean {
  return isPlainObject(value) && Object.values(value).some((entry) => !isNil(entry));
}
