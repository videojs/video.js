import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { observeMenuItems } from '../items';
import type { MenuApi } from '../menu';

function createMenu() {
  const registered = new Set<HTMLElement>();
  const menu = {
    registerItem: vi.fn((element: HTMLElement) => {
      registered.add(element);
      return () => registered.delete(element);
    }),
    highlight: vi.fn(),
    close: vi.fn(),
  };

  return { menu: menu as unknown as MenuApi & typeof menu, registered };
}

function createContent(html: string): HTMLElement {
  const content = document.createElement('div');

  content.setAttribute('role', 'menu');
  content.innerHTML = html;
  document.body.append(content);

  return content;
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('observeMenuItems', () => {
  it('registers the links and buttons in the menu as items', async () => {
    const { menu, registered } = createMenu();
    const content = createContent(
      '<a href="#about" role="menuitem">About</a><button role="menuitemcheckbox" aria-checked="false">Loop</button>'
    );

    observeMenuItems(content, menu);
    await settle();

    expect([...registered]).toEqual([...content.children]);
  });

  it('leaves menu parts, other items, and submenus alone', async () => {
    const { menu, registered } = createMenu();
    const content = createContent(
      '<div role="menuitem" data-item>Part</div>' +
        '<div role="menuitem" data-item><a href="#one">One</a></div>' +
        '<div role="menu"><a href="#two" role="menuitem">Two</a></div>'
    );

    observeMenuItems(content, menu);
    await settle();

    expect(registered.size).toBe(0);
  });

  it('registers items added later and releases removed ones', async () => {
    const { menu, registered } = createMenu();
    const content = createContent('');

    observeMenuItems(content, menu);
    await settle();

    const link = Object.assign(document.createElement('a'), { href: '#about', textContent: 'About' });

    link.setAttribute('role', 'menuitem');
    content.append(link);
    await settle();
    expect(registered.has(link)).toBe(true);

    link.remove();
    await settle();
    expect(registered.has(link)).toBe(false);
  });

  it('closes the menu after a plain item but not a checkbox item', async () => {
    const { menu } = createMenu();
    const content = createContent(
      '<a href="#about" role="menuitem">About</a><button role="menuitemcheckbox" aria-checked="false">Loop</button>'
    );

    observeMenuItems(content, menu);
    await settle();

    content.querySelector('button')!.click();
    expect(menu.close).not.toHaveBeenCalled();

    content.querySelector('a')!.addEventListener('click', (event) => event.preventDefault());
    content.querySelector('a')!.click();
    expect(menu.close).toHaveBeenCalled();
  });

  it('keeps a disabled item from activating', async () => {
    const { menu } = createMenu();
    const content = createContent('<a href="#about" role="menuitem" aria-disabled="true">About</a>');
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });

    observeMenuItems(content, menu);
    await settle();
    content.querySelector('a')!.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(menu.close).not.toHaveBeenCalled();
  });

  it('claims Enter and Space on its items, which the menu activates by clicking', async () => {
    const { menu } = createMenu();
    const content = createContent('<button role="menuitem">Play</button><span tabindex="0">Other</span>');

    observeMenuItems(content, menu);
    await settle();

    const press = (target: Element, type: string, key: string) => {
      const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true });

      target.dispatchEvent(event);

      return event.defaultPrevented;
    };

    expect(press(content.querySelector('button')!, 'keydown', 'Enter')).toBe(true);
    expect(press(content.querySelector('button')!, 'keyup', ' ')).toBe(true);
    expect(press(content.querySelector('button')!, 'keydown', 'a')).toBe(false);
    expect(press(content.querySelector('span')!, 'keydown', 'Enter')).toBe(false);
  });

  it('releases every item when stopped', async () => {
    const { menu, registered } = createMenu();
    const content = createContent('<a href="#about" role="menuitem">About</a>');
    const stop = observeMenuItems(content, menu);

    await settle();
    stop();

    expect(registered.size).toBe(0);
  });

  it('warns in development when an item has no menu item role', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { menu } = createMenu();

    observeMenuItems(createContent('<a href="#about">About</a>'), menu);
    await settle();
    await new Promise((resolve) => requestAnimationFrame(resolve));

    expect(warn).toHaveBeenCalledWith(
      '[menu] A link in a menu needs role="menuitem", or role="menuitemcheckbox" for a toggle, found no role.',
      expect.any(HTMLElement)
    );
  });
});
