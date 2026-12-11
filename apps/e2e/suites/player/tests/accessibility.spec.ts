import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo, test } from '@playwright/test';

import { PlayerPage } from '../../../shared/page-objects/player';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

const PLAYER_PAGES = [
  { name: 'HTML video', path: '/pages/html-video-mp4.html' },
  { name: 'React video', path: '/pages/react-video-mp4.html' },
  { name: 'HTML audio', path: '/pages/html-audio-mp4.html' },
  { name: 'React audio', path: '/pages/react-audio-mp4.html' },
] as const;

const VIDEO_PAGES = PLAYER_PAGES.filter(({ name }) => name.endsWith('video'));

async function checkAccessibility(page: Page, testInfo: TestInfo, state: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

  await testInfo.attach(`axe-${state}`, {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });

  const violations = results.violations.map(({ id, impact, help, nodes }) => ({
    id,
    impact,
    help,
    targets: nodes.map(({ target }) => target),
  }));

  expect(violations, `${state} has automatically detectable accessibility violations`).toEqual([]);

  const brokenControls = await page.locator('[aria-controls]').evaluateAll((elements) =>
    elements.flatMap((element) => {
      const root = element.getRootNode() as Document | ShadowRoot;

      return (element.getAttribute('aria-controls') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .filter((id) => !root.getElementById(id))
        .map((id) => ({ id, element: element.outerHTML }));
    })
  );

  expect(brokenControls, `${state} has unresolved aria-controls references`).toEqual([]);
}

test.describe('Accessibility', () => {
  for (const entry of PLAYER_PAGES) {
    test(`${entry.name} initial state`, async ({ page }, testInfo) => {
      const player = new PlayerPage(page);

      await page.goto(entry.path);
      await player.waitForMediaReady();

      await checkAccessibility(page, testInfo, `${entry.name}-initial`);
    });
  }

  for (const entry of VIDEO_PAGES) {
    test(`${entry.name} settings menu`, async ({ page }, testInfo) => {
      const player = new PlayerPage(page);

      await page.goto(entry.path);
      await player.waitForMediaReady();
      await player.showControls();
      await player.settingsButton.click();
      await expect(player.settingsSpeedItem).toBeVisible();

      await checkAccessibility(page, testInfo, `${entry.name}-settings`);
    });

    test(`${entry.name} playback rate menu`, async ({ page }, testInfo) => {
      const player = new PlayerPage(page);

      await page.goto(entry.path);
      await player.waitForMediaReady();
      await player.openPlaybackRateSettings();

      await checkAccessibility(page, testInfo, `${entry.name}-playback-rate`);
    });

    // An experimental axe rule, so the WCAG tags above do not run it.
    test(`${entry.name} time toggle names contain the shown time`, async ({ page }) => {
      const player = new PlayerPage(page);

      await page.goto(entry.path);
      await player.waitForMediaReady();
      await player.showControls();

      for (const state of ['default', 'toggled']) {
        if (state === 'toggled') await player.timeToggle.click();

        const results = await new AxeBuilder({ page }).withRules(['label-content-name-mismatch']).analyze();
        const targets = results.violations.flatMap(({ nodes }) => nodes.map(({ target }) => target));
        const checked = [...results.passes, ...results.violations].flatMap(({ nodes }) => nodes);

        expect(checked.length, `${state} checked no labelled controls`).toBeGreaterThan(0);
        expect(targets, `${state} has names that omit their visible text`).toEqual([]);
      }
    });
  }
});
