import '@app/styles.css';
import '@videojs/html/video/player';
import '@videojs/html/live-video/player';
import '@videojs/html/video/skin';
import '@videojs/html/live-video/skin';
import '@videojs/html/media/mux-video/spf';
import { renderChapters } from '@app/shared/html/chapters';
import { loadVideoStylesheets } from '@app/shared/html/stylesheets';
import { getChapters, getPosterSrc, SOURCES, type SandboxSource, type SourceId } from '@app/shared/sources';

// Lunch-and-learn demo: one SPF-backed `<mux-video>`, a curated list of the content
// types it plays, and a panel showing what the engine is doing with each.
//
//   http://localhost:5173/spf-mux-demo/
//
// Live TS, DVR, and the live discontinuity need the demo encoder running:
// `apps/sandbox/scripts/spf-demo-live.sh` (see the README beside it).

const html = String.raw;

/** The standard-latency, no-slate reconnect-probe stream: MPEG-TS live that emits `EXT-X-DISCONTINUITY` on reconnect. */
const LIVE_TS_PLAYBACK_ID = 'QCe01PbRRQg3xgkJ4UGFVOAlFbqO9cO702A5AqodsGMYo';
const DVR_STORAGE_KEY = 'spf-mux-demo:dvr-playback-id';

interface DemoItem {
  id: string;
  title: string;
  /** What to point at while it plays. */
  note: string;
  sandbox?: SourceId;
  playbackId?: string;
  live?: boolean;
  /** Needs the demo encoder pushing to the live stream. */
  needsEncoder?: boolean;
}

interface DemoGroup {
  title: string;
  items: DemoItem[];
}

