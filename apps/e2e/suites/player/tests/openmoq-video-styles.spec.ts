import { expect, type Page, test } from '@playwright/test';

/**
 * The OpenMoQ surfaces against page CSS shaped like Tailwind v4's: layered utilities override the React canvas
 * defaults, and nothing a page sets on a surface shows the one the adapter hides. No relay: each test toggles `hidden`
 * on the surfaces as the adapter does once a catalog is ready. The page is `openmoq-video-styles.html`.
 */

type Props = Parameters<Window['openMoqVideoStyles']['render']>[0];

async function render(page: Page, props: Props): Promise<void> {
  await page.evaluate((value) => window.openMoqVideoStyles.render(value), props);
}

/** Puts the surfaces in the state the adapter leaves for a LOC catalog: the canvas shown, the video hidden. */
async function playOnCanvas(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.querySelector('video')!.hidden = true;
    document.querySelector('canvas')!.hidden = false;
  });
}

for (const order of ['page-first', 'page-last']) {
  test.describe(`OpenMoqVideo (React, ${order})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/openmoq-video-styles.html?order=${order}`);
    });

    test('the page CSS sits where the order asks', async ({ page }) => {
      await render(page, {});

      const pageLast = await page.evaluate(() => {
        const sheets = [...document.querySelectorAll('style')];
        const component = sheets.findIndex((style) => style.dataset.href === 'videojs-openmoq-video');
        const own = sheets.findIndex((style) => style.textContent!.includes('@layer base, components, utilities'));

        return own > component;
      });

      expect(pageLast).toBe(order === 'page-last');
    });

    test('layered utility classes override the canvas defaults', async ({ page }) => {
      await render(page, { className: 'w-80 h-45 rounded-lg object-cover object-top' });
      await playOnCanvas(page);

      const canvas = page.locator('canvas');

      await expect(canvas).toHaveCSS('width', '320px');
      await expect(canvas).toHaveCSS('height', '180px');
      await expect(canvas).toHaveCSS('border-radius', '8px');
      await expect(canvas).toHaveCSS('object-fit', 'cover');
      await expect(canvas).toHaveCSS('object-position', '50% 0%');
    });

    test('without a class the canvas fills its frame and contains its picture', async ({ page }) => {
      await render(page, {});
      await playOnCanvas(page);

      const canvas = page.locator('canvas');

      await expect(canvas).toHaveCSS('width', '400px');
      await expect(canvas).toHaveCSS('height', '225px');
      await expect(canvas).toHaveCSS('object-fit', 'contain');
      await expect(canvas).toHaveCSS('object-position', '50% 50%');
      await expect(canvas).toHaveCSS('vertical-align', 'top');
    });

    for (const { name, props } of [
      { name: 'a layered class', props: { className: 'block' } },
      { name: 'an inline style', props: { style: { display: 'block' } } },
      { name: 'an unlayered !important class', props: { className: 'important-block' } },
      { name: 'a layered !important class', props: { className: '!block' } },
    ]) {
      test(`a hidden surface stays hidden against ${name}`, async ({ page }) => {
        await render(page, props);

        await expect(page.locator('canvas')).toHaveCSS('display', 'none');
        await expect(page.locator('video')).toHaveCSS('display', 'block');

        await playOnCanvas(page);

        await expect(page.locator('video')).toHaveCSS('display', 'none');
        await expect(page.locator('canvas')).toHaveCSS('display', 'block');
      });
    }

    test('a style change while a surface is hidden keeps it hidden', async ({ page }) => {
      await render(page, { style: { display: 'block' } });
      await playOnCanvas(page);
      await render(page, { style: { display: 'flex' } });

      await expect(page.locator('video')).toHaveCSS('display', 'none');
      await expect(page.locator('canvas')).toHaveCSS('display', 'flex');

      await page.evaluate(() => {
        document.querySelector('video')!.hidden = false;
        document.querySelector('canvas')!.hidden = true;
      });

      await expect(page.locator('video')).toHaveCSS('display', 'flex');
      await expect(page.locator('canvas')).toHaveCSS('display', 'none');
    });
  });
}

test.describe('openmoq-video (HTML)', () => {
  test('an important ::part(canvas) display loses to the hidden rule of the template', async ({ page }) => {
    await page.goto('/openmoq-video-styles.html');
    await page.evaluate(() =>
      window.openMoqVideoStyles.renderElement('openmoq-video::part(canvas) { display: inline-block !important; }')
    );

    const canvas = page.locator('openmoq-video canvas');

    await expect(canvas).toHaveCSS('display', 'none');

    await canvas.evaluate((element: HTMLCanvasElement) => (element.hidden = false));

    await expect(canvas).toHaveCSS('display', 'inline-block');
  });
});
