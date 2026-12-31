import { isWebKitAirPlayCapable, listen, type WebKitVideoElement } from '@videojs/utils/dom';
import type { Constructor } from '@videojs/utils/types';
import Hls from 'hls.js';

import type { HlsEngineHost } from './types';

/**
 * Adds an AirPlay-capable fallback `<source>` to the attached video element so Safari can hand the original HLS
 * manifest off to AirPlay receivers while local playback continues through hls.js (MSE). When wireless-target changes,
 * suspends hls.js loading so we don't double-fetch alongside the AirPlay receiver.
 *
 * Implements the WebKit-recommended pattern:
 * https://webkit.org/blog/15036/how-to-use-media-source-extensions-with-airplay/
 *
 * No-op on non-WebKit platforms (Chromium, Firefox).
 */
export function HlsJsAirPlayMixin<Base extends Constructor<HlsEngineHost>>(BaseClass: Base) {
  class HlsJsAirPlay extends (BaseClass as Constructor<HlsEngineHost>) {
    #mseSourceEl: HTMLSourceElement | null = null;
    #airPlaySourceEl: HTMLSourceElement | null = null;
    #disconnect: AbortController | null = null;
    /**
     * The author's `disableRemotePlayback`, not the element's current value. Tracked because engines (hls.js or SPF)
     * may alter the value internally (forced on for ManagedMediaSource), so the element on its own cannot tell an
     * opt-out apart from an MMS requirement.
     */
    #authorDisableRemotePlayback = false;

    constructor(...args: any[]) {
      super(...args);

      this.engine?.on(Hls.Events.MEDIA_ATTACHING, (_event, { media }) => this.#addMseSource(media));
      this.engine?.on(Hls.Events.MEDIA_ATTACHED, () => this.#init());
      this.engine?.on(Hls.Events.MEDIA_DETACHED, () => {
        this.#destroy();
        this.#removeMseSource();
      });
      this.engine?.on(Hls.Events.DESTROYING, () => this.#destroy());
      this.engine?.on(Hls.Events.MANIFEST_LOADING, (_event, data) => {
        if (this.#airPlaySourceEl) this.#airPlaySourceEl.src = data.url;
      });
    }

    override get disableRemotePlayback(): boolean {
      return super.disableRemotePlayback;
    }

    override set disableRemotePlayback(value: boolean) {
      const changed = value !== this.#authorDisableRemotePlayback;

      this.#authorDisableRemotePlayback = value;
      super.disableRemotePlayback = value;

      // We need to re initialize with the new value so WebKit reconsiders the source.
      if (changed && this.#airPlaySourceEl) this.#init();
    }

    #init(): void {
      this.#destroy();

      const target = this.target;
      if (!target || !isWebKitAirPlayCapable(target)) return;

      // Only toggle this if the author did not explicitly turn it off.
      if (!this.#authorDisableRemotePlayback) {
        target.disableRemotePlayback = false;
      }

      this.#addAirPlaySource(target);
      this.#setupLoadControl(target);
    }

    #addAirPlaySource(target: WebKitVideoElement) {
      this.#airPlaySourceEl = document.createElement('source');
      this.#airPlaySourceEl.type = 'application/x-mpegURL';
      this.#airPlaySourceEl.src = this.engine?.url ?? '';
      target.append(this.#airPlaySourceEl);
    }

    #removeAirplaySource(): void {
      this.#airPlaySourceEl?.remove();
      this.#airPlaySourceEl = null;
    }

    /** Safari ignores the fallback `<source>` while `src` is set. hls.js expects its own source to be the first. */
    #addMseSource(media: HTMLMediaElement): void {
      if (!isWebKitAirPlayCapable(media)) return;

      const url = media.getAttribute('src');
      if (!url?.startsWith('blob:')) return;

      this.#mseSourceEl = document.createElement('source');
      this.#mseSourceEl.type = 'video/mp4';
      this.#mseSourceEl.src = url;

      media.removeAttribute('src');
      media.prepend(this.#mseSourceEl);
      media.load();
    }

    #removeMseSource(): void {
      this.#mseSourceEl?.remove();
      this.#mseSourceEl = null;
    }

    #setupLoadControl(target: WebKitVideoElement) {
      const sync = () => {
        /*
         * From HLS.loadStart "Depending on default config,
         * client starts loading automatically when a source is set."
         * Safari re-sets the source when we turn AirPlay off, so there
         * is no need to call start load here when current playback
         * target is not wireless.
         */
        if (target.webkitCurrentPlaybackTargetIsWireless) {
          this.engine?.stopLoad();
        }
      };

      this.#disconnect = new AbortController();
      listen(target as EventTarget, 'webkitcurrentplaybacktargetiswirelesschanged', sync, {
        signal: this.#disconnect.signal,
      });

      // AirPlay may already be active at (re)attach.
      sync();
    }

    #destroy(): void {
      this.#disconnect?.abort();
      this.#disconnect = null;
      this.#removeAirplaySource();
    }
  }

  return HlsJsAirPlay as unknown as Base;
}
