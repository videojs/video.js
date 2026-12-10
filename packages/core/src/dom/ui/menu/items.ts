import { MenuItemDataAttrs } from '../../../core/ui/menu/item';
import { getMenuItemAccessibilityIssues } from './accessibility';
import type { MenuApi } from './menu';
import { completeMenuItemSelection } from './menu';

/** Elements an author can place in a menu as items: links, buttons such as the player's, and other menu item roles. */
const CANDIDATES = 'a[href], button, [role="button"], [role^="menuitem"]';

/**
 * Register the links and buttons an author places in a menu, such as `<a href role="menuitem">` or a player button with
 * `role="menuitemcheckbox"`, as items of the menu. They join keyboard navigation and pointer highlighting, and a plain
 * `menuitem` closes the menu when activated; a checkbox or radio item leaves it open so its new state shows. The
 * element keeps its own behavior, such as a link opening in a new tab. `root` is the element that holds the items and
 * takes `role="menu"`.
 *
 * The menu's own parts, such as `Menu.Item`, mark themselves with `data-item` and register themselves, so they are left
 * alone. So is an element inside another item, such as a button within a `Menu.Item`, or inside a submenu, which
 * registers its own items. In development, each element is checked for a menu item role and an accessible name.
 *
 * @internal
 */
export function observeMenuItems(root: HTMLElement, menu: MenuApi): () => void {
  const items = new Map<HTMLElement, () => void>();
  let stopped = false;

  function isAuthoredItem(element: HTMLElement): boolean {
    // Registering adds `data-item` too, so `data-item` marks a menu part only on an element not registered here.
    if (!items.has(element) && element.hasAttribute(MenuItemDataAttrs.item)) return false;

    // The nearest menu or item around the element must be this menu, not another item or a submenu.
    return element.parentElement?.closest('[role="menu"], [role^="menuitem"]') === root;
  }

  function add(element: HTMLElement): void {
    const controller = new AbortController();
    const { signal } = controller;
    const isDisabled = () => element.getAttribute('aria-disabled') === 'true';
    const cleanupItem = menu.registerItem(element);

    element.addEventListener(
      'click',
      (event) => {
        if (isDisabled()) {
          event.preventDefault();
          return;
        }

        const role = element.getAttribute('role');

        if (role !== 'menuitemcheckbox' && role !== 'menuitemradio') completeMenuItemSelection(menu);
      },
      { signal }
    );
    element.addEventListener(
      'pointerenter',
      () => {
        if (!isDisabled()) menu.highlight(element, { focus: false, pointer: true });
      },
      { signal }
    );

    if (__DEV__) warnAuthoredItem(element);

    items.set(element, () => {
      controller.abort();
      cleanupItem();
    });
  }

  function sync(): void {
    if (stopped) return;

    const current = new Set([...root.querySelectorAll<HTMLElement>(CANDIDATES)].filter(isAuthoredItem));

    for (const [element, cleanup] of items) {
      if (current.has(element)) continue;

      cleanup();
      items.delete(element);
    }

    for (const element of current) {
      if (!items.has(element)) add(element);
    }
  }

  // The menu activates its highlighted item on Enter and Space by clicking it, so claim those keys before an item, such
  // as a player button, handles them itself and activates twice.
  const claimActivationKey = (event: KeyboardEvent) => {
    if ((event.key === 'Enter' || event.key === ' ') && items.has(event.target as HTMLElement)) event.preventDefault();
  };

  root.addEventListener('keydown', claimActivationKey, { capture: true });
  root.addEventListener('keyup', claimActivationKey, { capture: true });

  const observer = new MutationObserver(sync);

  observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'role'] });
  // The platform may set `role="menu"` on `root` just after calling this, so match once that has happened.
  queueMicrotask(sync);

  return () => {
    stopped = true;
    observer.disconnect();
    root.removeEventListener('keydown', claimActivationKey, { capture: true });
    root.removeEventListener('keyup', claimActivationKey, { capture: true });

    for (const cleanup of items.values()) cleanup();

    items.clear();
  };
}

const warned = new WeakSet<Element>();

/** Wait a frame for the author's attributes and the element's own, such as a button's `aria-checked`, then check them. */
function warnAuthoredItem(element: HTMLElement): void {
  if (warned.has(element)) return;

  warned.add(element);

  requestAnimationFrame(() => {
    if (!element.isConnected) return;

    for (const message of getMenuItemAccessibilityIssues(element)) console.warn(`[menu] ${message}`, element);
  });
}
