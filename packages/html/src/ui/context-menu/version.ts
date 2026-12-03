import { VERSION } from '../../version';
import { UIElement } from '../ui-element';

/**
 * Text of the player's version, such as `10.0.0`, for an about item in a context menu.
 *
 * @internal
 */
export class ContextMenuVersionElement extends UIElement {
  static readonly tagName = 'media-context-menu-version';

  override connectedCallback(): void {
    super.connectedCallback();

    if (this.textContent !== VERSION) this.textContent = VERSION;
  }
}
