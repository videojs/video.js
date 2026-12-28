import { FCastExtension as Base, type FCastSender } from '@videojs/fcast';

import { PlayerExtensionElement } from '../player-extension-element';

/** Adds FCast v4 to the surrounding player. Set the sender property to a native bridge. @experimental */
export class FCastExtension extends PlayerExtensionElement<Base> {
  static readonly tagName = 'fcast-extension';

  static override properties = {
    src: { type: String },
    contentType: { type: String, attribute: 'content-type' },
  };

  protected createExtension() {
    return new Base();
  }

  /** Application-owned sender. Set as a property only. */
  get sender() {
    return this.extension.sender;
  }

  set sender(value: FCastSender | null | undefined) {
    this.extension.sender = value ?? undefined;
  }

  /** Receiver-accessible HTTP(S) URL. Defaults to the player's media URL. */
  get src() {
    return this.extension.src;
  }

  set src(value: string | null | undefined) {
    this.extension.src = value ?? undefined;
  }

  /** MIME type for URLs without a recognizable extension. */
  get contentType() {
    return this.extension.contentType;
  }

  set contentType(value: string | null | undefined) {
    this.extension.contentType = value ?? undefined;
  }
}