const GROUPS: DemoGroup[] = [
  {
    title: 'On demand',
    items: [
      {
        id: 'cmaf',
        title: 'CMAF / fMP4',
        sandbox: 'mux-source-cmaf',
        note: 'Premium-tier packaging: SPF appends fMP4 segments straight into MSE.',
      },
      {
        id: 'ts',
        title: 'MPEG-TS (transmuxed)',
        sandbox: 'mux-source-ts',
        note: 'Plus/basic-tier packaging. Watch the segment log: .ts in, transmuxed to fMP4 in the browser.',
      },
      {
        id: '4k',
        title: '4K ladder (ABR)',
        sandbox: 'hls-4k',
        note: '360p → 2160p. ABR climbs as bandwidth is measured; the cap respects the screen size.',
      },
      {
        id: 'chapters',
        title: 'Chapters + storyboard thumbnails',
        sandbox: 'mux-cosmic-dawn',
        note: 'Hover the time slider: thumbnails derived from the playback ID, chapter titles from VTT.',
      },
    ],
  },
  {
    title: 'Audio + text',
    items: [
      {
        id: 'multi-audio',
        title: 'Multi-language audio + subtitles',
        sandbox: 'hls-multi-audio',
        note: '7 audio languages and 13 WebVTT subtitle languages on one asset. Switch audio from settings, subtitles from CC; no reload.',
      },
      {
        id: 'audio-cmaf',
        title: 'Audio only (CMAF)',
        sandbox: 'hls-audio-only-cmaf',
        note: 'No video renditions at all; same element, same engine.',
      },
      {
        id: 'audio-ts',
        title: 'Audio only (MPEG-TS)',
        sandbox: 'hls-audio-only-ts',
        note: 'Raw ADTS/AAC in TS, transmuxed to fMP4 audio.',
      },
    ],
  },
  {
    title: 'Timeline',
    items: [
      {
        id: 'instant-clip',
        title: 'Instant clip (non-zero PTS)',
        sandbox: 'hls-instant-clip',
        note: 'Media timestamps start at ~60s; currentTime still starts at 0.',
      },
    ],
  },
  {
    title: 'Protected playback',
    items: [
      {
        id: 'signed',
        title: 'Signed playback',
        sandbox: 'mux-signed',
        note: 'Tokens on the playback, poster, and storyboard URLs, all from one `source` object.',
      },
      {
        id: 'drm',
        title: 'DRM (Mux token)',
        sandbox: 'mux-drm',
        note: 'Widevine on Chrome, FairPlay on Safari. License servers derived from `drm.token`.',
      },
      {
        id: 'drm-refused',
        title: 'DRM without a license',
        sandbox: 'hls-drm-unlicensed',
        note: 'Failing well: with no license config the protected renditions are refused with an error (and console copy pointing at the hls.js flavor), not a hang.',
      },
      {
        id: 'missing',
        title: 'Unknown playback ID',
        playbackId: 'DoesNotExist00demo00spf00muxvideo00playback',
        note: 'stream.mux.com answers 404 and the engine reports it (Error stat, console) instead of hanging.',
      },
    ],
  },
  {
    title: 'Live',
    items: [
      {
        id: 'live-ll',
        title: 'Live (CMAF, from an LL-HLS stream)',
        sandbox: 'hls-live',
        live: true,
        note: 'Always on. SPF doesn’t do LL-HLS parts yet, so it plays the same playlist as standard live (and says so in the console). Watch the playlist fetches tick.',
      },
      {
        id: 'live-ts',
        title: 'Standard live (MPEG-TS)',
        playbackId: LIVE_TS_PLAYBACK_ID,
        live: true,
        needsEncoder: true,
        note: 'Needs the demo encoder. Press Enter in its terminal to drop the connection: Mux inserts EXT-X-DISCONTINUITY on reconnect and playback keeps going.',
      },
      {
        id: 'dvr',
        title: 'DVR (live recording)',
        live: true,
        needsEncoder: true,
        note: 'The live stream’s recording, a growing EVENT playlist. Scrub back into the window. Paste its playback ID below.',
      },
    ],
  },
  {
    title: 'Discontinuities (recorded reconnects)',
    items: [
      {
        id: 'disc-ts-23',
        title: 'TS, 23s encoder outage',
        playbackId: 'qAV01Zn27UnA02Zmbfrw01UCdxIYc6zaOfUCCXfPSXiacI',
        note: 'One EXT-X-DISCONTINUITY where the encoder reconnected. Seek across it.',
      },
      {
        id: 'disc-ts-32',
        title: 'TS, 32s encoder outage',
        playbackId: 'hvT02HJ00MyK4J00QH7VxSJPxZjWZH6sQ0200e5Pc2u9vlqs',
        note: 'Same setup, a longer gap in wall-clock time; the media timeline stays continuous.',
      },
      {
        id: 'disc-cmaf',
        title: 'CMAF premium, demuxed audio, 27s outage',
        playbackId: 'JxJ2p00kftX01W02toU01w77V9RrZ4ThbvZUhMmHcdaezmA',
        note: 'The tag lands in both the audio and video playlists at the same segment.',
      },
      {
        id: 'disc-slate',
        title: 'TS with slate (no tag)',
        playbackId: 'oT72a2GXqr3PaS6zOt4COZ5AMj5ElE02vwxRx00Wr95OY',
        note: 'With a reconnect slate Mux fills the gap instead of tagging it.',
      },
    ],
  },
];

const ITEMS = GROUPS.flatMap((group) => group.items);

// ---------------------------------------------------------------------------
// Layout

