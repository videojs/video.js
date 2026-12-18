import type { AnyPlayerStore, PlayerTarget } from '@videojs/core/dom';
import { qualityFeature, statsFeature } from '@videojs/core/dom';
import { ContextProvider } from '@videojs/element/context';
import { combine, createStore } from '@videojs/store';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { playerContext } from '../../../player/context';
import { UIElement } from '../../ui-element';
import { StatsCopyElement } from '../copy';
import { StatsDiagnosticsElement } from '../diagnostics';
import { StatsElement } from '../element';
import { StatsGraphElement } from '../graph';
import { StatsItemElement } from '../item';
import { StatsLabelElement } from '../label';
import { StatsValueElement } from '../value';

class TestPlayerProviderElement extends UIElement {
  store = createStore<PlayerTarget>()(combine(statsFeature, qualityFeature));

  readonly #provider = new ContextProvider(this, { context: playerContext });

  override connectedCallback(): void {
    this.#provider.setValue(this.store as unknown as AnyPlayerStore);
    super.connectedCallback();
  }
}

for (const [name, element] of [
  ['test-stats-player', TestPlayerProviderElement],
  [StatsElement.tagName, StatsElement],
  [StatsItemElement.tagName, StatsItemElement],
  [StatsLabelElement.tagName, StatsLabelElement],
  [StatsValueElement.tagName, StatsValueElement],
  [StatsGraphElement.tagName, StatsGraphElement],
  [StatsCopyElement.tagName, StatsCopyElement],
  [StatsDiagnosticsElement.tagName, StatsDiagnosticsElement],
] as const) {
  if (!customElements.get(name)) customElements.define(name, element);
}

const ITEM =
  '<media-stats-label></media-stats-label><media-stats-value></media-stats-value>' +
  '<media-stats-graph></media-stats-graph><media-stats-copy></media-stats-copy>';

/** Store notifications are coalesced and the first read loads its formatting, so poll rather than await one update. */
async function waitForAssertion(assertion: () => void): Promise<void> {
  await vi.waitFor(assertion, { timeout: 5000, interval: 16 });
}

