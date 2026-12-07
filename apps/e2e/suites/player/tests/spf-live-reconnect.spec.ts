import { expect, type Page, type Route, test } from '@playwright/test';

import { MEDIA } from '../../../shared/fixtures/resources';
import { SELECTORS } from '../../../shared/fixtures/selectors';
import { PlayerPage } from '../../../shared/page-objects/player';

/**
 * SPF live playback across a Mux encoder reconnect, replayed from recordings of real ones.
 *
 * With reconnect slate off, Mux marks the first segment after a reconnect with `EXT-X-DISCONTINUITY` and moves its PDT
 * forward by the outage length, while the media timestamps carry on from before the outage. Each recording is a VOD
 * asset of a live stream that went through one such reconnect. The suite serves it to the live pages as a live stream:
 * its real media playlists, cut to a {@link WINDOW_SEGMENTS}-segment window that slides one segment per segment
 * duration, with the media sequence and discontinuity sequence a live server would give them. The window starts with
 * the reconnect one segment before its live edge.
 *
 * The timeline, seekable range, and playhead must hold once the pre-reconnect segments scroll out of the window, when
 * only post-reconnect PDTs remain to place by.
 */

const RECORDINGS = [
  { name: 'TS', playbackId: 'qAV01Zn27UnA02Zmbfrw01UCdxIYc6zaOfUCCXfPSXiacI', outage: 23.322 },
  { name: 'CMAF with demuxed audio', playbackId: 'JxJ2p00kftX01W02toU01w77V9RrZ4ThbvZUhMmHcdaezmA', outage: 26.62 },
];
/** Both recordings mark this segment with `EXT-X-DISCONTINUITY`. */
const RECONNECT_SEGMENT = 19;
const SEGMENT_SECONDS = 4;
/** Segments per window: enough to start ahead of the reconnect (start sits 3 target durations back). */
const WINDOW_SEGMENTS = 4;
const FIRST_WINDOW = RECONNECT_SEGMENT + 2 - WINDOW_SEGMENTS;
/** Two reloads after the scroll-out: the first re-places the window, the second shows it held. */
const SETTLE_AFTER_SCROLL_OUT_MS = 2 * SEGMENT_SECONDS * 1000;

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

function isSegmentUri(line: string): boolean {
  return line !== '' && !line.startsWith('#');
}

/** The {@link WINDOW_SEGMENTS} segments from `first` of a VOD media playlist, as a live server would serve them. */
function liveWindow(vod: string, first: number): string {
  const lines = vod.split('\n').filter((line) => line !== '#EXT-X-ENDLIST' && !line.startsWith('#EXT-X-PLAYLIST-TYPE'));
  const bodyStart = lines.findIndex((line) => /^#(EXTINF|EXT-X-PROGRAM-DATE-TIME|EXT-X-DISCONTINUITY$)/.test(line));
  const segments: string[][] = [[]];

  for (const line of lines.slice(bodyStart)) {
    segments.at(-1)!.push(line);

    if (isSegmentUri(line)) segments.push([]);
  }

  const removedDiscontinuities = segments
    .slice(0, first)
    .filter((segment) => segment.includes('#EXT-X-DISCONTINUITY')).length;

  return [
    ...lines.slice(0, bodyStart),
    `#EXT-X-MEDIA-SEQUENCE:${first}`,
    `#EXT-X-DISCONTINUITY-SEQUENCE:${removedDiscontinuities}`,
    ...segments.slice(first, first + WINDOW_SEGMENTS).flat(),
  ].join('\n');
}

/**
 * Serve the recording in place of the page's live source, its media playlists as live windows on one clock, started by
 * the first media playlist request. Resolves the returned promise once a window without any pre-reconnect segment has
 * been served.
 */
async function routeRecording(page: Page, playbackId: string): Promise<{ scrolledOut: Promise<void> }> {
  let markScrolledOut!: () => void;
  const scrolledOut = new Promise<void>((resolve) => (markScrolledOut = resolve));

  let startedAt: number | undefined;

  await page.route(MEDIA.hlsLive.url, async (route: Route) => {
    const response = await route.fetch({ url: `https://stream.mux.com/${playbackId}.m3u8` });

    await route.fulfill({ response });
  });

  await page.route('**/rendition.m3u8*', async (route: Route) => {
    const response = await route.fetch();
    const vod = await response.text();

    startedAt ??= Date.now();

    const first = FIRST_WINDOW + Math.floor((Date.now() - startedAt) / (SEGMENT_SECONDS * 1000));

    if (first >= RECONNECT_SEGMENT) markScrolledOut();

    await route.fulfill({ response, body: liveWindow(vod, first) });
  });

  return { scrolledOut };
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

/**
 * The largest step `key` takes between two samples and holds into the next. WebKit's `seekable` can read a different
 * range for a single sample, then come back; a timeline that moved stays moved.
 */
function largestLastingStep(samples: Sample[], key: keyof Sample): number {
  let largest = 0;

  for (let i = 1; i < samples.length - 1; i++) {
    const step = Math.abs(samples[i]![key] - samples[i - 1]![key]);
    const held = Math.abs(samples[i + 1]![key] - samples[i - 1]![key]);

    largest = Math.max(largest, Math.min(step, held));
  }

  return largest;
}

for (const { name, path } of PAGES) {
  test.describe(`SPF ${name} live across a recorded encoder reconnect`, () => {
    for (const recording of RECORDINGS) {
      test(`keeps the timeline, seekable range, and playhead steady (${recording.name})`, async ({ page }) => {
        test.setTimeout(60_000);

        const { scrolledOut } = await routeRecording(page, recording.playbackId);
        const player = new PlayerPage(page);

        await page.goto(path);
        await player.waitForMediaReady();
        await player.playMedia();
        await page.evaluate(startSampling, SELECTORS.media);

        await scrolledOut;
        await page.waitForTimeout(SETTLE_AFTER_SCROLL_OUT_MS);

        const samples = await page.evaluate(() => window.__liveSamples ?? []);

        // A live reload can still be in flight; it no longer matters.
        await page.unrouteAll({ behavior: 'ignoreErrors' });

        const first = samples[0]!;
        const last = samples.at(-1)!;
        // Well under the outage. `seekableStart` isn't checked this way: `seekable` spans the back buffer too, and
        // eviction can drop several segments from it at once.
        const maxStep = recording.outage / 2;

        // The settle wait alone takes 32 samples.
        expect(samples.length).toBeGreaterThan(24);
        // Neither the live edge nor the playhead jumps by the outage.
        expect(largestLastingStep(samples, 'seekableEnd')).toBeLessThan(maxStep);
        expect(largestLastingStep(samples, 'currentTime')).toBeLessThan(maxStep);
        // Playback kept going through the splice and after the scroll-out, at about real time.
        expect(last.currentTime - first.currentTime).toBeGreaterThan((samples.length * 0.25) / 2);
        // The playhead stays inside the window.
        expect(last.currentTime).toBeGreaterThanOrEqual(last.seekableStart);
        expect(last.currentTime).toBeLessThanOrEqual(last.seekableEnd);
      });
    }
  });
}
