// @vitest-environment node
import { getContainerRenderer } from '@astrojs/react/container-renderer';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { loadRenderers } from 'astro:container';
import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vite-plus/test';

import { getInstallationRouteSegment } from '@/utils/installation/routes';
import { parseInstallationSearchForRoute } from '@/utils/installation/url-state';

import ValueCards from '../ValueCards.astro';

describe('ValueCards', () => {
  it('opens the installer with the selected framework and project template', async () => {
    const container = await AstroContainer.create({ renderers: await loadRenderers([getContainerRenderer()]) });
    const { document } = parseHTML(await container.renderToString(ValueCards));
    const links = Array.from(document.querySelectorAll('a'));

    function selection(name: string) {
      const link = links.find((item) => item.textContent?.trim() === name);
      if (!link) throw new Error(`Missing ${name} link`);

      const url = new URL(link.href, 'https://videojs.org');
      const route = getInstallationRouteSegment(url.pathname);
      if (!route) throw new Error(`Expected ${name} to open the installer`);

      return parseInstallationSearchForRoute(route, url.search);
    }

    expect(selection('HTML').framework).toBe('html');
    expect(selection('Next.js')).toMatchObject({ framework: 'react', template: 'next' });
    expect(selection('Astro')).toMatchObject({ framework: 'react', template: 'astro' });
  });
});
