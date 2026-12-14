import type { PropertyDeclarationMap } from '@videojs/element';
import { MuxDataExtension as MuxDataExtensionBase, type MuxDataExtensionProps } from '@videojs/mux-data';

import { PlayerExtensionElement } from '../player-extension-element';

/**
 * Adds the [Mux Data](https://www.mux.com/data) extension to the surrounding player.
 *
 * Renders nothing — place it inside the player and it follows whatever media the player attaches.
 *
 * Mux-hosted playback needs no `env-key`: the view reports the Mux playback ID as its `video_id`, which Mux attributes
 * to the owning environment. Set `env-key` to monitor sources Mux doesn't host.
 *
 * Any media component works. When the media plays through an hls.js or dash.js engine, that engine is handed to the Mux
 * Data SDK so the view also carries stream-level detail such as rendition switches and request timing.
 *
 * @example
 *   ```html
 *   <video-player>
 *   <mux-video src="https://stream.mux.com/abc123.m3u8"></mux-video>
 *   <mux-data
 *     player-software-name="mux-video"
 *     metadata-video-title="Big Buck Bunny"
 *     metadata-viewer-user-id="user-007"
 *   ></mux-data>
 *   </video-player>
 *   ```;
 */
export class MuxDataExtension extends PlayerExtensionElement<MuxDataExtensionBase> {
  static readonly tagName = 'mux-data';

  static override properties = {
    envKey: { type: String, attribute: 'env-key' },
    beaconCollectionDomain: { type: String, attribute: 'beacon-collection-domain' },
    debug: { type: Boolean },
    disableCookies: { type: Boolean, attribute: 'disable-cookies' },
    playerSoftwareName: { type: String, attribute: 'player-software-name' },
    playerSoftwareVersion: { type: String, attribute: 'player-software-version' },
    playerInitTime: { type: Number, attribute: 'player-init-time' },
    // `metadata` and `MuxDataSdk` take objects, so they're property-only props.
  } satisfies PropertyDeclarationMap<Exclude<keyof MuxDataExtensionProps, 'metadata' | 'MuxDataSdk'>>;

  protected createExtension(): MuxDataExtensionBase {
    const extension = new MuxDataExtensionBase();

    extension.framework = 'html';

    return extension;
  }

  /** Mux Data environment key for the beacons. Optional for Mux-hosted playback. */
  get envKey(): string | undefined {
    return this.extension.envKey;
  }

  set envKey(value: string | null | undefined) {
    this.extension.envKey = value ?? undefined;
  }

  /** Custom domain beacons are sent to. */
  get beaconCollectionDomain(): string | undefined {
    return this.extension.beaconCollectionDomain;
  }

  set beaconCollectionDomain(value: string | null | undefined) {
    this.extension.beaconCollectionDomain = value ?? undefined;
  }

  /** Enables Mux Data SDK debug logging. */
  get debug(): boolean {
    return this.extension.debug;
  }

  set debug(value: boolean) {
    this.extension.debug = value;
  }

  /** Disables Mux Data SDK cookies. */
  get disableCookies(): boolean {
    return this.extension.disableCookies;
  }

  set disableCookies(value: boolean) {
    this.extension.disableCookies = value;
  }

  /**
   * Player software name reported to Mux Data (e.g. `mux-video`). Defaults to `videojs-html-<engine>`, where the engine
   * is the one playing, such as `hlsjs`, `spf-hls-video`, `shaka`, `dashjs`, or `browser`.
   */
  get playerSoftwareName(): string | undefined {
    return this.extension.playerSoftwareName;
  }

  set playerSoftwareName(value: string | null | undefined) {
    this.extension.playerSoftwareName = value ?? undefined;
  }

  /** Player software version reported to Mux Data. Defaults to the Video.js version. */
  get playerSoftwareVersion(): string | undefined {
    return this.extension.playerSoftwareVersion;
  }

  set playerSoftwareVersion(value: string | null | undefined) {
    this.extension.playerSoftwareVersion = value ?? undefined;
  }

  /** Epoch milliseconds the player was initialized. Defaults to when the player was connected to the page. */
  get playerInitTime(): number | undefined {
    return this.extension.playerInitTime;
  }

  set playerInitTime(value: number | null | undefined) {
    this.extension.playerInitTime = value ?? undefined;
  }

  /**
   * Custom view metadata forwarded to the Mux Data SDK. Set `metadata-*` attributes for markup-only values; the
   * property overrides attribute keys with the same name.
   */
  get metadata(): MuxDataExtensionProps['metadata'] {
    return this.getResolvedMetadata() as MuxDataExtensionProps['metadata'];
  }

  set metadata(value: MuxDataExtensionProps['metadata']) {
    this.setMetadataFromProperty(value);
  }

  /** Mux Data SDK used for monitoring. Set to `undefined` to disable monitoring. */
  get MuxDataSdk(): MuxDataExtensionProps['MuxDataSdk'] {
    return this.extension.MuxDataSdk;
  }

  set MuxDataSdk(value: MuxDataExtensionProps['MuxDataSdk']) {
    this.extension.MuxDataSdk = value;
  }
}
