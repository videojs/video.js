import { expect, type Page, type Route, test } from '@playwright/test';

import { SELECTORS } from '../../../shared/fixtures/selectors';
import { PlayerPage } from '../../../shared/page-objects/player';

/**
 * SPF live playback across a Mux encoder reconnect.
 *
 * With reconnect slate off, Mux marks the first segment after a reconnect with `EXT-X-DISCONTINUITY` and moves its PDT
 * forward by the outage length, while the media timestamps carry on from before the outage. A 24/7 stream can't
 * reconnect on demand, so this suite injects that shape into the real stream's media playlists: from one media sequence
 * onward, every PDT moves forward by {@link OUTAGE_SECONDS}, and the playlists carry the discontinuity tag and then the
 * bumped `EXT-X-DISCONTINUITY-SEQUENCE` as a real reconnect would. The media is untouched, so it is continuous across
 * the splice, as it is on Mux.
 *
 * The timeline, seekable range, and playhead must hold once the pre-reconnect segments scroll out of the window, when
 * only post-reconnect PDTs remain to place by. To get there in seconds rather than the stream's ~20 s window, the
 * playlists are trimmed to their last {@link WINDOW_SEGMENTS} segments and the reconnect lands inside the first window,
 * one segment before its live edge.
 */

const OUTAGE_SECONDS = 30;
/** Segments kept per playlist: enough to start ahead of the reconnect (start sits 3 target durations back). */
const WINDOW_SEGMENTS = 4;
/** Two 2 s reloads after the scroll-out: the first re-places the window, the second shows it held. */
const SETTLE_AFTER_SCROLL_OUT_MS = 4_000;
/**
 * Largest step any value may take between two samples 250 ms apart: well under the outage. Normal steps are smaller but
 * not always one segment, since `seekable` spans the back buffer too and eviction drops several segments at once.
 */
const MAX_STEP_SECONDS = OUTAGE_SECONDS / 2;

const PAGES = [
  { name: 'mux-video', path: '/pages/html-mux-video-spf-live.html' },
  { name: 'mux-audio', path: '/pages/html-mux-audio-spf-live.html' },
];

interface Sample {
  currentTime: number;
  seekableStart: number;
  seekableEnd: number;
}

declare global {
  interface Window {
    __liveSamples?: Sample[];
  }
}

interface Reconnect {
  /** Media sequence of the first post-reconnect segment, fixed from the first media playlist served. */
  sequence: number | undefined;
  /** Resolves once a media playlist without any pre-reconnect segment has been served. */
  scrolledOut: Promise<void>;
}

function isSegmentUri(line: string): boolean {
  return line !== '' && !line.startsWith('#');
}

