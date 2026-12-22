import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { POPUP_HOST_ATTR } from '../../../../core/ui/popover/host';
import { createTransition } from '../../transition';
import { type ContextMenuApi, createContextMenu, getContextMenuPosition } from '../context-menu';

const bounds = { left: 0, top: 0, right: 1000, bottom: 800 };
const size = { width: 200, height: 300 };

describe('getContextMenuPosition', () => {
  it('places the popup below and after the point when it fits', () => {
    expect(getContextMenuPosition({ x: 100, y: 100 }, size, bounds)).toEqual({
      left: 100,
      top: 100,
      originX: 0,
      originY: 0,
    });
  });

  it('flips to the other side of the point on each axis that would overflow', () => {
    expect(getContextMenuPosition({ x: 900, y: 700 }, size, bounds)).toEqual({
      left: 700,
      top: 400,
      originX: 200,
      originY: 300,
    });
  });

  it('shifts inside the bounds when the popup fits on neither side', () => {
    expect(getContextMenuPosition({ x: 100, y: 200 }, size, { ...bounds, bottom: 400 })).toMatchObject({
      top: 100,
      originY: 100,
    });
  });

  it('keeps the offset from the bounds', () => {
    expect(getContextMenuPosition({ x: 0, y: 0 }, size, bounds, 8)).toMatchObject({ left: 8, top: 8 });
  });
});

