import type { AnyPlayerStore } from '@videojs/core/dom';
import { ContextProvider } from '@videojs/element/context';
import { createStore, flush } from '@videojs/store';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vite-plus/test';

import { playerContext } from '../../../player/context';
import { VERSION } from '../../../version';
import { UIElement } from '../../ui-element';
import { FeedbackButtonElement } from '../element';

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
  // SAFETY: the button reads only the playback, time, source, and error state, which this store holds or leaves unset.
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
defineElement(FeedbackButtonElement.tagName, FeedbackButtonElement);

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

function button(player: HTMLElement): FeedbackButtonElement {
  return player.querySelector(FeedbackButtonElement.tagName)!;
}

let open: MockInstance<typeof window.open>;

function openedParams(): Record<string, string> {
  const url = new URL(String(open.mock.lastCall?.[0]));

  expect(url.origin + url.pathname).toBe('https://videojs.org/feedback');

  return Object.fromEntries(new URLSearchParams(url.hash.slice(1)));
}

beforeEach(() => {
  open = vi.spyOn(window, 'open').mockReturnValue(null);
});

afterEach(() => {
  open.mockRestore();
  document.body.replaceChildren();
});

describe('FeedbackButtonElement', () => {
  it('opens the feedback form in a new tab with the player details', async () => {
    const player = await createPlayer(`<media-feedback-button>Send feedback</media-feedback-button>`);

    button(player).click();

    expect(open).toHaveBeenCalledWith(expect.any(String), '_blank', 'noopener,noreferrer');
    expect(openedParams()).toMatchObject({
      source: 'player',
      version: VERSION,
      platform: 'html',
      state: 'paused',
      time: '42',
      duration: '600',
      site: location.origin,
    });
  });

  it('describes the player as it is when pressed', async () => {
    const player = await createPlayer(`<media-feedback-button>Send feedback</media-feedback-button>`);

    player.testStore.state.update({ error: { code: 4, message: 'Not supported' }, currentTime: 90 });
    flush();
    button(player).click();

    expect(openedParams()).toMatchObject({ state: 'error', error: '4', time: '90' });
  });

  it('does nothing while disabled', async () => {
    const player = await createPlayer(`<media-feedback-button disabled>Send feedback</media-feedback-button>`);

    button(player).click();

    expect(open).not.toHaveBeenCalled();
    expect(button(player).getAttribute('aria-disabled')).toBe('true');
  });

  it('is named by its text as a menu item, and by its label elsewhere', async () => {
    const player = await createPlayer(`
      <media-feedback-button role="menuitem">Send feedback</media-feedback-button>
      <media-feedback-button></media-feedback-button>
    `);
    const [item, standalone] = player.querySelectorAll(FeedbackButtonElement.tagName);

    expect(item!.getAttribute('role')).toBe('menuitem');
    expect(item!.hasAttribute('aria-label')).toBe(false);
    expect(standalone!.getAttribute('role')).toBe('button');
    expect(standalone!.getAttribute('aria-label')).toBe('Send feedback');
  });
});
