import { type DrmSystemConfig, KeySystems, type MediaError } from '@videojs/media';
import { createFairPlayWebKit, restorePlayback, supportsWebKitFairPlay } from '@videojs/native-hls-video';
import type { WebKitVideoElement } from '@videojs/utils/dom';
import type { Constructor, MixinReturn } from '@videojs/utils/types';
import Hls from 'hls.js';

import type { HlsEngineHost } from './types';

/**
 * Licenses FairPlay content for an AirPlay receiver. Safari plays the HLS `<source>` on the receiver and hls.js
 * detaches itself, so nothing else is left to answer the receiver's key requests.
 *
 * EME cannot generate those requests during AirPlay, so this uses the legacy WebKit API.
 */
export function HlsJsAirPlayFairPlayMixin<Base extends Constructor<HlsEngineHost>>(BaseClass: Base) {
  class HlsJsAirPlayFairPlay extends (BaseClass as Constructor<HlsEngineHost>) {
    #attachment: AbortController | null = null;
    #session: AbortController | null = null;
    #position = 0;
    #wasWireless = false;
    #error: MediaError | null = null;

    constructor(...args: any[]) {
      super(...args);

      this.engine?.on(Hls.Events.MEDIA_ATTACHING, () => this.#destroy());
      this.engine?.on(Hls.Events.MEDIA_ATTACHED, (_event, { media }) => this.#init(media as WebKitVideoElement));
      this.engine?.on(Hls.Events.MEDIA_DETACHED, () => {
        const wasAttached = !!this.#attachment;

        this.#destroy();

        // Deferred so a recovery has re-attached, and `detach()` has cleared the target.
        if (wasAttached) queueMicrotask(() => this.#onDetached());
      });
      this.engine?.on(Hls.Events.DESTROYING, () => this.#destroy());
    }

    get error(): MediaError | null {
      return this.#error ?? (super.error as MediaError | null);
    }

    #init(media: WebKitVideoElement): void {
      this.#destroy();
      this.#position = 0;
      this.#wasWireless = !!media.webkitCurrentPlaybackTargetIsWireless;
      this.#attachment = new AbortController();
      const { signal } = this.#attachment;

      media.addEventListener(
        'timeupdate',
        () => {
          // The element restarts at 0 once Safari moves it to the HLS source.
          if (media.currentSrc.startsWith('blob:')) this.#position = media.currentTime;
        },
        { signal }
      );

      media.addEventListener(
        'webkitcurrentplaybacktargetiswirelesschanged',
        () => {
          // Safari briefly reports `false` while it moves to the receiver.
          this.#wasWireless ||= !!media.webkitCurrentPlaybackTargetIsWireless;
        },
        { signal }
      );
    }

    #destroy(): void {
      this.#attachment?.abort();
      this.#attachment = null;
      this.#session?.abort();
      this.#session = null;
      this.#error = null;
    }

    #onDetached(): void {
      const media = this.target as HTMLVideoElement | null;
      const url = this.engine?.url;
      const config = this.engine?.config.drmSystems?.[KeySystems.FAIRPLAY];

      if (this.#attachment || !this.#wasWireless || !media || !url) return;

      if (!config?.licenseUrl || !supportsWebKitFairPlay(media)) return;

      void this.#serveReceiver(media, url, config);
    }

    async #serveReceiver(media: HTMLVideoElement, url: string, config: DrmSystemConfig): Promise<void> {
      const position = this.#position;
      const playing = !media.paused;

      this.#session = new AbortController();
      const { signal } = this.#session;

      const reportError = (error: MediaError) => {
        if (signal.aborted) return;

        this.#error = error;
        this.dispatchEvent(new ErrorEvent('error', { error, message: error.message }));
      };

      const keySystem = createFairPlayWebKit({
        media,
        config,
        signal,
        reportError,
      });

      signal.addEventListener('abort', () => void keySystem.close(), { once: true });

      // hls.js leaves its keys on the element, and the legacy API cannot claim it until they are gone.
      if (media.mediaKeys) await media.setMediaKeys(null).catch(() => {});

      if (signal.aborted) return;

      media.addEventListener(
        'webkitneedkey',
        (event) => void keySystem.request(event as MediaEncryptedEvent).catch(reportError),
        { signal }
      );

      restorePlayback(media, { position, playing, signal });

      // WebKit only repeats the key request for a new load.
      media.src = url;
    }
  }

  return HlsJsAirPlayFairPlay as unknown as MixinReturn<Base, { readonly error: MediaError | null }>;
}
