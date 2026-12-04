import { ContextMenuCore, type MenuInput, MenuPopupDataAttrs, POPUP_HOST_ATTR } from '@videojs/core';
import {
  applyElementProps,
  applyStateDataAttrs,
  type ContextMenuApi,
  type ContextMenuPoint,
  createContextMenu,
  createMenuPopup,
  createTransition,
  type MenuChangeDetails,
  type MenuOpenChangeReason,
  type MenuPopupApi,
  type UIFocusEvent,
} from '@videojs/core/dom';
import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import { ContextConsumer, ContextProvider } from '@videojs/element/context';
import { SnapshotController } from '@videojs/store/html';
import { tryHidePopover, tryShowPopover } from '@videojs/utils/dom';
import { noop } from '@videojs/utils/function';

import { containerContext } from '../../player/context';
import { popupGroupContext } from '../../player/popup-group-context';
import { menuContext } from '../menu/context';
import { UIElement } from '../ui-element';

/**
 * Menu that replaces the browser's context menu over the player and opens at the pointer. It holds menu content pages
 * like `<media-menu>`, and listens on the player container, or on its parent element outside one. A second right-click
 * while it is open closes it and lets the browser's own menu through.
 *
 * @fires open-change - Fired before the menu's open state changes. Cancel the event to prevent the change.
 * @internal
 */
export class ContextMenuElement extends UIElement {
  static readonly tagName = 'media-context-menu';

  static override properties = {
    open: { type: Boolean },
    defaultOpen: { type: Boolean, attribute: 'default-open' },
    disabled: { type: Boolean },
    closeOnEscape: { type: Boolean, attribute: 'close-on-escape' },
    closeOnOutsideClick: { type: Boolean, attribute: 'close-on-outside-click' },
  } satisfies PropertyDeclarationMap<'open' | 'defaultOpen' | 'disabled' | 'closeOnEscape' | 'closeOnOutsideClick'>;

  open = ContextMenuCore.defaultProps.open;
  defaultOpen = ContextMenuCore.defaultProps.defaultOpen;
  disabled = false;
  closeOnEscape = ContextMenuCore.defaultProps.closeOnEscape;
  closeOnOutsideClick = ContextMenuCore.defaultProps.closeOnOutsideClick;

  readonly #core = new ContextMenuCore();
  readonly #provider = new ContextProvider(this, { context: menuContext });
  readonly #containerCtx = new ContextConsumer(this, { context: containerContext, subscribe: true });
  readonly #popupGroupCtx = new ContextConsumer(this, { context: popupGroupContext });
  #contextMenu: ContextMenuApi | null = null;
  #popup: MenuPopupApi | null = null;
  #snapshot: SnapshotController<MenuInput> | null = null;
  #disconnect: AbortController | null = null;

  override connectedCallback(): void {
    super.connectedCallback();

    if (this.destroyed) return;

    this.setAttribute(POPUP_HOST_ATTR, '');
    this.#disconnect = new AbortController();
    this.#popup = createMenuPopup();
    this.#popup.setElement(this);
    this.#contextMenu = createContextMenu({
      transition: createTransition(),
      onOpenChange: (nextOpen: boolean, details: MenuChangeDetails) => {
        const accepted = this.dispatchEvent(
          new CustomEvent('open-change', {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: { open: nextOpen, ...details },
          })
        );

        if (accepted) this.open = nextOpen;
      },
      closeOnEscape: () => this.closeOnEscape,
      closeOnOutsideClick: () => this.closeOnOutsideClick,
      disabled: () => this.disabled,
      group: () => this.#popupGroupCtx.value,
    });
    this.#contextMenu.menu.setPopupElement(this);

    applyElementProps(this, { onFocusOut: this.#handleFocusOut }, { signal: this.#disconnect.signal });

    if (this.#snapshot) this.#snapshot.track(this.#contextMenu.menu.input);
    else this.#snapshot = new SnapshotController(this, this.#contextMenu.menu.input);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#popup?.destroy();
    this.#popup = null;
    this.#contextMenu?.destroy();
    this.#contextMenu = null;
    this.#disconnect?.abort();
    this.#disconnect = null;
  }

  /** Open the menu at a point in viewport coordinates, or over the player when no point is given. */
  openMenu(point?: ContextMenuPoint): void {
    if (point) this.#contextMenu?.openAt(point);
    else this.#contextMenu?.menu.open('imperative-action');
  }

  /** Close the menu. */
  close(reason: MenuOpenChangeReason = 'imperative-action'): void {
    this.#contextMenu?.menu.close(reason);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);

    if (!this.hasUpdated && this.defaultOpen && !this.open) this.open = true;

    this.#core.setProps({
      open: this.open,
      defaultOpen: this.defaultOpen,
      closeOnEscape: this.closeOnEscape,
      closeOnOutsideClick: this.closeOnOutsideClick,
    });

    if (this.#contextMenu && changed.has('open')) this.#contextMenu.menu.syncOpen(this.open);
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const contextMenu = this.#contextMenu;
    const popup = this.#popup;
    if (!contextMenu || !popup) return;

    contextMenu.setTargetElement(this.#containerCtx.value?.container ?? this.parentElement);

    this.#core.setInput({ ...contextMenu.menu.input.current, isSubmenu: false });
    const state = this.#core.getState();

    applyElementProps(this, this.#core.getPopupAttrs());
    applyStateDataAttrs(this, state, MenuPopupDataAttrs);

    if (state.open) {
      tryShowPopover(this);
      popup.sync();
      contextMenu.updatePosition();
    } else {
      tryHidePopover(this);
    }

    this.#provider.setValue({
      core: this.#core,
      menu: contextMenu.menu,
      popup,
      state,
      setOptionState: noop,
    });
  }

  #handleFocusOut = (event: UIFocusEvent): void => {
    this.#contextMenu?.menu.contentProps.onFocusOut(event);
  };
}
