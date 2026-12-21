import { expect, type Page, test } from '@playwright/test';

import { MEDIA } from '../../../shared/fixtures/resources';

/**
 * A root-relative `src` resolves against the page, like a native `<video src>`. The DASH fixture is served under the
 * page's own origin so the engines see a relative URL.
 */

const REMOTE = new URL(MEDIA.dash.url);
const PREFIX = '/same-origin-dash/';
const MANIFEST = REMOTE.pathname.split('/').pop()!;
const SRC = `${PREFIX}${MANIFEST}`;

/**
 * Proxy requests for the page origin's `PREFIX` to the remote DASH fixture. The route matches the origin, not a bare
 * path glob: an engine that drops the base turns `/same-origin-dash/x` into `http://same-origin-dash/x`, which a path
 * glob would also serve, hiding the bug.
 */
async function serveSameOrigin(page: Page, origin: string): Promise<void> {
  await page.route(
    (url) => url.origin === origin && url.pathname.startsWith(PREFIX),
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const remote = new URL(url.pathname.slice(PREFIX.length) + url.search, REMOTE);
      // Firefox lists the page's `Host` among the request headers, and the remote server rejects it.
      const headers = Object.fromEntries(Object.entries(request.headers()).filter(([name]) => name !== 'host'));
      const response = await route.fetch({ url: remote.href, headers });

      await route.fulfill({ response });
    }
  );
}

async function open(page: Page, media: string): Promise<void> {
  await page.goto(`/relative-source.html?media=${media}`);
  await page.locator(media).waitFor({ state: 'attached' });
}

async function waitForProgress(page: Page, media: string): Promise<void> {
  await page.waitForFunction(
    (selector) => (document.querySelector<HTMLMediaElement>(selector)?.currentTime ?? 0) > 0,
    media,
    { timeout: 20_000 }
  );
}

test.describe('relative source', () => {
  test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

  test('shaka-video plays it with CMCD in query mode', async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;

    await serveSameOrigin(page, origin);
    await open(page, 'shaka-video');

    const manifestRequest = page.waitForRequest((request) => new URL(request.url()).pathname.endsWith(`/${MANIFEST}`));

    await page.locator('shaka-video').evaluate((element, src) => {
      Object.assign(element, { source: { src, engine: { shaka: { cmcd: { enabled: true, useHeaders: false } } } } });
    }, SRC);

    const manifestURL = new URL((await manifestRequest).url());

    expect(manifestURL.searchParams.has('CMCD')).toBe(true);
    expect(manifestURL.origin).toBe(origin);
    await waitForProgress(page, 'shaka-video');
  });

  test('dash-video plays it without logging an error', async ({ page, baseURL }) => {
    const errors: string[] = [];

    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await serveSameOrigin(page, new URL(baseURL!).origin);
    await open(page, 'dash-video');

    await page.locator('dash-video').evaluate((element, src) => {
      Object.assign(element, { src });
    }, SRC);

    await waitForProgress(page, 'dash-video');

    expect(errors).toEqual([]);
  });
});
