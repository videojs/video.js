import type { AnyPlayerStore } from '@videojs/core/dom';
import { ContextProvider } from '@videojs/element/context';
import type { MediaPlaybackState } from '@videojs/media';
import { createStore, flush } from '@videojs/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { playerContext } from '../../../player/context';
import { VERSION } from '../../../version';
import { LoopButtonElement } from '../../loop-button/element';
import { MenuContentElement } from '../../menu/content';
import { MenuItemElement } from '../../menu/item';
import { PlayButtonElement } from '../../play-button/element';
import { UIElement } from '../../ui-element';
import { VideoJsVersionElement } from '../../videojs-version/element';
import { ContextMenuElement } from '../element';

const playback = {
  play: vi.fn(async () => {}),
  pause: vi.fn(),
  setLoop: vi.fn(),
};

class TestPlayerElement extends UIElement {
  readonly store = createStore<unknown>()<MediaPlaybackState>({
    name: 'playback',
    state: () => ({
      paused: true,
      ended: false,
      started: false,
      waiting: false,
      autoplay: false,
      autoplaying: false,
      loop: true,
      ...playback,
    }),
  }) as unknown as AnyPlayerStore;
  readonly provider = new ContextProvider(this, { context: playerContext, initialValue: this.store });

  override connectedCallback(): void {
    super.connectedCallback();
    this.provider.setValue(this.store);
    flush();
  }
}

function defineElement(tagName: string, Base: CustomElementConstructor): void {
  if (!customElements.get(tagName)) customElements.define(tagName, Base);
}

defineElement('test-context-menu-player', TestPlayerElement);
defineElement(ContextMenuElement.tagName, ContextMenuElement);
defineElement(LoopButtonElement.tagName, LoopButtonElement);
defineElement(PlayButtonElement.tagName, PlayButtonElement);
defineElement(VideoJsVersionElement.tagName, VideoJsVersionElement);
defineElement(MenuContentElement.tagName, MenuContentElement);
defineElement(MenuItemElement.tagName, MenuItemElement);

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

async function settle(): Promise<void> {
  await Promise.resolve();
  await nextFrame();
}

async function createContextMenu(items: string): Promise<{ player: HTMLElement; menu: ContextMenuElement }> {
  const player = document.createElement('test-context-menu-player');

  player.innerHTML = `
    <media-context-menu>
      <media-menu-content>${items}</media-menu-content>
    </media-context-menu>
  `;
  document.body.append(player);
  await settle();

  return { player, menu: player.querySelector(ContextMenuElement.tagName)! };
}

function rightClick(element: Element): MouseEvent {
  element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 2 }));

  const event = new MouseEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: 40,
    clientY: 30,
  });

  element.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('ContextMenuElement', () => {
  it('opens on a right-click over its parent instead of the browser menu', async () => {
    const { player, menu } = await createContextMenu('<media-menu-item>Item</media-menu-item>');
    const onOpenChange = vi.fn();

    menu.addEventListener('open-change', onOpenChange);

    expect(rightClick(player).defaultPrevented).toBe(true);
    expect(onOpenChange.mock.calls[0]?.[0].detail).toMatchObject({ open: true, reason: 'click' });
    expect(menu.open).toBe(true);
  });

  it('stays closed when its open-change event is canceled', async () => {
    const { player, menu } = await createContextMenu('<media-menu-item>Item</media-menu-item>');

    menu.addEventListener('open-change', (event) => event.preventDefault());
    rightClick(player);

    expect(menu.open).toBe(false);
  });

  it('leaves the browser menu alone while disabled', async () => {
    const { player, menu } = await createContextMenu('<media-menu-item>Item</media-menu-item>');

    menu.disabled = true;

    expect(rightClick(player).defaultPrevented).toBe(false);
    expect(menu.open).toBe(false);
  });

  it('applies menu popup attributes without side or alignment data', async () => {
    const { menu } = await createContextMenu('<media-menu-item>Item</media-menu-item>');

    expect(menu.getAttribute('popover')).toBe('manual');
    expect(menu.hasAttribute('data-side')).toBe(false);
    expect(menu.hasAttribute('data-align')).toBe(false);
  });

  it('closes through close()', async () => {
    const { player, menu } = await createContextMenu('<media-menu-item>Item</media-menu-item>');

    rightClick(player);
    await settle();
    menu.close();

    expect(menu.open).toBe(false);
  });
});

