import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/dialog-top-layer.html');
});

for (const root of ['document', 'shadow root']) {
  test(`covers the viewport inside a transformed, clipping ancestor in a ${root}`, async ({ page }) => {
    if (root === 'shadow root') {
      await page.locator('.frame').evaluate((frame) => {
        const host = document.createElement('div');

        host.attachShadow({ mode: 'open' }).append(document.getElementById('dialog-styles')!, frame.cloneNode(true));
        frame.replaceWith(host);
      });
    }

    const backdrop = page.locator('media-dialog-backdrop');
    const popup = page.locator('media-dialog-popup');
    const parts = page.locator('media-dialog :popover-open');

    await page.getByRole('button', { name: 'Open' }).click();
    await expect(parts).toHaveCount(2);
    await expect(popup).toHaveAttribute('data-scope', 'document');

    const viewport = page.viewportSize()!;
    const box = (await popup.boundingBox())!;

    expect(await backdrop.boundingBox()).toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height });
    expect(box.x + box.width / 2).toBeCloseTo(viewport.width / 2, 0);
    expect(box.y + box.height / 2).toBeCloseTo(viewport.height / 2, 0);

    // Make the backdrop participate in hit testing so it would block the click if stacked above the popup.
    await backdrop.evaluate((el) => el.removeAttribute('inert'));
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(popup).toBeHidden();
    await expect(parts).toHaveCount(0);
  });
}

test('enters the top layer when an open dialog leaves player scope', async ({ page }) => {
  await page.locator('.frame').evaluate((frame) => {
    const player = document.createElement('video-player');
    const container = document.createElement('media-container');

    frame.before(player);
    player.append(container);
    container.append(frame);
  });

  const popup = page.locator('media-dialog-popup');

  await page.getByRole('button', { name: 'Open' }).click();
  await expect(popup).toHaveAttribute('data-scope', 'player');
  await expect(popup).not.toHaveAttribute('data-starting-style');

  // The last container registered with the player becomes its interaction root.
  await page.locator('video-player').evaluate((player) => player.append(document.createElement('media-container')));
  await expect(popup).toHaveAttribute('data-scope', 'document');
  await expect(page.locator('media-dialog :popover-open')).toHaveCount(2);
});

test('releases the page when opening the popup is cancelled', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Open' });

  await page.locator('media-dialog-popup').evaluate((popup) => {
    popup.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true });
  });

  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await expect(page.locator('media-dialog :popover-open')).toHaveCount(0);

  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('keeps a nested popover clickable on open and when a backdrop mounts', async ({ page }) => {
  const settings = page.getByRole('button', { name: 'Settings' });

  await settings.click();
  await page.getByRole('button', { name: 'Add backdrop' }).click();
  const backdrop = page.locator('.settings-backdrop:popover-open');

  await expect(backdrop).toBeVisible();
  expect(await backdrop.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize() });
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(settings).toBeFocused();
});
