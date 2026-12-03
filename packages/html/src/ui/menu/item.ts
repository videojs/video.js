import { applyElementProps, completeMenuItemSelection, followMenuItemLink, getMenuItemLink } from '@videojs/core/dom';
import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';

import { UIElement } from '../ui-element';
import { type MenuContextValue, menuContext } from './context';

/**
 * Menu action; the element itself takes `role="menuitem"`. Activation fires a cancelable `select` event and then closes
 * the menu, unless `commandfor` names a nested `<media-menu-content>` page to open instead. An `<a href>` placed as the
 * item's immediate child is followed when the item is selected.
 */
export class MenuItemElement extends UIElement {
  static readonly tagName = 'media-menu-item';

  static override properties = {
    disabled: { type: Boolean },
    commandfor: { type: String },
  } satisfies PropertyDeclarationMap<'disabled' | 'commandfor'>;

  disabled = false;
  /** ID of a nested `<media-menu-content>` page to open when activated. */
  commandfor: string | undefined = undefined;
  readonly #ctx = new ContextConsumer(this, { context: menuContext, subscribe: true });

  #disconnect: AbortController | null = null;
  #registeredMenu: MenuContextValue['menu'] | null = null;
  #cleanupRegistration: (() => void) | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    this.#disconnect = new AbortController();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#cleanupRegistration?.();
    this.#cleanupRegistration = null;
    this.#registeredMenu = null;
    this.#disconnect?.abort();
    this.#disconnect = null;
  }

  protected override update(_changed: PropertyValues): void {
    super.update(_changed);

    const ctx = this.#ctx.value;
    if (!ctx || !this.#disconnect) return;

    if (this.#registeredMenu !== ctx.menu) {
      this.#cleanupRegistration?.();
      this.#registeredMenu = ctx.menu;
      this.#cleanupRegistration = ctx.menu.registerItem(this);

      applyElementProps(
        this,
        {
          onClick: (event: MouseEvent) => {
            const currentCtx = this.#ctx.value;

            // Also keeps a wrapped link from navigating while the item is disabled.
            if (!currentCtx || this.#isDisabled()) {
              event.preventDefault();
              return;
            }

            const target = this.commandfor;

            if (target) {
              this.#openSubmenu(target);
              event.preventDefault();
              return;
            }

            const select = new CustomEvent('select', { bubbles: true, cancelable: true });

            if (!this.dispatchEvent(select)) {
              event.preventDefault();
              return;
            }

            const link = getMenuItemLink(this);

            if (link) followMenuItemLink(link, event);
            else event.preventDefault();

            completeMenuItemSelection(currentCtx.menu);
          },
          onKeyDown: (event: KeyboardEvent) => {
            const currentCtx = this.#ctx.value;
            if (!currentCtx || this.#isDisabled() || event.key !== 'ArrowRight') return;

            const target = this.commandfor;
            if (!target) return;

            this.#openSubmenu(target);
            event.preventDefault();
          },
          onPointerenter: () => {
            const currentCtx = this.#ctx.value;

            if (!this.#isDisabled()) currentCtx?.menu.highlight(this, { focus: false, pointer: true });
          },
        },
        { signal: this.#disconnect.signal }
      );
    }

    // The item holds focus while highlighted, so a wrapped link stays out of the tab order.
    const link = getMenuItemLink(this);

    if (link && link.tabIndex !== -1) link.tabIndex = -1;

    const hasSubmenu = Boolean(this.commandfor);

    applyElementProps(this, {
      role: 'menuitem',
      'aria-disabled': this.#isDisabled() ? 'true' : undefined,
      ...(hasSubmenu && {
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
        'data-has-submenu': '',
      }),
    });
  }

  #openSubmenu(id: string): void {
    const root = this.getRootNode() as Document | ShadowRoot;
    const submenu = root.querySelector<HTMLElement>(`#${CSS.escape(id)}`) as HTMLElement & {
      openMenu?: (reason?: 'click') => void;
    };

    submenu?.openMenu?.('click');
  }

  #isDisabled(): boolean {
    return this.disabled || this.getAttribute('aria-disabled') === 'true';
  }
}