document.getElementById('root')!.innerHTML = html`
  <style>
    .demo-item[aria-current='true'] {
      background: rgb(255 255 255 / 0.1);
      border-color: rgb(250 204 21 / 0.8);
    }
    .demo-stat dt {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: rgb(163 163 163);
    }
    .demo-stat dd {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 14px;
    }
  </style>
  <div class="grid min-h-screen grid-cols-[320px_1fr]">
    <nav class="overflow-y-auto border-r border-white/10 p-4" aria-label="Content types">
      <h1 class="mb-1 text-lg font-semibold">SPF-backed &lt;mux-video&gt;</h1>
      <p class="mb-4 text-xs text-neutral-400">
        <code>@videojs/html/media/mux-video/spf</code> · PageUp / PageDown or [ ] to step
      </p>
      <button
        id="hood-toggle"
        type="button"
        class="w-full rounded border border-white/20 px-2 py-1.5 text-left text-sm hover:bg-white/5"
      >
        Under the hood <span class="text-xs text-neutral-400">(u)</span>
      </button>
      <div id="groups"></div>
      <label class="mt-4 block text-xs text-neutral-400">
        DVR playback ID (the live stream’s recording asset)
        <input
          id="dvr-input"
          class="mt-1 w-full rounded border border-white/20 bg-black/40 px-2 py-1 font-mono text-xs text-neutral-100"
          placeholder="printed by spf-demo-live.sh"
        />
      </label>
    </nav>
    <main id="hood" class="min-w-0 p-6" hidden></main>
    <main id="playback" class="flex min-w-0 flex-col gap-4 p-6">
      <header>
        <h2 id="title" class="text-2xl font-semibold"></h2>
        <p id="note" class="mt-1 max-w-4xl text-neutral-300"></p>
      </header>
      <div id="stage" class="w-full max-w-5xl"></div>
      <dl id="stats" class="grid max-w-5xl grid-cols-4 gap-x-6 gap-y-3 rounded-lg bg-white/5 p-4"></dl>
      <section class="max-w-5xl">
        <h3 class="mb-1 text-xs tracking-wider text-neutral-400 uppercase">Requests</h3>
        <ol id="log" class="h-40 overflow-y-auto rounded-lg bg-black/40 p-2 font-mono text-xs text-neutral-300"></ol>
      </section>
    </main>
  </div>
`;

const groupsEl = document.getElementById('groups')!;
const stageEl = document.getElementById('stage')!;
const titleEl = document.getElementById('title')!;
const noteEl = document.getElementById('note')!;
const statsEl = document.getElementById('stats')!;
const logEl = document.getElementById('log')!;
const dvrInput = document.querySelector<HTMLInputElement>('#dvr-input')!;

groupsEl.innerHTML = GROUPS.map(
  (group) => html`
    <h2 class="mt-4 mb-1 text-xs font-semibold tracking-wider text-neutral-400 uppercase">${group.title}</h2>
    <ul class="flex flex-col gap-1">
      ${group.items
        .map(
          (item) => html`
            <li>
              <button
                type="button"
                class="demo-item w-full rounded border border-transparent px-2 py-1.5 text-left text-sm hover:bg-white/5"
                data-id="${item.id}"
              >
                ${item.title}${item.needsEncoder ? ' <span class="text-xs text-amber-400">● encoder</span>' : ''}
              </button>
            </li>
          `
        )
        .join('')}
    </ul>
  `
).join('');

// ---------------------------------------------------------------------------
// Sources

const params = new URLSearchParams(location.search);
const dvrFromUrl = params.get('dvr');

if (dvrFromUrl) localStorage.setItem(DVR_STORAGE_KEY, dvrFromUrl);

dvrInput.value = localStorage.getItem(DVR_STORAGE_KEY) ?? '';

dvrInput.addEventListener('change', () => {
  localStorage.setItem(DVR_STORAGE_KEY, dvrInput.value.trim());

  if (current?.id === 'dvr') select('dvr');
});

function playbackIdFor(item: DemoItem): string | undefined {
  if (item.id === 'dvr') return dvrInput.value.trim() || undefined;

  return item.playbackId;
}

/** What to assign to `<mux-video>.source`, or `undefined` when the item has nothing to play yet. */
function sourceFor(item: DemoItem): SandboxSource['source'] | undefined {
  if (item.sandbox) {
    const entry = SOURCES[item.sandbox];

    return entry.source ?? (entry.url !== undefined ? { src: entry.url } : undefined);
  }

  const playbackId = playbackIdFor(item);

  return playbackId ? { playbackId } : undefined;
}

function posterFor(item: DemoItem): string | undefined {
  if (item.live) return undefined;

  if (item.sandbox) return getPosterSrc(item.sandbox);

  return item.playbackId ? `https://image.mux.com/${item.playbackId}/thumbnail.webp` : undefined;
}

// ---------------------------------------------------------------------------
// Player

