import type { AnyPlayerStore, PlayerTarget } from '@videojs/core/dom';
import { qualityFeature, statsFeature } from '@videojs/core/dom';
import { ContextProvider } from '@videojs/element/context';
import { combine, createStore } from '@videojs/store';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { playerContext } from '../../../player/context';
import { StatsItemElement } from '../../stats/item';
import { StatsValueElement } from '../../stats/value';
import { UIElement } from '../../ui-element';
import { StatsPanelElement } from '../element';

class TestPlayerProviderElement extends UIElement {
  store = createStore<PlayerTarget>()(combine(statsFeature, qualityFeature));

  readonly #provider = new ContextProvider(this, { context: playerContext });

  override connectedCallback(): void {
    this.#provider.setValue(this.store as unknown as AnyPlayerStore);
    super.connectedCallback();
  }
}

for (const [name, element] of [
  ['test-stats-panel-player', TestPlayerProviderElement],
  [StatsPanelElement.tagName, StatsPanelElement],
  [StatsItemElement.tagName, StatsItemElement],
  [StatsValueElement.tagName, StatsValueElement],
] as const) {
  if (!customElements.get(name)) customElements.define(name, element);
}

/** Store notifications are coalesced and the first read loads its formatting, so poll rather than await one update. */
async function waitForAssertion(assertion: () => void): Promise<void> {
  await vi.waitFor(assertion, { timeout: 5000, interval: 16 });
}

async function setup() {
  const provider = document.createElement('test-stats-panel-player') as TestPlayerProviderElement;
  const panel = document.createElement(StatsPanelElement.tagName) as StatsPanelElement;
  const video = document.createElement('video');
  const readQuality = vi.fn(() => ({ totalVideoFrames: 0, droppedVideoFrames: 0, corruptedVideoFrames: 0 }));

  Object.defineProperty(video, 'currentSrc', { value: 'https://example.com/a.mp4' });
  Object.defineProperty(video, 'getVideoPlaybackQuality', { value: readQuality });
  panel.innerHTML =
    '<media-stats-item stat="url"><media-stats-value></media-stats-value></media-stats-item>' +
    '<media-stats-item stat="frames"><media-stats-value></media-stats-value></media-stats-item>';

  document.body.append(provider);
  provider.append(panel);
  provider.store.attach({ media: video, container: provider });
  await panel.updateComplete;

  const item = panel.querySelector<StatsItemElement>('media-stats-item')!;

  return { panel, store: provider.store, readQuality, item, value: item.querySelector('media-stats-value')! };
}

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('StatsPanelElement', () => {
  it('stays hidden, and reads nothing, until the stats open', async () => {
    const { panel, readQuality } = await setup();

    expect(panel.hidden).toBe(true);
    expect(panel.getAttribute('role')).toBe('group');
    expect(readQuality).not.toHaveBeenCalled();
  });

  it('provides the stats to its items while open, and forgets them when closed', async () => {
    const { panel, store, item, value } = await setup();

    store.state.setStatsOpen(true);

    await waitForAssertion(() => {
      expect(panel.hidden).toBe(false);
      expect(panel.hasAttribute('data-open')).toBe(true);
      expect(panel.getAttribute('aria-label')).toBe('Stats for nerds');
      expect(value.textContent).toBe('example.com/a.mp4');
    });

    store.state.setStatsOpen(false);

    await waitForAssertion(() => {
      expect(panel.hidden).toBe(true);
      expect(item.hidden).toBe(true);
    });
  });

  it('closes on Escape', async () => {
    const { panel, store } = await setup();

    store.state.setStatsOpen(true);
    await waitForAssertion(() => expect(panel.hidden).toBe(false));

    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(store.state.statsOpen).toBe(false);
  });

  it('refreshes every second while open', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });

    const { panel, store, readQuality: read } = await setup();

    store.state.setStatsOpen(true);
    await waitForAssertion(() => expect(panel.hidden).toBe(false));

    const before = read.mock.calls.length;

    await vi.advanceTimersByTimeAsync(3000);

    expect(read.mock.calls.length).toBeGreaterThanOrEqual(before + 2);
  });
});
