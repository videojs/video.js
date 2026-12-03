import type { PropertyDeclarationMap } from '@videojs/element';

import { MenuItemElement } from './item';

/**
 * Menu item that opens a URL when activated, as an anchor would. It follows `href`, `target`, and `rel` once the item's
 * `select` event goes uncanceled, then closes the menu.
 *
 * @internal
 */
export class MenuLinkItemElement extends MenuItemElement {
  static override readonly tagName = 'media-menu-link-item';

  static override properties = {
    ...MenuItemElement.properties,
    href: { type: String },
    target: { type: String },
    rel: { type: String },
  } satisfies PropertyDeclarationMap<'disabled' | 'commandfor' | 'href' | 'target' | 'rel'>;

  href = '';
  target: string | undefined = undefined;
  rel: string | undefined = undefined;

  /** Follows the link on the same path that closes the menu, so only canceling `select` stops it. */
  protected override selected(): void {
    if (!this.href) return;

    const link = this.ownerDocument.createElement('a');

    link.href = this.href;
    link.target = this.target ?? '';
    link.rel = this.rel ?? '';
    link.click();
  }
}