type MuxVideoElement = HTMLElement & {
  source: unknown;
  readonly engineName?: string;
  readonly streamType?: string;
  readonly videoRenditions?: Iterable<{
    width?: number;
    height?: number;
    bitrate?: number;
    codec?: string;
    selected: boolean;
    active?: boolean;
  }> & { length: number };
  readonly audioTracks?: Iterable<{ label: string; language: string; enabled: boolean }> & { length: number };
  readonly error: { code: number; message: string } | null;
  readonly readyState: number;
  readonly currentTime: number;
  readonly duration: number;
  readonly buffered: TimeRanges;
  readonly seekable: TimeRanges;
  readonly videoWidth: number;
  readonly videoHeight: number;
  play(): Promise<void>;
  pause(): void;
};

let current: DemoItem | undefined;
let media: MuxVideoElement | null = null;
let errorText = '';

async function select(id: string): Promise<void> {
  const item = ITEMS.find((candidate) => candidate.id === id) ?? ITEMS[0]!;

  current = item;
  errorText = '';
  history.replaceState(null, '', `${location.pathname}${location.search}#${item.id}`);

  for (const button of groupsEl.querySelectorAll<HTMLButtonElement>('.demo-item')) {
    button.setAttribute('aria-current', String(button.dataset.id === item.id));
  }

  groupsEl.querySelector(`[data-id="${item.id}"]`)?.scrollIntoView({ block: 'nearest' });

  titleEl.textContent = item.title;
  noteEl.textContent = item.note;
  logEl.replaceChildren();
  resetRequestStats();

  const live = Boolean(item.live);

  await loadVideoStylesheets('default', live);

  if (current !== item) return;

  const playerTag = live ? 'live-video-player' : 'video-player';
  const skinTag = live ? 'live-video-skin' : 'video-skin';
  const poster = posterFor(item);
  const chapters = item.sandbox ? renderChapters(getChapters(item.sandbox)) : '';

  stageEl.innerHTML = html`
    <${playerTag}${poster ? ` poster="${poster}"` : ''}>
      <${skinTag} class="block w-full">
        <mux-video playsinline crossorigin>${chapters}</mux-video>
      </${skinTag}>
    </${playerTag}>
  `;

  media = stageEl.querySelector<MuxVideoElement>('mux-video');
  const source = sourceFor(item);

  if (!media) return;

  if (!source) {
    errorText = item.id === 'dvr' ? 'Paste the DVR playback ID in the sidebar.' : 'No source.';
    return;
  }

  media.addEventListener('error', () => {
    const error = media?.error;

    errorText = error ? `${error.code}${error.message ? `: ${error.message}` : ''}` : 'error';
  });

  media.source = source;
  // Clicking the item is the user gesture, so this usually plays with sound.
  media.play().catch(() => {});
}

groupsEl.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;

  const button = event.target.closest<HTMLButtonElement>('.demo-item');

  if (button?.dataset.id) select(button.dataset.id);
});

document.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement) return;

  const step = event.key === 'PageDown' || event.key === ']' ? 1 : event.key === 'PageUp' || event.key === '[' ? -1 : 0;
  if (!step) return;

  event.preventDefault();
  const index = current ? ITEMS.indexOf(current) : -1;

  select(ITEMS[(index + step + ITEMS.length) % ITEMS.length]!.id);
});

// ---------------------------------------------------------------------------
// Requests: what the engine fetches, read from Resource Timing

interface RequestStats {
  playlists: number;
  segments: Record<string, number>;
}

let requests: RequestStats;

function resetRequestStats(): void {
  requests = { playlists: 0, segments: {} };
}

resetRequestStats();

const MEDIA_HOSTS = /mux\.com|edgemv|apple\.com|googleapis|ezdrm/;

function kindOf(url: URL): string | undefined {
  if (url.pathname.endsWith('.m3u8')) return 'm3u8';

  const ext = url.pathname.match(/\.(ts|m4s|mp4|aac|vtt|webvtt|m4a|cmfv|cmfa)$/)?.[1];
  if (ext) return ext;

  if (url.hostname.startsWith('license.')) return 'license';

  return undefined;
}

