import { VERSION } from '../../version';
import { UIElement } from '../ui-element';

/**
 * Text of the Video.js version, such as `10.0.0`, for an about item in a menu.
 *
 * @internal
 */
export class VideoJsVersionElement extends UIElement {
  static readonly tagName = 'media-videojs-version';

  override connectedCallback(): void {
    super.connectedCallback();

    if (this.textContent !== VERSION) this.textContent = VERSION;
  }
}