/** Drop all but the last `keep` segments of a live media playlist, moving `EXT-X-MEDIA-SEQUENCE` with them. */
function trimWindow(text: string, keep: number): string {
  const lines = text.split('\n');
  const uriIndexes = lines.flatMap((line, index) => (isSegmentUri(line) ? [index] : []));
  const drop = uriIndexes.length - keep;
  if (drop <= 0) return text;

  const firstSegmentLine = lines.findIndex((line) => /^#(EXTINF|EXT-X-PROGRAM-DATE-TIME|EXT-X-PART:)/.test(line));
  const header = lines
    .slice(0, firstSegmentLine)
    .map((line) =>
      line.startsWith('#EXT-X-MEDIA-SEQUENCE:')
        ? `#EXT-X-MEDIA-SEQUENCE:${Number(line.slice('#EXT-X-MEDIA-SEQUENCE:'.length)) + drop}`
        : line
    );

  return [...header, ...lines.slice(uriIndexes[drop - 1]! + 1)].join('\n');
}

/** Rewrite one live media playlist so that `sequence` onward reads as the far side of an encoder reconnect. */
function injectReconnect(text: string, sequence: number): string {
  const lines = text.split('\n');
  const firstSequence = Number(lines.find((line) => line.startsWith('#EXT-X-MEDIA-SEQUENCE:'))?.split(':')[1]);
  const out: string[] = [];

  let segmentSequence = firstSequence;

  for (const line of lines) {
    if (line.startsWith('#EXT-X-MEDIA-SEQUENCE:')) {
      out.push(line);

      // Once the tagged segment has rolled off, the spec moves the count onto the sequence tag.
      if (firstSequence > sequence) out.push('#EXT-X-DISCONTINUITY-SEQUENCE:1');

      continue;
    }

    if (line.startsWith('#EXT-X-PROGRAM-DATE-TIME:') && segmentSequence >= sequence) {
      if (segmentSequence === sequence) out.push('#EXT-X-DISCONTINUITY');

      const date = new Date(Date.parse(line.slice('#EXT-X-PROGRAM-DATE-TIME:'.length)) + OUTAGE_SECONDS * 1000);

      out.push(`#EXT-X-PROGRAM-DATE-TIME:${date.toISOString()}`);
      continue;
    }

    out.push(line);

    if (isSegmentUri(line)) segmentSequence++;
  }

  return out.join('\n');
}

/** Route every media playlist of the stream through {@link trimWindow} and {@link injectReconnect}. */
async function routeReconnect(page: Page): Promise<Reconnect> {
  let markScrolledOut!: () => void;
  const reconnect: Reconnect = {
    sequence: undefined,
    scrolledOut: new Promise((resolve) => (markScrolledOut = resolve)),
  };

  await page.route('**/rendition.m3u8*', async (route: Route) => {
    const response = await route.fetch();
    const text = trimWindow(await response.text(), WINDOW_SEGMENTS);
    const firstSequence = Number(/#EXT-X-MEDIA-SEQUENCE:(\d+)/.exec(text)?.[1]);
    const segmentCount = text.split('\n').filter(isSegmentUri).length;

    // One segment before the first playlist's live edge: playback starts on
    // pre-reconnect media and plays through the splice.
    reconnect.sequence ??= firstSequence + segmentCount - 2;

    if (firstSequence > reconnect.sequence) markScrolledOut();

    await route.fulfill({ response, body: injectReconnect(text, reconnect.sequence) });
  });

  return reconnect;
}

/** Sample the media element every 250 ms into `window.__liveSamples`. */
function startSampling(selector: string): void {
  const host = document.querySelector<HTMLMediaElement>(selector);
  if (!host) throw new Error(`No media element matches ${selector}`);

  const media = host.querySelector<HTMLMediaElement>('video, audio') ?? host;
  const samples: Sample[] = [];

  window.__liveSamples = samples;

  setInterval(() => {
    const { seekable } = media;
    if (seekable.length === 0) return;

    samples.push({
      currentTime: media.currentTime,
      seekableStart: seekable.start(0),
      seekableEnd: seekable.end(seekable.length - 1),
    });
  }, 250);
}

function largestStep(samples: Sample[], key: keyof Sample): number {
  let largest = 0;

  for (let i = 1; i < samples.length; i++) {
    largest = Math.max(largest, Math.abs(samples[i]![key] - samples[i - 1]![key]));
  }

  return largest;
}

for (const { name, path } of PAGES) {
  test.describe(`SPF ${name} live across an encoder reconnect`, () => {
    test('keeps the timeline, seekable range, and playhead steady after the pre-reconnect segments scroll out', async ({
      page,
    }) => {
      test.setTimeout(60_000);

      const reconnect = await routeReconnect(page);
      const player = new PlayerPage(page);

      await page.goto(path);
      await player.waitForMediaReady();
      await player.playMedia();
      await page.evaluate(startSampling, SELECTORS.media);

      await reconnect.scrolledOut;
      await page.waitForTimeout(SETTLE_AFTER_SCROLL_OUT_MS);

      const samples = await page.evaluate(() => window.__liveSamples ?? []);

      // A live reload can still be in flight; it no longer matters.
      await page.unrouteAll({ behavior: 'ignoreErrors' });

      const first = samples[0]!;
      const last = samples.at(-1)!;

      // The settle wait alone takes 16 samples.
      expect(samples.length).toBeGreaterThan(12);
      // Neither the seekable range nor the playhead jumps by the outage.
      expect(largestStep(samples, 'seekableEnd')).toBeLessThan(MAX_STEP_SECONDS);
      expect(largestStep(samples, 'seekableStart')).toBeLessThan(MAX_STEP_SECONDS);
      expect(largestStep(samples, 'currentTime')).toBeLessThan(MAX_STEP_SECONDS);
      // Playback kept going through the splice and after the scroll-out, at about real time.
      expect(last.currentTime - first.currentTime).toBeGreaterThan((samples.length * 0.25) / 2);
      // The playhead stays inside the window.
      expect(last.currentTime).toBeGreaterThanOrEqual(last.seekableStart);
      expect(last.currentTime).toBeLessThanOrEqual(last.seekableEnd);
    });
  });
}