new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    if (!(entry instanceof PerformanceResourceTiming)) continue;

    let url: URL;

    try {
      url = new URL(entry.name);
    } catch {
      continue;
    }

    if (!MEDIA_HOSTS.test(url.hostname)) continue;

    const kind = kindOf(url);
    if (!kind) continue;

    const size = entry.encodedBodySize || entry.transferSize;

    if (kind === 'm3u8') requests.playlists++;
    else if (kind !== 'license') {
      requests.segments[kind] = (requests.segments[kind] ?? 0) + 1;
    }

    const line = document.createElement('li');
    const name = url.pathname.split('/').pop() ?? url.pathname;

    line.textContent = `${kind.padEnd(7)} ${String(Math.round(entry.duration)).padStart(5)}ms ${size ? `${(size / 1024).toFixed(0).padStart(6)}KB` : '       '}  ${url.hostname}/…/${name}`;
    logEl.append(line);

    while (logEl.childElementCount > 200) logEl.firstElementChild?.remove();

    logEl.scrollTop = logEl.scrollHeight;
  }
}).observe({ type: 'resource', buffered: false });

// ---------------------------------------------------------------------------
// Stats

function bufferAhead(el: MuxVideoElement): number {
  const { buffered, currentTime } = el;

  for (let i = 0; i < buffered.length; i++) {
    if (buffered.start(i) <= currentTime + 0.1 && currentTime <= buffered.end(i)) return buffered.end(i) - currentTime;
  }

  return 0;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return '∞';

  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);

  return `${m}:${String(s).padStart(2, '0')}`;
}

function renditionText(el: MuxVideoElement): string {
  const renditions = [...(el.videoRenditions ?? [])];
  const active = renditions.find((r) => r.active) ?? renditions.find((r) => r.selected);
  const size = el.videoHeight
    ? `${el.videoWidth}×${el.videoHeight}`
    : active?.height
      ? `${active.width}×${active.height}`
      : '—';
  const bitrate = active?.bitrate ? ` @ ${(active.bitrate / 1e6).toFixed(1)} Mbps` : '';

  return `${size}${bitrate}`;
}

function stat(label: string, value: string, tone = ''): string {
  return html`<div class="demo-stat">
    <dt>${label}</dt>
    <dd class="${tone}">${value}</dd>
  </div>`;
}

function renderStats(): void {
  const el = media;

  if (!el) {
    statsEl.innerHTML = stat('Status', errorText || 'idle');
    return;
  }

  const renditions = el.videoRenditions;
  const codecs = [...new Set([...(renditions ?? [])].map((r) => r.codec?.split('.')[0]).filter(Boolean))].join(', ');
  const audio = [...(el.audioTracks ?? [])];
  const enabledAudio = audio.find((track) => track.enabled);
  const containers = Object.entries(requests.segments)
    .map(([kind, count]) => `${kind}×${count}`)
    .join(' ');
  const quality = el.shadowRoot?.querySelector('video')?.getVideoPlaybackQuality?.();
  const seekable = el.seekable.length
    ? `${formatTime(el.seekable.start(0))}–${formatTime(el.seekable.end(el.seekable.length - 1))}`
    : '—';

  statsEl.innerHTML = [
    stat('Engine', el.engineName ?? '—', el.engineName && el.engineName !== 'browser' ? 'text-emerald-400' : ''),
    stat('Stream type', el.streamType ?? '—'),
    stat('Segments', containers || '—'),
    stat('Playlist fetches', String(requests.playlists)),
    stat('Rendition', renditionText(el)),
    stat('Ladder', renditions?.length ? `${renditions.length} rungs${codecs ? ` (${codecs})` : ''}` : '—'),
    stat(
      'Audio',
      audio.length
        ? `${audio.length} track(s)${enabledAudio ? ` · ${enabledAudio.label || enabledAudio.language}` : ''}`
        : '—'
    ),
    stat('Dropped frames', quality ? `${quality.droppedVideoFrames} / ${quality.totalVideoFrames}` : '—'),
    stat('Time', `${formatTime(el.currentTime)} / ${formatTime(el.duration)}`),
    stat('Seekable', seekable),
    stat('Buffer ahead', `${bufferAhead(el).toFixed(1)}s`),
    stat('Error', errorText || 'none', errorText ? 'text-red-400' : 'text-neutral-500'),
  ].join('');
}

