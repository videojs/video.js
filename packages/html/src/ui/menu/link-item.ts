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

  #disconnect: AbortController | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    this.#disconnect = new AbortController();
    // Listen on the root so a `select` listener on the item or an ancestor can still cancel the navigation.
    this.getRootNode().addEventListener('select', this.#handleSelect, { signal: this.#disconnect.signal });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#disconnect?.abort();
    this.#disconnect = null;
  }

  #handleSelect = (event: Event): void => {
    if (event.target !== this || event.defaultPrevented || !this.href) return;

    const link = this.ownerDocument.createElement('a');

    link.href = this.href;
    link.target = this.target ?? '';
    link.rel = this.rel ?? '';
    link.click();
  };
}
