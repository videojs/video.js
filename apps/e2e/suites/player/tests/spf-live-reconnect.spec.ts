import { expect, type Page, type Route, test } from '@playwright/test';

import { SELECTORS } from '../../../shared/fixtures/selectors';
import { PlayerPage } from '../../../shared/page-objects/player';

/**
 * SPF live playback across an encoder reconnect (#9883).
 *
 * With reconnect slate off, Mux marks the first segment after a reconnect with `EXT-X-DISCONTINUITY` and moves its PDT
 * forward by the outage length, while the media timestamps carry on from before the outage. A 24/7 stream can't
 * reconnect on demand, so this suite injects that shape into the real stream's media playlists: from one media sequence
 * onward, every PDT moves forward by {@link OUTAGE_SECONDS}, and the playlists carry the discontinuity tag and then the
 * bumped `EXT-X-DISCONTINUITY-SEQUENCE` as a real reconnect would.
 *
 * Two shapes of media behind that playlist: untouched, so continuous across the splice as on Mux; and with every
 * post-reconnect segment's `tfdt` decode time moved forward by the outage too, as an encoder stamping wall-clock
 * timestamps would. SPF must place the second's media back onto the timeline with its own `timestampOffset`.
 *
 * The bug this guards against shows up once the pre-reconnect segments scroll out of the window: the timeline is
 * re-placed by the post-reconnect PDT, so the seekable range and the playhead jump by the outage length. To get there
 * in seconds rather than the stream's ~20 s window, the playlists are trimmed to their last {@link WINDOW_SEGMENTS}
 * segments and the reconnect lands inside the first window, one segment before its live edge.
 */

const OUTAGE_SECONDS = 30;
/** Segments kept per playlist: enough to start ahead of the reconnect (start sits 3 target durations back). */
const WINDOW_SEGMENTS = 4;
/** Two 2 s reloads after the scroll-out: the first re-places the window, the second shows it held. */
const SETTLE_AFTER_SCROLL_OUT_MS = 4_000;
/** Largest step either value may take between two samples 250 ms apart. Normal steps are ≤ one 2 s segment. */
const MAX_STEP_SECONDS = 5;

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
  /** Post-reconnect media segments served with their decode time moved forward. */
  shiftedSegments: number;
}

/** ISO-BMFF boxes directly inside `bytes[start, end)`. */
function* boxes(view: DataView, start: number, end: number): Generator<{ type: string; start: number; end: number }> {
  let offset = start;

  while (offset + 8 <= end) {
    const size = view.getUint32(offset);
    const type = String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset + offset + 4, 4));
    const boxEnd = size === 0 ? end : offset + size;

    if (size !== 0 && size < 8) return;

    yield { type, start: offset, end: boxEnd };
    offset = boxEnd;
  }
}

/** The `mdhd` timescale of the (single) track in an fMP4 init segment. */
function readTimescale(bytes: Buffer): number | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const containers = new Set(['moov', 'trak', 'mdia']);

  function find(start: number, end: number): number | undefined {
    for (const box of boxes(view, start, end)) {
      if (box.type === 'mdhd') return view.getUint32(box.start + (view.getUint8(box.start + 8) === 1 ? 28 : 20));

      if (containers.has(box.type)) {
        const timescale = find(box.start + 8, box.end);
        if (timescale !== undefined) return timescale;
      }
    }

    return undefined;
  }

  return find(0, bytes.length);
}

/** Move every `tfdt` decode time in an fMP4 media segment forward by `ticks`, in place. */
function shiftDecodeTime(bytes: Buffer, ticks: number): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  for (const moof of boxes(view, 0, bytes.length)) {
    if (moof.type !== 'moof') continue;

    for (const traf of boxes(view, moof.start + 8, moof.end)) {
      if (traf.type !== 'traf') continue;

      for (const tfdt of boxes(view, traf.start + 8, traf.end)) {
        if (tfdt.type !== 'tfdt') continue;

        const at = tfdt.start + 12;

        if (view.getUint8(tfdt.start + 8) === 1) {
          view.setBigUint64(at, view.getBigUint64(at) + BigInt(ticks));
        } else {
          view.setUint32(at, view.getUint32(at) + ticks);
        }
      }
    }
  }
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

/**
 * Route every media playlist of the stream through {@link trimWindow} and {@link injectReconnect}. With `mediaJumps`,
 * also route its media segments, moving the decode time of every segment from the reconnect on forward by the outage.
 */
async function routeReconnect(page: Page, { mediaJumps }: { mediaJumps: boolean }): Promise<Reconnect> {
  let markScrolledOut!: () => void;
  const reconnect: Reconnect = {
    sequence: undefined,
    scrolledOut: new Promise((resolve) => (markScrolledOut = resolve)),
    shiftedSegments: 0,
  };

  if (mediaJumps) {
    // Chunk URLs end in `<media sequence>.m4s`; a rendition's init shares its
    // directory, so the init's timescale is keyed by that directory.
    const timescales = new Map<string, number>();

    await page.route('**/v1/chunk/**', async (route: Route) => {
      const response = await route.fetch();
      const body = await response.body();
      const { pathname } = new URL(route.request().url());
      const directory = pathname.slice(0, pathname.lastIndexOf('/'));
      const sequence = Number(/\/(\d+)\.m4s$/.exec(pathname)?.[1]);
      const timescale = timescales.get(directory);

      if (!timescales.has(directory)) {
        const initTimescale = readTimescale(body);

        if (initTimescale !== undefined) timescales.set(directory, initTimescale);
      } else if (timescale !== undefined && reconnect.sequence !== undefined && sequence >= reconnect.sequence) {
        shiftDecodeTime(body, OUTAGE_SECONDS * timescale);
        reconnect.shiftedSegments++;
      }

      await route.fulfill({ response, body });
    });
  }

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

const MEDIA = [
  { media: 'continuous media', mediaJumps: false },
  { media: 'media timestamps that jump with the PDT', mediaJumps: true },
];

for (const { name, path } of PAGES) {
  test.describe(`SPF ${name} live across an encoder reconnect`, () => {
    for (const { media, mediaJumps } of MEDIA) {
      test(`keeps playback and the timeline steady through the scroll-out, with ${media}`, async ({ page }) => {
        test.setTimeout(60_000);

        const reconnect = await routeReconnect(page, { mediaJumps });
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
        const twoSecondsBefore = samples.at(-9)!;

        if (mediaJumps) expect(reconnect.shiftedSegments).toBeGreaterThan(0);

        expect(samples.length).toBeGreaterThan(20);
        // Neither the seekable range nor the playhead jumps by the outage.
        expect(largestStep(samples, 'seekableEnd')).toBeLessThan(MAX_STEP_SECONDS);
        expect(largestStep(samples, 'seekableStart')).toBeLessThan(MAX_STEP_SECONDS);
        expect(largestStep(samples, 'currentTime')).toBeLessThan(MAX_STEP_SECONDS);
        // Playback kept going through the splice and after the scroll-out, at about real time, and is still going.
        expect(last.currentTime - first.currentTime).toBeGreaterThan((samples.length * 0.25) / 2);
        expect(last.currentTime - twoSecondsBefore.currentTime).toBeGreaterThan(1);
        // The playhead stays inside the window.
        expect(last.currentTime).toBeGreaterThanOrEqual(last.seekableStart);
        expect(last.currentTime).toBeLessThanOrEqual(last.seekableEnd);
      });
    }
  });
}