// ---------------------------------------------------------------------------
// Under the hood
//
// Sizes: every dependency bundled, minified, gzipped, `__DEV__` off. Re-measure with
// `node apps/sandbox/scripts/spf-demo-size.mjs` (from packages/html).

const SIZES_MEASURED = 'main @ 238a39b94, 2026-12-09';

const ELEMENT_SIZES = [
  { label: '<mux-video> (SPF)', kb: 53.6, tone: 'bg-emerald-400' },
  { label: '<mux-video> (hls.js)', kb: 200.4, tone: 'bg-neutral-500' },
  { label: 'hls.js on its own', kb: 180.5, tone: 'bg-neutral-700' },
];

/** Bytes saved by leaving one feature out of the Mux engine. Features share code, so these don't sum to the total. */
const FEATURE_COSTS: [name: string, bytes: number][] = [
  ['mpegTsTransmuxFeature', 4811],
  ['textTracksFeature', 1845],
  ['drmFeature', 1731],
  ['airPlayFairPlayFeature', 1549],
  ['mediaSourceFeature', 1264],
  ['chaptersFeature', 897],
  ['liveFeature', 872],
  ['airPlayFeature', 761],
  ['monitorPlayerSizeFeature', 575],
  ['shiftTextTimestampsFeature', 499],
  ['initialLoadFeature', 336],
  ['multiCdnFeature', 334],
  ['endStallRecoveryFeature', 276],
];

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
const maxElement = Math.max(...ELEMENT_SIZES.map((size) => size.kb));

