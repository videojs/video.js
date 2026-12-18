// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vite-plus/test';

import DocsPageLinks from '../DocsPageLinks.astro';

describe('DocsPageLinks', () => {
  it('passes only the docs path to feedback and suppresses the referrer', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(DocsPageLinks, {
      props: { filePath: 'site/src/content/docs/guides/installation/html.mdx' },
      request: new Request('https://videojs.org/docs/guides/installation/html?source-url=private'),
    });
    const { document } = parseHTML(html);
    const link = document.querySelector('a[href^="/feedback"]');

    expect(link?.getAttribute('href')).toBe('/feedback#page=%2Fdocs%2Fguides%2Finstallation%2Fhtml');
    expect(link?.matches('[rel~="noreferrer"]')).toBe(true);
    expect(link?.hasAttribute('data-astro-reload')).toBe(true);
    expect(link?.getAttribute('data-astro-prefetch')).toBe('false');
  });
});
