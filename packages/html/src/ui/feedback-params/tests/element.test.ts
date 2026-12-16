import type { AnyPlayerStore } from '@videojs/core/dom';
import { ContextProvider } from '@videojs/element/context';
import { createStore, flush } from '@videojs/store';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { playerContext } from '../../../player/context';
import { VERSION } from '../../../version';
import { ContextMenuElement } from '../../context-menu/element';
import { MenuContentElement } from '../../menu/content';
import { UIElement } from '../../ui-element';
import { FeedbackParamsElement } from '../element';

interface TestState {
  paused: boolean;
  ended: boolean;
  started: boolean;
  waiting: boolean;
  currentTime: number;
  duration: number;
  seeking: boolean;
  error: { code: number; message: string } | null;
  update: (partial: Partial<TestState>) => void;
}

class TestPlayerElement extends UIElement {
  readonly testStore = createStore<unknown>()<TestState>({
    name: 'test',
    state: ({ set }) => ({
      paused: true,
      ended: false,
      started: true,
      waiting: false,
      currentTime: 42,
      duration: 600,
      seeking: false,
      error: null,
      update: (partial) => set(partial),
    }),
  });
  // SAFETY: the element reads only the playback, time, source, and error state, which this store holds or leaves unset.
  readonly store = this.testStore as unknown as AnyPlayerStore;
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

defineElement('test-feedback-player', TestPlayerElement);
defineElement(ContextMenuElement.tagName, ContextMenuElement);
defineElement(MenuContentElement.tagName, MenuContentElement);
defineElement(FeedbackParamsElement.tagName, FeedbackParamsElement);

const LINK = `
  <a href="https://videojs.org/feedback" target="_blank" rel="noopener" role="menuitem">
    Send feedback <media-feedback-params></media-feedback-params>
  </a>
`;

async function settle(): Promise<void> {
  await Promise.resolve();
  await new Promise((resolve) => requestAnimationFrame(resolve));
}

async function createPlayer(html: string): Promise<TestPlayerElement> {
  const player = new TestPlayerElement();

  player.innerHTML = html;
  document.body.append(player);
  await settle();

  return player;
}

function params(player: HTMLElement): Record<string, string> {
  return Object.fromEntries(new URL(player.querySelector('a')!.href).searchParams);
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('FeedbackParamsElement', () => {
  it('adds the player details to its link when the menu opens', async () => {
    const player = await createPlayer(
      `<media-context-menu><media-menu-content>${LINK}</media-menu-content></media-context-menu>`
    );
    const menu = player.querySelector<ContextMenuElement>(ContextMenuElement.tagName)!;

    expect(player.querySelector('a')!.getAttribute('href')).toBe('https://videojs.org/feedback');

    menu.openMenu();
    await settle();

    expect(params(player)).toMatchObject({
      source: 'player',
      version: VERSION,
      platform: 'html',
      state: 'paused',
      time: '42',
      duration: '600',
      site: location.origin,
    });
  });

  it('describes the player as it is each time the menu opens', async () => {
    const player = await createPlayer(
      `<media-context-menu><media-menu-content>${LINK}</media-menu-content></media-context-menu>`
    );
    const menu = player.querySelector<ContextMenuElement>(ContextMenuElement.tagName)!;

    menu.openMenu();
    await settle();
    menu.close();
    await settle();

    player.testStore.state.update({ error: { code: 4, message: 'Not supported' }, currentTime: 90 });
    flush();
    menu.openMenu();
    await settle();

    expect(params(player)).toMatchObject({ state: 'error', error: '4', errorMessage: 'Not supported', time: '90' });
  });

  it('refreshes the details when the link is hovered, focused, or followed', async () => {
    const player = await createPlayer(LINK);
    const link = player.querySelector('a')!;

    expect(link.getAttribute('href')).toBe('https://videojs.org/feedback');

    link.dispatchEvent(new PointerEvent('pointerenter'));
    expect(params(player)).toMatchObject({ source: 'player', platform: 'html', time: '42' });

    player.testStore.state.update({ currentTime: 50 });
    flush();
    link.dispatchEvent(new FocusEvent('focus'));
    expect(params(player)).toMatchObject({ time: '50' });

    player.testStore.state.update({ currentTime: 60 });
    flush();
    link.addEventListener('click', (event) => event.preventDefault());
    link.click();
    expect(params(player)).toMatchObject({ time: '60' });
  });
});
