import { type ContextMenuAction, ContextMenuActionItemDataAttrs, getContextMenuActionItemAttrs } from '@videojs/core';
import {
  applyElementProps,
  applyStateDataAttrs,
  completeMenuItemSelection,
  getContextMenuActionItemState,
  runContextMenuAction,
} from '@videojs/core/dom';
import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';

import { playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { type MenuContextValue, menuContext } from '../menu/context';
import { UIElement } from '../ui-element';

/**
 * Menu item that runs a player action, such as `toggleMuted`, and reflects its state. Play/pause takes
 * `role="menuitem"`; every other action takes `role="menuitemcheckbox"` and stays open when activated, like a checkbox
 * item. The item hides from keyboard navigation while the player can't run its action.
 *
 * @internal
 */
export class ContextMenuActionItemElement extends UIElement {
  static readonly tagName = 'media-context-menu-action-item';

  static override properties = {
    action: { type: String },
    disabled: { type: Boolean },
  } satisfies PropertyDeclarationMap<'action' | 'disabled'>;

  action: ContextMenuAction = 'togglePaused';
  disabled = false;

  readonly #ctx = new ContextConsumer(this, { context: menuContext, subscribe: true });
  readonly #store = new PlayerController(this, playerContext);
  // Subscribes so the item updates as the player state its action reflects changes.
  readonly #actionState = new PlayerController(this, playerContext, (state) =>
    getContextMenuActionItemState(this.action, state)
  );

  #disconnect: AbortController | null = null;
  #registeredMenu: MenuContextValue['menu'] | null = null;
  #cleanupRegistration: (() => void) | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    this.#disconnect = new AbortController();
    applyElementProps(
      this,
      { onClick: this.#handleClick, onPointerenter: this.#handlePointerEnter },
      { signal: this.#disconnect.signal }
    );
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#cleanupRegistration?.();
    this.#cleanupRegistration = null;
    this.#registeredMenu = null;
    this.#disconnect?.abort();
    this.#disconnect = null;
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const ctx = this.#ctx.value;

    if (ctx && this.#registeredMenu !== ctx.menu) {
      this.#cleanupRegistration?.();
      this.#registeredMenu = ctx.menu;
      this.#cleanupRegistration = ctx.menu.registerItem(this);
    }

    // Read the store directly: the subscription's value can predate a change to `action`.
    void this.#actionState.value;
    const store = this.#store.value;
    const state = getContextMenuActionItemState(this.action, store?.state ?? {}, this.disabled);

    applyElementProps(this, getContextMenuActionItemAttrs(state));
    applyStateDataAttrs(this, state, ContextMenuActionItemDataAttrs);
  }

  #handleClick = (event: MouseEvent): void => {
    const ctx = this.#ctx.value;
    const store = this.#store.value;
    if (!ctx || !store || this.getAttribute('aria-disabled') === 'true') return;

    event.preventDefault();
    runContextMenuAction(this.action, store);

    // Checkbox items stay open so the result shows; play/pause is a command, so it completes the menu.
    if (this.action === 'togglePaused') completeMenuItemSelection(ctx.menu);
  };

  #handlePointerEnter = (): void => {
    if (this.getAttribute('aria-disabled') === 'true') return;

    this.#ctx.value?.menu.highlight(this, { focus: false, pointer: true });
  };
}
