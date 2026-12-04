import type { AnyPlayerStore } from '@videojs/core/dom';
import { ContextProvider } from '@videojs/element/context';
import type { MediaPlaybackState } from '@videojs/media';
import { createStore, flush } from '@videojs/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { playerContext } from '../../../player/context';
import { VERSION } from '../../../version';
import { MenuActionItemElement } from '../../menu/action-item';
import { MenuContentElement } from '../../menu/content';
import { MenuItemElement } from '../../menu/item';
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
defineElement(MenuActionItemElement.tagName, MenuActionItemElement);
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

describe('MenuActionItemElement', () => {
  it('renders a toggle as a checkbox item reflecting player state', async () => {
    const { menu } = await createContextMenu(
      '<media-menu-action-item action="toggleLoop">Loop</media-menu-action-item>'
    );
    const item = menu.querySelector(MenuActionItemElement.tagName)!;

    expect(item.getAttribute('role')).toBe('menuitemcheckbox');
    expect(item.getAttribute('aria-checked')).toBe('true');
    expect(item.hasAttribute('data-active')).toBe(true);
    expect(item.getAttribute('data-availability')).toBe('available');
  });

  it('runs a toggle and leaves the menu open', async () => {
    const { player, menu } = await createContextMenu(
      '<media-menu-action-item action="toggleLoop">Loop</media-menu-action-item>'
    );

    rightClick(player);
    menu.querySelector<HTMLElement>(MenuActionItemElement.tagName)!.click();

    expect(playback.setLoop).toHaveBeenCalledWith(false);
    expect(menu.open).toBe(true);
  });

  it('renders play/pause as a plain item that closes the menu', async () => {
    const { player, menu } = await createContextMenu(
      '<media-menu-action-item action="togglePaused">Play</media-menu-action-item>'
    );
    const item = menu.querySelector<HTMLElement>(MenuActionItemElement.tagName)!;

    expect(item.getAttribute('role')).toBe('menuitem');
    expect(item.hasAttribute('aria-checked')).toBe(false);

    rightClick(player);
    await settle();
    item.click();

    expect(playback.play).toHaveBeenCalled();
    expect(menu.open).toBe(false);
  });

  it('marks an action the player lacks as unsupported and ignores activation', async () => {
    const { player, menu } = await createContextMenu(
      '<media-menu-action-item action="toggleFullscreen">Fullscreen</media-menu-action-item>'
    );
    const item = menu.querySelector<HTMLElement>(MenuActionItemElement.tagName)!;

    expect(item.getAttribute('data-availability')).toBe('unsupported');
    expect(item.getAttribute('aria-disabled')).toBe('true');

    rightClick(player);
    item.click();

    expect(menu.open).toBe(true);
  });
});

describe('VideoJsVersionElement', () => {
  it('renders the player version', async () => {
    const { menu } = await createContextMenu(
      '<media-menu-item><media-videojs-version></media-videojs-version></media-menu-item>'
    );

    expect(menu.querySelector(VideoJsVersionElement.tagName)!.textContent).toBe(VERSION);
  });
});

describe('MenuItemElement', () => {
  const link = '<a href="https://videojs.org/" target="_blank" rel="noopener">Video.js</a>';

  it('follows a link it wraps and closes the menu when selected', async () => {
    const { player, menu } = await createContextMenu(`<media-menu-item>${link}</media-menu-item>`);
    const followed: HTMLAnchorElement[] = [];

    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      followed.push(this);
    });

    rightClick(player);
    await settle();
    menu.querySelector<HTMLElement>(MenuItemElement.tagName)!.click();

    expect(followed).toEqual([menu.querySelector('a')]);
    expect(menu.open).toBe(false);
  });

  it('leaves a click on the wrapped link to the browser', async () => {
    const { player, menu } = await createContextMenu(`<media-menu-item>${link}</media-menu-item>`);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });

    rightClick(player);
    await settle();
    menu.querySelector('a')!.addEventListener('click', (linkEvent) => linkEvent.preventDefault(), { once: true });
    menu.querySelector('a')!.dispatchEvent(event);

    expect(click).not.toHaveBeenCalled();
    expect(menu.open).toBe(false);
  });

  it('keeps the wrapped link out of the tab order', async () => {
    const { menu } = await createContextMenu(`<media-menu-item>${link}</media-menu-item>`);

    expect(menu.querySelector('a')!.tabIndex).toBe(-1);
  });

  it('still follows its link when select propagation is stopped without canceling it', async () => {
    const { player, menu } = await createContextMenu(`<media-menu-item>${link}</media-menu-item>`);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const item = menu.querySelector<HTMLElement>(MenuItemElement.tagName)!;

    item.addEventListener('select', (event) => event.stopPropagation());
    rightClick(player);
    await settle();
    item.click();

    expect(click).toHaveBeenCalledTimes(1);
    expect(menu.open).toBe(false);
  });

  it('does not follow its link when select is canceled', async () => {
    const { player, menu } = await createContextMenu(`<media-menu-item>${link}</media-menu-item>`);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const item = menu.querySelector<HTMLElement>(MenuItemElement.tagName)!;

    item.addEventListener('select', (event) => event.preventDefault());
    rightClick(player);
    item.click();

    expect(click).not.toHaveBeenCalled();
  });

  it('keeps a wrapped link from navigating while disabled', async () => {
    const { player, menu } = await createContextMenu(`<media-menu-item disabled>${link}</media-menu-item>`);
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });

    rightClick(player);
    await settle();
    menu.querySelector('a')!.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(menu.open).toBe(true);
  });
});
