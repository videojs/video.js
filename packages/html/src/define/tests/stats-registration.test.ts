import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

const STATS_TAGS = [
  'media-stats-button',
  'media-stats-panel',
  'media-stats-item',
  'media-stats-label',
  'media-stats-value',
  'media-stats-graph',
  'media-stats-copy',
  'media-stats-diagnostics',
];

const ENTRIES = {
  'video/ui': () => import('../video/ui'),
  'video/neutral-ui': () => import('../video/neutral-ui'),
  'live-video/ui': () => import('../live-video/ui'),
  'live-video/neutral-ui': () => import('../live-video/neutral-ui'),
};

/**
 * Each ejected skin entry ships a stats panel, so it must register every part the panel holds. The real registry is
 * shared across imports, so each entry loads fresh against an empty stand-in registry that records what it defines.
 */
describe('stats panel registration', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  for (const [entry, load] of Object.entries(ENTRIES)) {
    it(`${entry} registers the stats panel and all its parts`, async () => {
      const registry = new Map<string, CustomElementConstructor>();

      vi.resetModules();
      vi.stubGlobal('customElements', {
        get: (tagName: string) => registry.get(tagName),
        define: (tagName: string, element: CustomElementConstructor) => void registry.set(tagName, element),
      });

      await load();

      expect([...registry.keys()]).toEqual(expect.arrayContaining(STATS_TAGS));
    });
  }
});
