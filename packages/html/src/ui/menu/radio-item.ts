import { MenuItemDataAttrs } from '@videojs/core';
import { applyElementProps, completeMenuItemSelection } from '@videojs/core/dom';
import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';

import { UIElement } from '../ui-element';
import { menuContext, menuRadioGroupContext } from './context';

/**
 * Menu item that selects its `value` in the enclosing `<media-menu-radio-group>` and closes the menu. The element
 * itself takes `role="menuitemradio"`, checked while its value matches the group's.
 */
export class MenuRadioItemElement extends UIElement {
  static readonly tagName = 'media-menu-radio-item';

  static override properties = {
    value: { type: String },
    disabled: { type: Boolean },
  } satisfies PropertyDeclarationMap<'value' | 'disabled'>;

  value = '';
  disabled = false;

  readonly #menuCtx = new ContextConsumer(this, { context: menuContext, subscribe: true });
  readonly #groupCtx = new ContextConsumer(this, { context: menuRadioGroupContext, subscribe: true });

  #disconnect: AbortController | null = null;
  #registered = false;
  #cleanupRegistration: (() => void) | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    // Marks the part as a menu item up front, so `observeMenuItems` doesn't register it a second time.
    this.setAttribute(MenuItemDataAttrs.item, '');
    this.#disconnect = new AbortController();
    this.#registered = false;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#cleanupRegistration?.();
    this.#cleanupRegistration = null;
    this.#disconnect?.abort();
    this.#disconnect = null;
    this.#registered = false;
  }

  protected override update(_changed: PropertyValues): void {
    super.update(_changed);

    const menuCtx = this.#menuCtx.value;
    const groupCtx = this.#groupCtx.value;
    if (!menuCtx || !groupCtx || !this.#disconnect) return;

    if (!this.#registered) {
      this.#registered = true;

      this.#cleanupRegistration = menuCtx.menu.registerItem(this);

      applyElementProps(
        this,
        {
          onClick: () => {
            const currentMenuCtx = this.#menuCtx.value;
            const currentGroupCtx = this.#groupCtx.value;
            if (!currentMenuCtx || !currentGroupCtx || this.disabled) return;

            currentGroupCtx.onValueChange(this.value);
            completeMenuItemSelection(currentMenuCtx.menu);
          },
          onPointerenter: () => {
            const currentMenuCtx = this.#menuCtx.value;

            if (!this.disabled) currentMenuCtx?.menu.highlight(this, { focus: false, pointer: true });
          },
        },
        { signal: this.#disconnect.signal }
      );
    }

    const checked = groupCtx.value === this.value;

    applyElementProps(this, {
      role: 'menuitemradio',
      'aria-checked': String(checked),
      'aria-disabled': this.disabled ? 'true' : undefined,
    });
  }
}