document.getElementById('hood')!.innerHTML = html`
  <div class="flex max-w-5xl flex-col gap-8">
    <section>
      <h2 class="text-2xl font-semibold">Size: what a page pays for the media element</h2>
      <p class="mt-1 text-sm text-neutral-400">Gzipped, all dependencies included · ${SIZES_MEASURED}</p>
      <div class="mt-4 flex flex-col gap-2">
        ${ELEMENT_SIZES.map(
          (size) => html`
            <div class="grid grid-cols-[200px_1fr_80px] items-center gap-3">
              <span class="font-mono text-sm">${size.label.replace(/</g, '&lt;')}</span>
              <span class="${size.tone} h-6 rounded" style="width: ${(size.kb / maxElement) * 100}%"></span>
              <span class="text-right font-mono text-sm">${size.kb} KB</span>
            </div>
          `
        ).join('')}
      </div>
      <p class="mt-3 text-neutral-300">
        About <strong>73% smaller</strong>. The whole SPF engine Mux composes is 37.7 KB; the rest is the custom
        element, Mux URL derivation, and shared media plumbing.
      </p>
    </section>

    <section class="grid grid-cols-2 gap-8">
      <div>
        <h2 class="text-xl font-semibold">The engine is a list of features</h2>
        <p class="mt-1 text-sm text-neutral-300">
          Mux's engine is the generic HLS engine plus one line. Removing MPEG-TS when Mux stops serving it is a one-line
          change, and the code goes with it.
        </p>
        <pre class="mt-3 overflow-x-auto rounded-lg bg-black/50 p-3 text-xs leading-5"><code>export const features = [
  initialLoadFeature,
  hlsLoadingFeature,
  multiCdnFeature,
  …
  liveFeature,
  endStallRecoveryFeature,
  chaptersFeature,
<span class="text-amber-300">  mpegTsTransmuxFeature, // +4.9 KB</span>
] as const;</code></pre>
        <p class="mt-2 text-xs text-neutral-400">
          packages/spf/src/playback/engines/hls-video-mpeg-ts.ts · engine with TS 37.7 KB, without 32.8 KB
        </p>
      </div>
      <div>
        <h2 class="text-xl font-semibold">What each feature costs</h2>
        <p class="mt-1 text-sm text-neutral-400">Bytes saved by leaving it out (features share code)</p>
        <ol class="mt-3 flex flex-col gap-1">
          ${FEATURE_COSTS.map(
            ([name, bytes]) => html`
              <li class="grid grid-cols-[200px_1fr_64px] items-center gap-2 text-xs">
                <span class="${name === 'mpegTsTransmuxFeature' ? 'text-amber-300' : ''} font-mono">${name}</span>
                <span
                  class="${name === 'mpegTsTransmuxFeature' ? 'bg-amber-300' : 'bg-sky-500'} h-3 rounded"
                  style="width: ${(bytes / FEATURE_COSTS[0]![1]) * 100}%"
                ></span>
                <span class="text-right font-mono">${kb(bytes)}</span>
              </li>
            `
          ).join('')}
        </ol>
      </div>
    </section>

    <section>
      <h2 class="text-xl font-semibold">What Mux Video lets us assume</h2>
      <p class="mt-1 text-sm text-neutral-400">
        Mux packages every asset just in time from one pipeline, so its output follows the same conventions every time.
        That is what makes the narrow implementations below safe.
      </p>
      <ul class="mt-3 grid grid-cols-2 gap-3 text-sm">
        <li class="rounded-lg bg-white/5 p-3">
          <strong>MPEG-TS is one shape.</strong> One program, H.264 + AAC-LC, unencrypted, access-unit delimiters. No
          MP3, AC-3, HEVC-in-TS, SAMPLE-AES, ID3, PES split across segments, or 33-bit PTS rollover handling.
          <span class="block text-xs text-neutral-400">features/mpeg-ts-transmux.ts, media/mpeg-ts/demux.ts</span>
        </li>
        <li class="rounded-lg bg-white/5 p-3">
          <strong>Reconnects don't jump timestamps.</strong> Mux tags an encoder reconnect with EXT-X-DISCONTINUITY but
          keeps media time continuous, so there is no per-discontinuity re-basing.
          <span class="block text-xs text-neutral-400">features/mpeg-ts-transmux.ts, #9913</span>
        </li>
        <li class="rounded-lg bg-white/5 p-3">
          <strong>Captions arrive as WebVTT.</strong> Mux delivers embedded CEA-608 as a WebVTT subtitle playlist, so
          SPF carries no 608 parser.
          <span class="block text-xs text-neutral-400">features/mpeg-ts-transmux.ts (608 not covered)</span>
        </li>
        <li class="rounded-lg bg-white/5 p-3">
          <strong>Muxed default audio is one request.</strong> Mux declares its default audio URI-less and carries it in
          the video segments; SPF extracts it from the segments it already fetches.
          <span class="block text-xs text-neutral-400">features/mpeg-ts-transmux.ts</span>
        </li>
        <li class="rounded-lg bg-white/5 p-3">
          <strong>A playback ID is enough.</strong> Poster, storyboard, signed URLs, and DRM license servers all derive
          from the playback ID and its tokens.
          <span class="block text-xs text-neutral-400">@videojs/mux-video (MuxMixin, drm.ts)</span>
        </li>
        <li class="rounded-lg bg-white/5 p-3">
          <strong>Anything else is refused, loudly.</strong> Content outside these shapes gets an unsupported-source
          error that points at the hls.js flavor, rather than a silent mis-play.
          <span class="block text-xs text-neutral-400">Try “DRM without a license”</span>
        </li>
      </ul>
    </section>
  </div>
`;

const hoodEl = document.getElementById('hood')!;
const playbackEl = document.getElementById('playback')!;

function toggleHood(): void {
  const showHood = hoodEl.hidden;

  hoodEl.hidden = !showHood;
  playbackEl.hidden = showHood;

  if (showHood) media?.pause();
}

document.getElementById('hood-toggle')!.addEventListener('click', toggleHood);
document.addEventListener('keydown', (event) => {
  if (event.key === 'u' && !(event.target instanceof HTMLInputElement)) toggleHood();
});

setInterval(renderStats, 250);

select(location.hash.slice(1) || ITEMS[0]!.id);
