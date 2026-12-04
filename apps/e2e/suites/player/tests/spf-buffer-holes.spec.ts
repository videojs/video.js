import { expect, type Page, type Route, test } from '@playwright/test';

import { readTimescale, shiftDecodeTime } from '../../../shared/fixtures/fmp4';
import { SELECTORS } from '../../../shared/fixtures/selectors';
import { PlayerPage } from '../../../shared/page-objects/player';

/**
 * SPF playback across a small permanent hole in the buffered media, the shape a live encoder reconnect leaves at its
 * splice. The suite opens a {@link HOLE_SECONDS} hole in a CMAF VOD stream by moving the `tfdt` decode time of every
 * segment from the {@link HOLE_SEGMENT}th on, in both audio and video. Chromium stalls at an audio hole of that size;
 * the Mux SPF Medias compose buffer-hole recovery to move past it.
 */

const HOLE_SECONDS = 0.033;
/** The stream's segments are 5 s long, so the hole opens at 10 s. */
const HOLE_SEGMENT = 2;
const HOLE_AT = 10;

const PAGES = [
  { name: 'mux-video', path: '/pages/html-mux-video-spf.html' },
  { name: 'mux-audio', path: '/pages/html-mux-audio-spf.html' },
];

function isSegmentUri(line: string): boolean {
  return line !== '' && !line.startsWith('#');
}

/**
 * Route the stream's media playlists to learn each segment's position and init, then route its chunks, moving the
 * decode time of every segment from {@link HOLE_SEGMENT} on forward by {@link HOLE_SECONDS}. Returns a count of the
 * segments moved.
 */
async function routeHole(page: Page): Promise<() => number> {
  const segmentIndex = new Map<string, number>();
  const initOf = new Map<string, string>();
  const timescales = new Map<string, number>();

  let shifted = 0;

  await page.route('**/rendition.m3u8*', async (route: Route) => {
    const response = await route.fetch();
    const text = await response.text();
    const init = /#EXT-X-MAP:URI="([^"]+)"/.exec(text)?.[1];

    text
      .split('\n')
      .filter(isSegmentUri)
      .forEach((url, index) => {
        segmentIndex.set(url, index);

        if (init) initOf.set(url, init);
      });

    if (init) timescales.set(init, Number.NaN);

    await route.fulfill({ response, body: text });
  });

  await page.route('**/v1/chunk/**', async (route: Route) => {
    const url = route.request().url();
    const isInit = timescales.has(url);
    const index = segmentIndex.get(url);
    const timescale = timescales.get(initOf.get(url) ?? '');
    const moves = index !== undefined && index >= HOLE_SEGMENT && timescale !== undefined && !Number.isNaN(timescale);

    // Segments left as they are skip the proxy: it is slow for full-size video.
    if (!isInit && !moves) {
      await route.continue();
      return;
    }

    const response = await route.fetch({ timeout: 30_000 });
    const body = await response.body();

    if (isInit) {
      timescales.set(url, readTimescale(body) ?? Number.NaN);
    } else {
      shiftDecodeTime(body, Math.round(HOLE_SECONDS * timescale!));
      shifted++;
    }

    await route.fulfill({ response, body });
  });

  return () => shifted;
}

/** Seek the underlying media element to `time` and start playback. */
async function playFrom(page: Page, time: number): Promise<void> {
  await page.evaluate(
    async ([selector, seekTo]) => {
      const host = document.querySelector<HTMLMediaElement>(selector);
      const media = host?.querySelector<HTMLMediaElement>('video, audio') ?? host;
      if (!media) throw new Error(`No media element matches ${selector}`);

      media.currentTime = seekTo;
      await media.play();
    },
    [SELECTORS.media, time] as const
  );
}

function readCurrentTime(page: Page): Promise<number> {
  return page.evaluate((selector) => {
    const host = document.querySelector<HTMLMediaElement>(selector);
    const media = host?.querySelector<HTMLMediaElement>('video, audio') ?? host;

    return media?.currentTime ?? Number.NaN;
  }, SELECTORS.media);
}

for (const { name, path } of PAGES) {
  test(`SPF ${name} plays through a small buffer hole`, async ({ page }) => {
    test.setTimeout(45_000);

    const shiftedSegments = await routeHole(page);
    const player = new PlayerPage(page);

    await page.goto(path);
    await player.waitForMediaReady();
    await playFrom(page, HOLE_AT - 2);

    await expect.poll(() => readCurrentTime(page), { timeout: 15_000 }).toBeGreaterThan(HOLE_AT + 1);
    expect(shiftedSegments()).toBeGreaterThan(0);

    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
}
