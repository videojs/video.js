import { containsComposed, getDeepActiveElement, listen, readCSSLength } from '@videojs/utils/dom';
import { clamp } from '@videojs/utils/number';

import { ContextMenuCSSVars } from '../../../core/ui/context-menu/vars';
import { MenuCSSVars } from '../../../core/ui/menu/vars';
import { POPUP_HOST_ATTR } from '../../../core/ui/popover/host';
import { PopoverCSSVars } from '../../../core/ui/popover/vars';
import { createMenu, type MenuApi, type MenuOpenChangeReason, type MenuOptions } from '../menu/menu';

/** Viewport coordinates the menu opens at. */
export interface ContextMenuPoint {
  /** Horizontal position in viewport coordinates, such as a pointer event's `clientX`. */
  x: number;
  /** Vertical position in viewport coordinates, such as a pointer event's `clientY`. */
  y: number;
}

/** @internal */
export interface ContextMenuBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** @internal */
export interface ContextMenuPosition {
  left: number;
  top: number;
  /** The point's offset from the popup's left edge. */
  originX: number;
  /** The point's offset from the popup's top edge. */
  originY: number;
}

/** @internal */
export interface ContextMenuOptions extends MenuOptions {
  /** Leave the browser's own menu in place. */
  disabled: () => boolean;
}

/** @internal */
export interface ContextMenuApi {
  menu: MenuApi;
  /** The point the menu last opened at, or `null` before it opens at one. */
  readonly point: ContextMenuPoint | null;
  /** Listen for context menu requests on this element, such as the player container. */
  setTargetElement: (element: HTMLElement | null) => void;
  /** Open the menu at a point, or move it there when it is already open. */
  openAt: (point: ContextMenuPoint) => void;
  /** Place the popup at its point. Call once the popup renders at its open size. */
  updatePosition: () => void;
  destroy: () => void;
}

// A `contextmenu` this soon after a pointer press came from that press, unless a menu key was pressed since. Browsers
// disagree on where they place a keyboard request, so it opens the menu over the focused element instead.
const POINTER_GESTURE_WINDOW = 1500;

function isContextMenuKey(event: KeyboardEvent): boolean {
  return event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey);
}

// Other popups, such as the settings menu, keep the browser's menu. HTML hosts carry the popup host attribute; React
// popups only carry `popover`.
function isOtherPopup(node: EventTarget, popup: HTMLElement | null): boolean {
  return (
    node !== popup && node instanceof Element && (node.hasAttribute(POPUP_HOST_ATTR) || node.hasAttribute('popover'))
  );
}

function isLink(node: EventTarget): boolean {
  return node instanceof HTMLAnchorElement && node.hasAttribute('href');
}

const RESTORE_FOCUS_REASONS: ReadonlySet<MenuOpenChangeReason> = new Set(['click', 'escape']);

/**
 * Place a popup with its corner at `point`, flipping to the other side of the point on each axis where it would cross
 * the bounds, and shifting it inside when it fits on neither side.
 *
 * @internal
 */
export function getContextMenuPosition(
  point: ContextMenuPoint,
  size: { width: number; height: number },
  bounds: ContextMenuBounds,
  offset = 0
): ContextMenuPosition {
  const left = placeOnAxis(point.x, size.width, bounds.left + offset, bounds.right - offset);
  const top = placeOnAxis(point.y, size.height, bounds.top + offset, bounds.bottom - offset);

  return {
    left,
    top,
    originX: clamp(point.x - left, 0, size.width),
    originY: clamp(point.y - top, 0, size.height),
  };
}

function placeOnAxis(point: number, size: number, start: number, end: number): number {
  if (point + size <= end) return Math.max(point, start);

  if (point - size >= start) return point - size;

  return Math.max(start, end - size);
}

/**
 * A menu that opens at the pointer when its target element requests a context menu. A second request while it is open
 * closes it and lets the browser's own menu through.
 *
 * @internal
 */
