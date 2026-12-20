// @vitest-environment node
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { loadRenderers } from 'astro:container';
import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vite-plus/test';

import GetStartedBanner from '../GetStartedBanner.astro';

describe('GetStartedBanner', () => {
  it('links the heading, description and arrow to the docs as one tab stop before hydration', async () => {
    const container = await AstroContainer.create({ renderers: await loadRenderers([getContainerRenderer()]) });
    const { document } = parseHTML(await container.renderToString(GetStartedBanner));
    const links = document.querySelectorAll('a[href]');
    const [link] = links;

    expect(links).toHaveLength(1);
    expect(link?.getAttribute('href')).toBe('/docs');
    expect(link?.querySelector('h2')).toBeTruthy();
    expect(link?.querySelector('p')).toBeTruthy();
    expect(link?.querySelector('svg')).toBeTruthy();
  });
});