describe('createContextMenu', () => {
  let target: HTMLElement;
  let popup: HTMLElement;
  let contextMenu: ContextMenuApi;
  let disabled: boolean;
  let closeOnOutsideClick: boolean;
  const onOpenChange = vi.fn();

  function rightClick(element: Element = target): MouseEvent {
    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 2 }));

    const event = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: 120,
      clientY: 80,
    });

    element.dispatchEvent(event);
    return event;
  }

  beforeEach(() => {
    disabled = false;
    closeOnOutsideClick = true;
    onOpenChange.mockClear();
    target = document.createElement('div');
    popup = document.createElement('div');
    target.append(popup);
    document.body.append(target);
    contextMenu = createContextMenu({
      transition: createTransition(),
      onOpenChange(open, details) {
        onOpenChange(open, details);
        contextMenu.menu.syncOpen(open);
      },
      closeOnEscape: () => true,
      closeOnOutsideClick: () => closeOnOutsideClick,
      disabled: () => disabled,
    });
    contextMenu.menu.setPopupElement(popup);
    contextMenu.setTargetElement(target);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    contextMenu.destroy();
    target.remove();
  });

  it('opens at the pointer instead of showing the browser menu', () => {
    const event = rightClick();

    expect(event.defaultPrevented).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'click' }));
    expect(contextMenu.point).toEqual({ x: 120, y: 80 });
  });

  it('lets the browser menu through on a second right-click while open', () => {
    rightClick();
    const event = rightClick();

    expect(event.defaultPrevented).toBe(false);
  });

  it('keeps the browser menu for a right-click inside another popup', () => {
    const other = document.createElement('div');

    other.setAttribute(POPUP_HOST_ATTR, '');
    target.append(other);

    expect(rightClick(other).defaultPrevented).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('keeps the browser menu for a right-click inside a popover without the popup host marker', () => {
    // React menu popups carry `popover` but not the popup host attribute.
    const settings = document.createElement('div');
    const item = document.createElement('div');

    settings.setAttribute('popover', 'manual');
    settings.append(item);
    target.append(settings);

    expect(rightClick(item).defaultPrevented).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('closes on a second right-click even when outside clicks keep it open', () => {
    closeOnOutsideClick = false;
    rightClick();
    onOpenChange.mockClear();

    const event = rightClick();

    expect(event.defaultPrevented).toBe(false);
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'outside-click' }));
  });

  it('opens over the focused element for Shift+F10 right after a pointer press', () => {
    const button = document.createElement('button');

    target.append(button);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 50, 40, 20));
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }));
    button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true, key: 'F10', shiftKey: true }));
    button.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true }));

    expect(contextMenu.point).toEqual({ x: 120, y: 60 });
  });

  it('suppresses the browser menu for a right-click inside its own popup', () => {
    expect(rightClick(popup).defaultPrevented).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('keeps the browser menu for a right-click on a link inside its own popup', () => {
    const link = document.createElement('a');

    link.href = 'https://videojs.org/feedback';
    const label = document.createElement('span');

    link.append(label);
    popup.append(link);

    expect(rightClick(label).defaultPrevented).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('leaves the browser menu alone while disabled', () => {
    disabled = true;

    expect(rightClick().defaultPrevented).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('opens over the focused element when the request comes from the keyboard', () => {
    const button = document.createElement('button');

    target.append(button);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 50, 40, 20));
    button.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true }));

    expect(contextMenu.point).toEqual({ x: 120, y: 60 });
  });

  it('places the popup at its point and scales it in from there', () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800);
    Object.defineProperty(popup, 'offsetWidth', { configurable: true, value: 200 });
    Object.defineProperty(popup, 'offsetHeight', { configurable: true, value: 100 });

    contextMenu.openAt({ x: 50, y: 40 });
    contextMenu.updatePosition();

    expect(popup.style.position).toBe('fixed');
    expect(popup.style.left).toBe('50px');
    expect(popup.style.top).toBe('40px');
    expect(popup.style.getPropertyValue('--media-context-menu-transform-origin')).toBe('0px 0px');
  });

  it('moves an open menu to a new point instead of reopening it', () => {
    rightClick();
    onOpenChange.mockClear();
    contextMenu.openAt({ x: 10, y: 20 });

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(contextMenu.point).toEqual({ x: 10, y: 20 });
  });

  describe('presses that open or dismiss the menu', () => {
    let surface: HTMLElement;
    let received: string[];

    function press(button: number, { detail = 1 } = {}): void {
      surface.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button, pointerId: 1 }));
      surface.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button, pointerId: 1 }));

      if (button === 0) surface.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
    }

    beforeEach(() => {
      // Stands in for the media or a control beneath the menu, where gestures and buttons listen.
      surface = document.createElement('div');
      received = [];
      target.append(surface);

      for (const type of ['pointerdown', 'pointerup', 'click']) {
        surface.addEventListener(type, () => received.push(type));
      }
    });

    it('keeps a press that dismisses the menu from the player beneath', () => {
      rightClick(surface);
      surface.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 2 }));
      received = [];

      press(0);

      expect(received).toEqual([]);
    });

    it('keeps the rest of a press that opens the menu from the player beneath', () => {
      // Control-click on macOS presses the primary button and requests the menu before it is released.
      surface.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0, pointerId: 1 })
      );
      surface.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true }));
      surface.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 0, pointerId: 1 }));
      surface.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

      expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything());
      expect(received).toEqual(['pointerdown']);
    });

    it('leaves a click from the keyboard alone after a captured press', () => {
      surface.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0, pointerId: 1 })
      );
      surface.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true }));
      surface.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 0, pointerId: 1 }));
      received = [];

      surface.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));

      expect(received).toEqual(['click']);
    });

    it('lets presses through once the menu is closed', () => {
      rightClick(surface);
      surface.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 2 }));
      contextMenu.menu.close('click');
      received = [];

      press(0);

      expect(received).toEqual(['pointerdown', 'pointerup', 'click']);
    });

    it('lets presses through while outside clicks keep the menu open', () => {
      closeOnOutsideClick = false;
      rightClick(surface);
      surface.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 2 }));
      received = [];

      press(0);

      expect(received).toEqual(['pointerdown', 'pointerup', 'click']);
    });

    it('leaves presses inside its own popup alone', () => {
      const item = document.createElement('button');

      rightClick(surface);
      surface.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 2 }));
      popup.append(item);
      received = [];

      for (const type of ['pointerdown', 'pointerup', 'click']) item.addEventListener(type, () => received.push(type));

      item.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0, pointerId: 1 }));
      item.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 0, pointerId: 1 }));
      item.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

      expect(received).toEqual(['pointerdown', 'pointerup', 'click']);
    });
  });

  it('stops listening when the target changes', () => {
    contextMenu.setTargetElement(null);

    expect(rightClick().defaultPrevented).toBe(false);
  });
});