describe('media buttons in a context menu', () => {
  it('reports a toggle checkbox item as checked from player state', async () => {
    const { menu } = await createContextMenu('<media-loop-button role="menuitemcheckbox">Loop</media-loop-button>');
    const item = menu.querySelector<HTMLElement>(LoopButtonElement.tagName)!;

    expect(item.getAttribute('role')).toBe('menuitemcheckbox');
    expect(item.getAttribute('aria-checked')).toBe('true');
    expect(item.hasAttribute('data-loop')).toBe(true);
    expect(item.tabIndex).toBe(-1);
  });

  it('is named by its text rather than its button label', async () => {
    const { menu } = await createContextMenu('<media-loop-button role="menuitemcheckbox">Loop</media-loop-button>');

    expect(menu.querySelector(LoopButtonElement.tagName)!.hasAttribute('aria-label')).toBe(false);
  });

  it('keeps a label it is given', async () => {
    const { menu } = await createContextMenu(
      '<media-loop-button role="menuitemcheckbox" label="Repeat"></media-loop-button>'
    );

    expect(menu.querySelector(LoopButtonElement.tagName)!.getAttribute('aria-label')).toBe('Repeat');
  });

  it('runs a checkbox item and leaves the menu open', async () => {
    const { player, menu } = await createContextMenu(
      '<media-loop-button role="menuitemcheckbox">Loop</media-loop-button>'
    );

    rightClick(player);
    await settle();
    menu.querySelector<HTMLElement>(LoopButtonElement.tagName)!.click();

    expect(playback.setLoop).toHaveBeenCalledWith(false);
    expect(menu.open).toBe(true);
  });

  it('runs a plain item and closes the menu', async () => {
    const { player, menu } = await createContextMenu('<media-play-button role="menuitem">Play</media-play-button>');
    const item = menu.querySelector<HTMLElement>(PlayButtonElement.tagName)!;

    expect(item.hasAttribute('aria-checked')).toBe(false);

    rightClick(player);
    await settle();
    item.click();

    expect(playback.play).toHaveBeenCalled();
    expect(menu.open).toBe(false);
  });

  it('activates once when the menu handles Enter', async () => {
    const { player, menu } = await createContextMenu(
      '<media-loop-button role="menuitemcheckbox">Loop</media-loop-button>'
    );
    const item = menu.querySelector<HTMLElement>(LoopButtonElement.tagName)!;

    rightClick(player);
    await settle();
    item.focus();
    item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));

    expect(playback.setLoop).toHaveBeenCalledTimes(1);
  });

  it('warns in development when it has no menu item role', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await createContextMenu('<media-loop-button>Loop</media-loop-button>');
    await nextFrame();

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('[menu] A button in a menu needs role="menuitem"'),
      expect.any(HTMLElement)
    );
  });
});

describe('VideoJsVersionElement', () => {
  it('renders the player version', async () => {
    const { menu } = await createContextMenu(
      '<a href="https://videojs.org/" role="menuitem">Video.js <media-videojs-version></media-videojs-version></a>'
    );

    expect(menu.querySelector(VideoJsVersionElement.tagName)!.textContent).toBe(VERSION);
  });
});

describe('links in a context menu', () => {
  const link = '<a href="https://videojs.org/" target="_blank" rel="noopener" role="menuitem">Video.js</a>';

  it('joins the menu as an item and closes it when followed', async () => {
    const { player, menu } = await createContextMenu(link);
    const anchor = menu.querySelector('a')!;
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });

    expect(anchor.hasAttribute('data-item')).toBe(true);
    expect(anchor.tabIndex).toBe(-1);

    rightClick(player);
    await settle();
    anchor.addEventListener('click', (click) => click.preventDefault(), { once: true });
    anchor.dispatchEvent(event);

    expect(menu.open).toBe(false);
  });

  it('warns in development when a link has no menu item role', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await createContextMenu('<a href="https://videojs.org/">Video.js</a>');
    await nextFrame();

    expect(warn).toHaveBeenCalledWith(
      '[menu] A link in a menu needs role="menuitem", or role="menuitemcheckbox" for a toggle, found no role.',
      expect.any(HTMLElement)
    );
  });
});