async function setup(
  stats: string[],
  { html = '', media = {} }: { html?: string; media?: Record<string, unknown> } = {}
) {
  const provider = document.createElement('test-stats-player') as TestPlayerProviderElement;
  const root = document.createElement(StatsElement.tagName) as StatsElement;
  const video = document.createElement('video');

  Object.defineProperty(video, 'currentSrc', { value: 'https://example.com/a.mp4?token=secret' });
  Object.defineProperty(video, 'buffered', { value: { length: 1, start: () => 0, end: () => 3 } });

  for (const [key, value] of Object.entries(media)) Object.defineProperty(video, key, { value });

  root.innerHTML = stats.map((stat) => `<media-stats-item stat="${stat}">${ITEM}</media-stats-item>`).join('') + html;

  document.body.append(provider);
  provider.append(root);
  provider.store.attach({ media: video, container: provider });
  await root.updateComplete;

  const item = (stat: string) => root.querySelector<StatsItemElement>(`media-stats-item[stat="${stat}"]`)!;

  return { root, item };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('StatsElement', () => {
  it('reads the stats while connected, shows each item its figure, and hides items it lacks', async () => {
    const { item } = await setup(['url', 'buffer', 'latency']);

    await waitForAssertion(() => {
      expect(item('url').querySelector('media-stats-label')?.textContent).toBe('Source');
      expect(item('url').querySelector('media-stats-value')?.textContent).toBe('example.com/a.mp4');
      expect(item('buffer').querySelector('media-stats-label')?.getAttribute('role')).toBe('term');
      expect(item('buffer').querySelector('media-stats-value')?.getAttribute('role')).toBe('definition');
    });

    expect(item('latency').hidden).toBe(true);
  });

  it('shows any other figure the media has by its property name', async () => {
    const { item } = await setup(['fragmentLoadTime'], { media: { fragmentLoadTime: 84 } });

    await waitForAssertion(() => {
      expect(item('fragmentLoadTime').hidden).toBe(false);
      expect(item('fragmentLoadTime').querySelector('media-stats-value')?.textContent).toBe('84');
    });
  });
});

describe('StatsItemElement', () => {
  it('keeps the label and value its parts hold without a stat', async () => {
    const { root } = await setup([], {
      html:
        '<media-stats-item id="app"><media-stats-label>Relay</media-stats-label>' +
        '<media-stats-value>relay.example.com</media-stats-value></media-stats-item>',
    });
    const app = root.querySelector<StatsItemElement>('#app')!;

    await app.updateComplete;

    expect(app.hidden).toBe(false);
    expect(app.querySelector('media-stats-label')?.textContent).toBe('Relay');
    expect(app.querySelector('media-stats-value')?.textContent).toBe('relay.example.com');
  });
});

describe('StatsDiagnosticsElement', () => {
  it('copies its item once per diagnostic the media reports, with a copy button where one asks for it', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => {}) }, configurable: true });

    const diagnostics = [
      { id: 'relay', label: 'Relay', value: 'relay.example.com', copy: true },
      { id: 'draft', label: 'Draft', value: '14' },
    ];
    const { root } = await setup([], {
      html: `<media-stats-diagnostics><media-stats-item>${ITEM}</media-stats-item></media-stats-diagnostics>`,
      media: { diagnostics },
    });
    const list = root.querySelector<StatsDiagnosticsElement>('media-stats-diagnostics')!;

    await waitForAssertion(() => {
      const items = [...list.querySelectorAll<StatsItemElement>('media-stats-item')];

      expect(list.hidden).toBe(false);
      expect(items.map((item) => item.getAttribute('stat'))).toEqual(['diagnostic:relay', 'diagnostic:draft']);
      expect(items.map((item) => item.querySelector('media-stats-value')?.textContent)).toEqual([
        'relay.example.com',
        '14',
      ]);
      expect(items.map((item) => item.querySelector<HTMLElement>('media-stats-copy')?.hidden)).toEqual([false, true]);
    });
  });

  it('stays hidden while the media reports none', async () => {
    const { root } = await setup(['url'], {
      html: `<media-stats-diagnostics><media-stats-item>${ITEM}</media-stats-item></media-stats-diagnostics>`,
    });

    await waitForAssertion(() =>
      expect(root.querySelector<StatsItemElement>('media-stats-item[stat="url"]')?.hidden).toBe(false)
    );

    expect(root.querySelector<StatsDiagnosticsElement>('media-stats-diagnostics')?.hidden).toBe(true);
  });
});

describe('StatsGraphElement', () => {
  it('draws its own line where the figure has a history, and hides where it has none', async () => {
    const { item } = await setup(['url', 'buffer']);

    await waitForAssertion(() => {
      const graph = item('buffer').querySelector<HTMLElement>('media-stats-graph')!;

      expect(graph.hidden).toBe(false);
      expect(graph.getAttribute('aria-hidden')).toBe('true');
      expect(graph.querySelector('polyline')).not.toBeNull();
    });

    expect(item('url').querySelector<StatsGraphElement>('media-stats-graph')?.hidden).toBe(true);
  });
});

describe('StatsCopyElement', () => {
  it('copies the full value, reads as copied for a moment, and hides where there is nothing to copy', async () => {
    const writeText = vi.fn(async () => {});

    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    const { item } = await setup(['url', 'buffer']);
    const copy = item('url').querySelector<StatsCopyElement>('media-stats-copy')!;

    await waitForAssertion(() => {
      expect(copy.hidden).toBe(false);
      expect(copy.getAttribute('role')).toBe('button');
      expect(copy.textContent).toBe('Copy');
    });

    expect(item('buffer').querySelector<StatsCopyElement>('media-stats-copy')?.hidden).toBe(true);

    copy.click();

    await waitForAssertion(() => {
      expect(writeText).toHaveBeenCalledWith('https://example.com/a.mp4?token=secret');
      expect(copy.textContent).toBe('Copied');
      expect(copy.hasAttribute('data-copied')).toBe(true);
    });
  });

  it('hides where the page has no clipboard to write to', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });

    const { item } = await setup(['url']);

    await waitForAssertion(() => expect(item('url').hidden).toBe(false));

    expect(item('url').querySelector<StatsCopyElement>('media-stats-copy')?.hidden).toBe(true);
  });
});
