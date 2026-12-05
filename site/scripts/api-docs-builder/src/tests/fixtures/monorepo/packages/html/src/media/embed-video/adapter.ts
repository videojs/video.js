import { CustomMediaElement } from '../../../../media/src/dom/custom-media-element';
import { EmbedHost } from '../../../../media/src/dom/embed';

function MediaAttachMixin(base: any) {
  return base;
}

class EmbedCustomMediaElement extends CustomMediaElement('iframe', EmbedHost) {}

export class EmbedVideo extends MediaAttachMixin(EmbedCustomMediaElement) {
  #label = '';

  /** Text announced for the embed. */
  get label(): string {
    return this.#label;
  }
  set label(value: string) {
    this.#label = value;
  }

  get frame(): HTMLIFrameElement | null {
    return null;
  }

  /**
   * Documented, but not public.
   *
   * @internal
   */
  get debugState(): string {
    return '';
  }
}