export function createContextMenu(options: ContextMenuOptions): ContextMenuApi {
  let point: ContextMenuPoint | null = null;
  let targetElement: HTMLElement | null = null;
  let targetAbort: AbortController | null = null;
  let returnFocus: HTMLElement | null = null;
  let closeReason: MenuOpenChangeReason | null = null;
  let pointerDownTime = Number.NEGATIVE_INFINITY;
  let menuKeyTime = Number.NEGATIVE_INFINITY;
  let openAtPointerDown = false;
  let pressedPointer: number | null = null;
  let capturedPointer: number | null = null;
  let captureClick = false;
  let resizeObserver: ResizeObserver | null = null;

  const menu = createMenu({
    ...options,
    onOpenChange(open, details) {
      closeReason = open ? null : details.reason;
      options.onOpenChange(open, details);
    },
    onOpenChangeComplete(open) {
      if (open) observePopup();
      else {
        point = null;
        resizeObserver?.disconnect();
        restoreFocus();
      }

      options.onOpenChangeComplete?.(open);
    },
  });

  function isOpen(): boolean {
    const { active, status } = menu.input.current;

    return active && status !== 'ending';
  }

  function observePopup(): void {
    const popup = menu.popupElement;
    if (!popup || typeof ResizeObserver === 'undefined') return;

    resizeObserver ??= new ResizeObserver(() => updatePosition());
    resizeObserver.observe(popup);
  }

  function restoreFocus(): void {
    const target = returnFocus;
    const popup = menu.popupElement;

    returnFocus = null;

    if (!target?.isConnected || !closeReason || !RESTORE_FOCUS_REASONS.has(closeReason)) return;

    // Leave focus alone when the user moved it somewhere else while the menu closed.
    const active = getDeepActiveElement(target.ownerDocument);
    if (active && active !== target.ownerDocument.body && !(popup && containsComposed(popup, active))) return;

    target.focus({ preventScroll: true });
  }

  function openAt(nextPoint: ContextMenuPoint): void {
    point = nextPoint;

    if (isOpen()) {
      updatePosition();
      return;
    }

    const active = getDeepActiveElement(targetElement?.ownerDocument);

    returnFocus = active instanceof HTMLElement ? active : null;
    menu.open('click');
  }

  function updatePosition(): void {
    const popup = menu.popupElement;
    if (!popup || !menu.input.current.active) return;

    // Opened through `open` rather than a request, so center it over the target.
    const at = point ?? (targetElement ? getElementCenter(targetElement, null) : null);
    if (!at) return;

    const root = popup.ownerDocument.documentElement;
    const bounds = { left: 0, top: 0, right: root.clientWidth, bottom: root.clientHeight };
    const offset = readCSSLength(popup, PopoverCSSVars.boundaryOffset) ?? 0;

    popup.style.setProperty(MenuCSSVars.availableWidth, `${Math.max(0, bounds.right - offset * 2)}px`);
    popup.style.setProperty(MenuCSSVars.availableHeight, `${Math.max(0, bounds.bottom - offset * 2)}px`);

    const position = getContextMenuPosition(
      at,
      { width: popup.offsetWidth, height: popup.offsetHeight },
      bounds,
      offset
    );

    popup.style.position = 'fixed';
    popup.style.inset = 'auto';
    popup.style.left = `${position.left}px`;
    popup.style.top = `${position.top}px`;
    popup.style.setProperty(ContextMenuCSSVars.transformOrigin, `${position.originX}px ${position.originY}px`);
  }

  // --- Target ---

  function handlePointerDown(event: PointerEvent): void {
    capturedPointer = null;
    captureClick = false;

    const path = event.composedPath();
    if (!targetElement || !path.includes(targetElement)) return;

    // Registered on the document ahead of the open menu's outside-click listener, so this still sees it open.
    pointerDownTime = event.timeStamp;
    openAtPointerDown = isOpen();
    pressedPointer = event.pointerId;

    const popup = menu.popupElement;

    // A press that dismisses the menu only dismisses it, as with the browser's own menu, so the player beneath doesn't
    // also act on it. The menu's outside-click listener, on this same document, still closes it.
    if (openAtPointerDown && options.closeOnOutsideClick() && !(popup && path.includes(popup))) {
      event.stopPropagation();
      capturedPointer = event.pointerId;
    }
  }

  // The rest of a press that opened or dismissed the menu, and the click it makes, stays away from the player beneath.
  function handlePointerUp(event: PointerEvent): void {
    if (event.pointerId === pressedPointer) pressedPointer = null;

    if (event.pointerId !== capturedPointer) return;

    capturedPointer = null;
    // Only a completed press of the primary button goes on to make a click.
    captureClick = event.type === 'pointerup' && event.button === 0;
    event.stopPropagation();
  }

  function handleClick(event: MouseEvent): void {
    // A click from the keyboard has no `detail`, and never belongs to a captured press.
    if (!captureClick || event.detail === 0) return;

    captureClick = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (isContextMenuKey(event)) menuKeyTime = event.timeStamp;
  }

  function handleContextMenu(event: MouseEvent): void {
    if (event.defaultPrevented || options.disabled()) return;

    const path = event.composedPath();
    const popup = menu.popupElement;

    if (popup && path.includes(popup)) {
      // A link keeps the browser's menu, so it can be opened in a new tab or copied like any other link.
      if (!path.some(isLink)) event.preventDefault();

      return;
    }

    if (path.some((node) => isOtherPopup(node, popup))) return;

    const fromPointer = event.timeStamp - pointerDownTime < POINTER_GESTURE_WINDOW && menuKeyTime < pointerDownTime;

    if (fromPointer && openAtPointerDown) {
      openAtPointerDown = false;
      // The press usually closed the menu as an outside click already, but not when outside clicks are kept open.
      menu.close('outside-click');
      return;
    }

    event.preventDefault();
    openAt(fromPointer ? { x: event.clientX, y: event.clientY } : getElementCenter(path[0], targetElement));

    // Some platforms request the menu while the button is still down, such as on Control-click on macOS, which also
    // presses the primary button.
    if (fromPointer && pressedPointer !== null) capturedPointer = pressedPointer;
  }

  function setTargetElement(element: HTMLElement | null): void {
    if (element === targetElement) return;

    targetAbort?.abort();
    targetAbort = null;
    targetElement = element;

    if (!element) return;

    targetAbort = new AbortController();

    const { signal } = targetAbort;

    listen(element.ownerDocument, 'pointerdown', handlePointerDown, { capture: true, signal });
    listen(element.ownerDocument, 'pointerup', handlePointerUp, { capture: true, signal });
    listen(element.ownerDocument, 'pointercancel', handlePointerUp, { capture: true, signal });
    listen(element.ownerDocument, 'click', handleClick, { capture: true, signal });
    listen(element.ownerDocument, 'keydown', handleKeyDown, { capture: true, signal });
    listen(element, 'contextmenu', handleContextMenu, { signal });
  }

  function destroy(): void {
    targetAbort?.abort();
    targetAbort = null;
    targetElement = null;
    resizeObserver?.disconnect();
    resizeObserver = null;
    returnFocus = null;
    menu.destroy();
  }

  return {
    menu,
    get point() {
      return point;
    },
    setTargetElement,
    openAt,
    updatePosition,
    destroy,
  };
}

function getElementCenter(node: EventTarget | undefined, fallback: HTMLElement | null): ContextMenuPoint {
  const element = node instanceof Element ? node : fallback;
  const rect = element?.getBoundingClientRect();

  return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : { x: 0, y: 0 };
}
