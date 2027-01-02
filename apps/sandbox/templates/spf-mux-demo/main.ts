import '@app/styles.css';
import '@videojs/html/video/player';
import '@videojs/html/live-video/player';
import '@videojs/html/video/skin';
import '@videojs/html/live-video/skin';
import '@videojs/html/media/mux-video/spf';
import { renderChapters } from '@app/shared/html/chapters';
import { loadVideoStylesheets } from '@app/shared/html/stylesheets';
import { getChapters, getPosterSrc, SOURCES, type SandboxSource, type SourceId } from '@app/shared/sources';
import { isPlainObject, isString } from '@videojs/utils/predicate';

import type { SpfMuxSizes } from '../../scripts/spf-mux-sizes';

// Lunch-and-learn demo: one SPF-backed `<mux-video>`, a curated list of the content
// types it plays, and a panel showing what the engine is doing with each.
//
//   http://localhost:5173/spf-mux-demo/
//
// Live TS, DVR, and the live discontinuity need the demo encoder running:
// `apps/sandbox/scripts/live/mux-live.sh`.

const html = String.raw;

/**
 * The default standard-latency, no-slate stream behind the encoder entries: MPEG-TS live that emits
 * `EXT-X-DISCONTINUITY` on reconnect. Another stream of that shape can stand in through the sidebar or `?liveTs=`.
 */
const LIVE_TS_PLAYBACK_ID = 'QCe01PbRRQg3xgkJ4UGFVOAlFbqO9cO702A5AqodsGMYo';
const LIVE_TS_STORAGE_KEY = 'spf-mux-demo:live-ts-playback-id';
const DVR_STORAGE_KEY = 'spf-mux-demo:dvr-playback-id';
const AUTOPLAY_STORAGE_KEY = 'spf-mux-demo:autoplay';
const MUTED_STORAGE_KEY = 'spf-mux-demo:muted';
const LOOP_STORAGE_KEY = 'spf-mux-demo:loop';

interface DemoItem {
  id: string;
  title: string;
  /** What to point at while it plays. */
  note: string;
  sandbox?: SourceId;
  playbackId?: string;
  live?: boolean;
  /** Plays only while `scripts/live/mux-live.sh` runs locally, pushing to the live stream. */
  needsEncoder?: boolean;
  /** Only in browsers with a CDM: Chrome (Widevine) or Safari (FairPlay). */
  needsDrm?: boolean;
  /** The error this entry exists to show. */
  expectedError?: string;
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
        needsDrm: true,
        note: 'Widevine on Chrome, FairPlay on Safari. License servers derived from `drm.token`.',
      },
      {
        id: 'drm-refused',
        title: 'DRM without a license',
        sandbox: 'hls-drm-unlicensed',
        expectedError: '99001',
        note: 'Failing well: with no license config the protected renditions are refused with an error (and console copy pointing at the hls.js flavor), not a hang.',
      },
      {
        id: 'missing',
        title: 'Unknown playback ID',
        playbackId: 'DoesNotExist00demo00spf00muxvideo00playback',
        expectedError: '2014',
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
        live: true,
        needsEncoder: true,
        note: 'Press Enter in the encoder’s terminal to drop the connection: Mux inserts EXT-X-DISCONTINUITY on reconnect and playback keeps going.',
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
        sandbox: 'hls-reconnect-ts',
        note: 'One EXT-X-DISCONTINUITY where the encoder reconnected. Seek across it.',
      },
      {
        id: 'disc-ts-32',
        title: 'TS, 32s encoder outage',
        sandbox: 'hls-reconnect-ts-long',
        note: 'Same setup, a longer gap in wall-clock time; the media timeline stays continuous.',
      },
      {
        id: 'disc-cmaf',
        title: 'CMAF premium, demuxed audio, 27s outage',
        sandbox: 'hls-reconnect-cmaf',
        note: 'The tag lands in both the audio and video playlists at the same segment.',
      },
      {
        id: 'disc-slate',
        title: 'TS with slate (no tag)',
        sandbox: 'hls-reconnect-slate',
        note: 'With a reconnect slate Mux fills the gap instead of tagging it.',
      },
    ],
  },
];

/** Filled from the "Your own source" form; not one of the curated groups. */
const BYO_ITEM: DemoItem = {
  id: 'byo',
  title: 'Custom source',
  note: '',
};

/** The curated entries, in sidebar order; PageUp / PageDown step through these. */
const CURATED = GROUPS.flatMap((group) => group.items);
const ITEMS = [BYO_ITEM, ...CURATED];

// ---------------------------------------------------------------------------
// Bring your own source
//
// The same fields as the Mux Player demo page, mapped onto `MuxSource`, and kept in the query string so a link
// reproduces the source: `?playbackId=…&playbackToken=…#byo`.

const BYO_FIELDS = [
  ['playbackId', 'Playback ID', 'or a src URL below'],
  ['src', 'src URL', 'https://stream.mux.com/….m3u8'],
  ['customDomain', 'Custom domain', 'mux.com'],
  ['playbackToken', 'Playback token', 'signed playback'],
  ['drmToken', 'DRM token', 'DRM license'],
  ['thumbnailToken', 'Thumbnail token', 'signed poster'],
  ['storyboardToken', 'Storyboard token', 'signed storyboard'],
] as const;

type ByoField = (typeof BYO_FIELDS)[number][0];

function byoValue(name: ByoField): string | undefined {
  return new URLSearchParams(location.search).get(name)?.trim() || undefined;
}

/** What the `?source=` JSON parsed to: a source to play, or why it can't be one. */
interface ByoJson {
  source?: SandboxSource['source'];
  error?: string;
}

/** The `?source=` JSON, which replaces the form fields when present. */
function byoJson(): ByoJson {
  const raw = new URLSearchParams(location.search).get('source')?.trim();
  if (!raw) return {};

  let value: unknown;

  try {
    value = JSON.parse(raw);
  } catch (error) {
    return { error: `source JSON: ${error instanceof Error ? error.message : String(error)}` };
  }

  // The engine validates the source's contents; the page only needs an object to assign.
  return isPlainObject(value) ? { source: value } : { error: 'source JSON must be an object' };
}

function byoSource(): SandboxSource['source'] | undefined {
  const json = byoJson();
  if (json.source || json.error) return json.source;

  const src = byoValue('src');
  const playbackId = byoValue('playbackId');
  if (!src && !playbackId) return undefined;

  const token = (name: ByoField) => {
    const value = byoValue(name);

    return value ? { token: value } : undefined;
  };

  const source = {
    src,
    playbackId,
    customDomain: byoValue('customDomain'),
    playback: token('playbackToken'),
    drm: token('drmToken'),
    poster: token('thumbnailToken'),
    storyboard: token('storyboardToken'),
  };

  return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined));
}

function byoIsLive(): boolean {
  return new URLSearchParams(location.search).has('live');
}

function describeByo(): string {
  const { error } = byoJson();
  if (error) return error;

  return byoSource()
    ? 'Loaded from the form in the sidebar.'
    : 'Fill in a playback ID, a src URL, or source JSON in the sidebar, then Load.';
}

// ---------------------------------------------------------------------------
// Layout

document.getElementById('root')!.innerHTML = html`
  <style>
    #byo[data-current],
    .demo-item[aria-current='true'] {
      background: rgb(255 255 255 / 0.1);
      border-color: rgb(250 204 21 / 0.8);
    }
    .view-tab {
      border-bottom: 2px solid transparent;
      color: rgb(163 163 163);
    }
    .view-tab:hover {
      color: rgb(245 245 245);
    }
    .view-tab[aria-selected='true'] {
      border-bottom-color: rgb(250 204 21);
      color: rgb(245 245 245);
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
      <div class="mb-3 flex gap-4 text-sm">
        <label class="flex items-center gap-2"><input id="autoplay-input" type="checkbox" /> Autoplay</label>
        <label class="flex items-center gap-2"><input id="muted-input" type="checkbox" /> Muted</label>
        <label class="flex items-center gap-2"><input id="loop-input" type="checkbox" /> Loop</label>
      </div>
      <details id="byo" class="rounded border border-white/20 px-2 py-1.5 text-sm">
        <summary class="cursor-pointer">Your own source</summary>
        <form id="byo-form" class="mt-2 flex flex-col gap-2 text-xs text-neutral-400">
          ${BYO_FIELDS.map(
            ([name, label, placeholder]) => html`
              <label class="block">
                ${label}
                <input
                  name="${name}"
                  class="mt-1 w-full rounded border border-white/20 bg-black/40 px-2 py-1 font-mono text-xs text-neutral-100"
                  placeholder="${placeholder}"
                  autocomplete="off"
                  spellcheck="false"
                />
              </label>
            `
          ).join('')}
          <label class="block">
            source JSON (kept in sync with the fields)
            <textarea
              name="source"
              rows="4"
              class="mt-1 w-full rounded border border-white/20 bg-black/40 px-2 py-1 font-mono text-xs text-neutral-100"
              placeholder='{ "src": "…", "drm": { "com.widevine.alpha": { "licenseUrl": "…" } } }'
              spellcheck="false"
            ></textarea>
          </label>
          <label class="flex items-center gap-2"
            ><input type="checkbox" name="live" /> Live (use the live player)</label
          >
          <button type="submit" class="rounded bg-white/10 px-2 py-1 text-sm text-neutral-100 hover:bg-white/20">
            Load
          </button>
        </form>
      </details>
      <div id="groups"></div>
      <h2 class="mt-4 mb-1 text-xs font-semibold tracking-wider text-neutral-400 uppercase">Local encoder</h2>
      <label class="block text-xs text-neutral-400">
        Live playback ID (your own stream; empty uses the default)
        <input
          id="live-ts-input"
          class="mt-1 w-full rounded border border-white/20 bg-black/40 px-2 py-1 font-mono text-xs text-neutral-100"
          placeholder="${LIVE_TS_PLAYBACK_ID}"
        />
      </label>
      <label class="mt-2 block text-xs text-neutral-400">
        DVR playback ID (the live stream’s recording asset)
        <input
          id="dvr-input"
          class="mt-1 w-full rounded border border-white/20 bg-black/40 px-2 py-1 font-mono text-xs text-neutral-100"
          placeholder="printed by scripts/live/mux-live.sh"
        />
      </label>
    </nav>
    <div class="flex min-w-0 flex-col">
      <div role="tablist" aria-label="View" class="flex gap-4 border-b border-white/10 px-6">
        <button
          id="tab-playback"
          class="view-tab py-3 text-sm font-medium"
          type="button"
          role="tab"
          aria-controls="playback"
          aria-selected="true"
        >
          Playback
        </button>
        <button
          id="tab-hood"
          class="view-tab py-3 text-sm font-medium"
          type="button"
          role="tab"
          aria-controls="hood"
          aria-selected="false"
          tabindex="-1"
        >
          Under the hood
          <kbd class="ml-1 rounded border border-white/20 px-1 font-mono text-xs text-neutral-400">u</kbd>
        </button>
      </div>
      <main id="hood" class="min-w-0 p-6" role="tabpanel" aria-labelledby="tab-hood" hidden></main>
      <main id="playback" class="flex min-w-0 flex-col gap-4 p-6" role="tabpanel" aria-labelledby="tab-playback">
        <header>
          <h2 id="title" class="text-2xl font-semibold"></h2>
          <p id="note" class="mt-1 max-w-4xl text-neutral-300"></p>
        </header>
        <div id="stage" class="aspect-video w-full max-w-5xl overflow-hidden rounded-lg bg-black"></div>
        <dl id="stats" class="grid max-w-5xl grid-cols-4 gap-x-6 gap-y-3 rounded-lg bg-white/5 p-4"></dl>
        <section class="max-w-5xl">
          <h3 class="mb-1 text-xs tracking-wider text-neutral-400 uppercase">Requests</h3>
          <ol id="log" class="h-40 overflow-y-auto rounded-lg bg-black/40 p-2 font-mono text-xs text-neutral-300"></ol>
        </section>
      </main>
    </div>
  </div>
`;

const groupsEl = document.getElementById('groups')!;
const stageEl = document.getElementById('stage')!;
const titleEl = document.getElementById('title')!;
const noteEl = document.getElementById('note')!;
const statsEl = document.getElementById('stats')!;
const logEl = document.getElementById('log')!;
const liveTsInput = document.querySelector<HTMLInputElement>('#live-ts-input')!;
const dvrInput = document.querySelector<HTMLInputElement>('#dvr-input')!;
const autoplayInput = document.querySelector<HTMLInputElement>('#autoplay-input')!;
const mutedInput = document.querySelector<HTMLInputElement>('#muted-input')!;
const loopInput = document.querySelector<HTMLInputElement>('#loop-input')!;

// Remembered between visits. Autoplay applies to the next entry loaded; Muted and Loop apply to the current one too.
autoplayInput.checked = localStorage.getItem(AUTOPLAY_STORAGE_KEY) !== 'false';
mutedInput.checked = localStorage.getItem(MUTED_STORAGE_KEY) !== 'false';
loopInput.checked = localStorage.getItem(LOOP_STORAGE_KEY) === 'true';

autoplayInput.addEventListener('change', () => {
  localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(autoplayInput.checked));
});

mutedInput.addEventListener('change', () => {
  localStorage.setItem(MUTED_STORAGE_KEY, String(mutedInput.checked));

  if (media) media.muted = mutedInput.checked;
});

loopInput.addEventListener('change', () => {
  localStorage.setItem(LOOP_STORAGE_KEY, String(loopInput.checked));

  if (media) media.loop = loopInput.checked;
});

/** Availability and expected-outcome markers beside a sidebar entry. */
function badges(item: DemoItem): string {
  const marks: string[] = [];

  if (item.needsEncoder) {
    marks.push(html`<span class="encoder-status text-xs text-amber-400" data-id="${item.id}">● local encoder</span>`);
  }

  if (item.needsDrm) marks.push(html`<span class="text-xs text-sky-400">● Chrome / Safari</span>`);

  if (item.expectedError) marks.push(html`<span class="text-xs text-rose-400">✕ errors by design</span>`);

  return marks.join(' ');
}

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
                ${item.title} ${badges(item)}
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
const liveTsFromUrl = params.get('liveTs');
const dvrFromUrl = params.get('dvr');

if (liveTsFromUrl) localStorage.setItem(LIVE_TS_STORAGE_KEY, liveTsFromUrl);

if (dvrFromUrl) localStorage.setItem(DVR_STORAGE_KEY, dvrFromUrl);

// Stored now, so the fields own them: a later edit isn't undone by the link on reload.
if (liveTsFromUrl || dvrFromUrl) {
  const query = new URLSearchParams(location.search);

  query.delete('liveTs');
  query.delete('dvr');
  history.replaceState(null, '', `${location.pathname}${query.size ? `?${query}` : ''}${location.hash}`);
}

liveTsInput.value = localStorage.getItem(LIVE_TS_STORAGE_KEY) ?? '';
dvrInput.value = localStorage.getItem(DVR_STORAGE_KEY) ?? '';

liveTsInput.addEventListener('change', () => {
  localStorage.setItem(LIVE_TS_STORAGE_KEY, liveTsInput.value.trim());

  if (current?.id === 'live-ts') select('live-ts');
});

dvrInput.addEventListener('change', () => {
  localStorage.setItem(DVR_STORAGE_KEY, dvrInput.value.trim());

  if (current?.id === 'dvr') select('dvr');
});

const byoDetails = document.querySelector<HTMLDetailsElement>('#byo')!;
const byoForm = document.querySelector<HTMLFormElement>('#byo-form')!;

const liveInput = byoForm.querySelector<HTMLInputElement>('input[name="live"]')!;
const jsonInput = byoForm.querySelector<HTMLTextAreaElement>('textarea[name="source"]')!;

/** A source as the JSON box holds it: `MuxSource` keys, plus any the engine accepts that the form doesn't show. */
// Free-form on purpose: the box accepts any key the engine does, so values stay `unknown` until the engine reads them.
interface SourceJson {
  [key: string]: unknown;
}

/** Where each form field lives on `MuxSource`: a top-level key, or the `token` of a nested one. */
const FIELD_PATHS = {
  playbackId: ['playbackId'],
  src: ['src'],
  customDomain: ['customDomain'],
  playbackToken: ['playback', true],
  drmToken: ['drm', true],
  thumbnailToken: ['poster', true],
  storyboardToken: ['storyboard', true],
} satisfies Record<ByoField, [key: string, token?: true]>;

function fieldInput(name: ByoField): HTMLInputElement | null {
  return byoForm.querySelector<HTMLInputElement>(`input[name="${name}"]`);
}

function readField(source: SourceJson, name: ByoField): string {
  const [key, token]: [string, true?] = FIELD_PATHS[name];
  const value = source[key];

  if (!token) return isString(value) ? value : '';

  return isPlainObject(value) && isString(value.token) ? value.token : '';
}

/** Show `source` in both the fields and the JSON box. */
function fillByo(source: SandboxSource['source'] | undefined, live: boolean): void {
  const value = source ?? {};

  for (const [name] of BYO_FIELDS) {
    const input = fieldInput(name);

    if (input) input.value = readField(value, name);
  }

  jsonInput.value = source ? JSON.stringify(source, null, 2) : '';
  liveInput.checked = live;
}

/**
 * Write the fields into the JSON box. Keys the form can't express (a DRM license server, say) are kept; a nested object
 * keeps its other keys when only its token changes.
 */
function syncJsonFromFields(): void {
  let base: SourceJson = {};

  try {
    const parsed: unknown = JSON.parse(jsonInput.value || '{}');

    if (isPlainObject(parsed)) base = parsed;
  } catch {
    // Mid-edit JSON: the fields win.
  }

  for (const [name] of BYO_FIELDS) {
    const [key, token]: [string, true?] = FIELD_PATHS[name];
    const value = fieldInput(name)?.value.trim() ?? '';
    const nested = isPlainObject(base[key]) ? base[key] : {};

    if (!token) {
      if (value) base[key] = value;
      else delete base[key];
    } else if (value) {
      base[key] = { ...nested, token: value };
    } else if (isPlainObject(base[key])) {
      const rest = { ...nested };

      delete rest.token;

      if (Object.keys(rest).length) base[key] = rest;
      else delete base[key];
    }
  }

  jsonInput.value = Object.keys(base).length ? JSON.stringify(base, null, 2) : '';
}

/** Write the JSON box into the fields, while it parses. */
function syncFieldsFromJson(): void {
  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonInput.value || '{}');
  } catch {
    return;
  }

  if (!isPlainObject(parsed)) return;

  for (const [name] of BYO_FIELDS) {
    const input = fieldInput(name);

    if (input) input.value = readField(parsed, name);
  }
}

byoForm.addEventListener('input', (event) => {
  if (event.target === jsonInput) syncFieldsFromJson();
  else if (event.target !== liveInput) syncJsonFromFields();
});

/** The JSON box holds keys the fields can't express. */
function needsJson(source: SourceJson): boolean {
  const fromFields: SourceJson = {};

  for (const [name] of BYO_FIELDS) {
    const [key, token]: [string, true?] = FIELD_PATHS[name];
    const value = readField(source, name);

    if (value) fromFields[key] = token ? { token: value } : value;
  }

  return (
    Object.keys(source).length !== Object.keys(fromFields).length ||
    Object.entries(source).some(([key, value]) => JSON.stringify(value) !== JSON.stringify(fromFields[key]))
  );
}

const initialJson = byoJson();

if (initialJson.source || initialJson.error) {
  jsonInput.value = new URLSearchParams(location.search).get('source') ?? '';
  syncFieldsFromJson();
  liveInput.checked = byoIsLive();
} else {
  fillByo(byoSource(), byoIsLive());
}

if (byoSource()) byoDetails.open = true;

// The JSON box is the whole source (the fields write into it), so Load reads it. The link keeps the readable
// fields when they say everything, and the JSON only when it holds more.
byoForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const query = new URLSearchParams(location.search);
  const json = jsonInput.value.trim();
  let parsed: unknown;

  try {
    parsed = json ? JSON.parse(json) : undefined;
  } catch {
    parsed = undefined;
  }

  const fieldsSuffice = isPlainObject(parsed) && !needsJson(parsed);

  for (const [name] of BYO_FIELDS) {
    const value = fieldsSuffice ? (fieldInput(name)?.value.trim() ?? '') : '';

    if (value) query.set(name, value);
    else query.delete(name);
  }

  // Compact in the link; malformed JSON goes as typed, so the page can say what's wrong with it.
  if (json && !fieldsSuffice) query.set('source', parsed === undefined ? json : JSON.stringify(parsed));
  else query.delete('source');

  if (liveInput.checked) query.set('live', '');
  else query.delete('live');

  history.replaceState(null, '', `${location.pathname}?${query}#byo`);
  select('byo');
});

function playbackIdFor(item: DemoItem): string | undefined {
  if (item.id === 'live-ts') return liveTsInput.value.trim() || LIVE_TS_PLAYBACK_ID;

  if (item.id === 'dvr') return dvrInput.value.trim() || undefined;

  return item.playbackId;
}

/** What to assign to `<mux-video>.source`, or `undefined` when the item has nothing to play yet. */
function sourceFor(item: DemoItem): SandboxSource['source'] | undefined {
  if (item.id === 'byo') return byoSource();

  if (item.sandbox) {
    const entry = SOURCES[item.sandbox];

    return entry.source ?? (entry.url !== undefined ? { src: entry.url } : undefined);
  }

  const playbackId = playbackIdFor(item);

  return playbackId ? { playbackId } : undefined;
}

function isLive(item: DemoItem): boolean {
  return item.id === 'byo' ? byoIsLive() : Boolean(item.live);
}

function posterFor(item: DemoItem): string | undefined {
  if (isLive(item)) return undefined;

  if (item.id === 'byo') {
    const playbackId = byoValue('playbackId');
    const token = byoValue('thumbnailToken');
    const domain = byoValue('customDomain') ?? 'mux.com';

    return playbackId
      ? `https://image.${domain}/${playbackId}/thumbnail.webp${token ? `?token=${token}` : ''}`
      : undefined;
  }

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
  muted: boolean;
  loop: boolean;
  play(): Promise<void>;
  pause(): void;
};

let current: DemoItem | undefined;
let media: MuxVideoElement | null = null;
let errorText = '';

/** Stable JSON for comparing sources: object keys sorted, so key order doesn't matter. */
function canonical(value: SandboxSource['source']): string {
  return JSON.stringify(value, (_key, nested) =>
    isPlainObject(nested) ? Object.fromEntries(Object.entries(nested).sort(([a], [b]) => a.localeCompare(b))) : nested
  );
}

/** The curated entry a custom source is identical to (same source, same player), if any. */
function curatedMatch(): DemoItem | undefined {
  const source = byoSource();
  if (!source) return undefined;

  const key = canonical(source);

  return CURATED.find((item) => isLive(item) === byoIsLive() && canonical(sourceFor(item)) === key);
}

async function select(id: string): Promise<void> {
  const match = id === 'byo' ? curatedMatch() : undefined;

  showView('playback');

  // A custom source that's identical to a curated entry is that entry: its title, note, and link.
  if (match) {
    history.replaceState(null, '', `${location.pathname}#${match.id}`);
    return select(match.id);
  }

  const item = ITEMS.find((candidate) => candidate.id === id) ?? CURATED[0]!;

  current = item;
  errorText = '';
  history.replaceState(null, '', `${location.pathname}${location.search}#${item.id}`);

  for (const button of groupsEl.querySelectorAll<HTMLButtonElement>('.demo-item')) {
    button.setAttribute('aria-current', String(button.dataset.id === item.id));
  }

  byoDetails.toggleAttribute('data-current', item.id === 'byo');

  // A curated entry's source lands in the form, ready to tweak and Load as your own.
  if (item.id !== 'byo') fillByo(sourceFor(item), isLive(item));

  groupsEl.querySelector(`[data-id="${item.id}"]`)?.scrollIntoView({ block: 'nearest' });

  titleEl.textContent = item.title;
  noteEl.textContent = item.id === 'byo' ? describeByo() : item.note;

  if (item.expectedError) noteEl.append(` Expected: error ${item.expectedError}.`);

  logEl.replaceChildren();
  resetRequestStats();

  const live = isLive(item);

  await loadVideoStylesheets('default', live);

  if (current !== item) return;

  const playerTag = live ? 'live-video-player' : 'video-player';
  const skinTag = live ? 'live-video-skin' : 'video-skin';
  const poster = posterFor(item);
  const chapters = item.sandbox ? renderChapters(getChapters(item.sandbox)) : '';

  stageEl.innerHTML = html`
    <${playerTag}${poster ? ` poster="${poster}"` : ''}>
      <${skinTag} class="block size-full">
        <mux-video playsinline crossorigin>${chapters}</mux-video>
      </${skinTag}>
    </${playerTag}>
  `;

  media = stageEl.querySelector<MuxVideoElement>('mux-video');
  const source = sourceFor(item);

  if (!media) return;

  if (item.needsEncoder && source && !(await isStreaming(source))) {
    if (current !== item) return;

    errorText = 'idle';
    media = null;
    stageEl.innerHTML = html`
      <div class="grid size-full place-content-center gap-2 p-8 text-center">
        <p class="text-lg">Nobody is streaming to this live stream right now.</p>
        <p class="text-sm text-neutral-400">
          Live entries marked “local encoder” play while <code>scripts/live/mux-live.sh</code> runs on your machine.
          Start it, then pick this entry again.
        </p>
      </div>
    `;
    return;
  }

  if (current !== item) return;

  if (!source) {
    errorText =
      item.id === 'dvr'
        ? 'Paste the DVR playback ID in the sidebar.'
        : item.id === 'byo'
          ? (byoJson().error ?? 'Fill in a playback ID, src URL, or source JSON.')
          : 'No source.';
    return;
  }

  media.addEventListener('error', () => {
    const error = media?.error;

    errorText = error ? `${error.code}${error.message ? `: ${error.message}` : ''}` : 'error';
  });

  media.muted = mutedInput.checked;
  media.loop = loopInput.checked;
  media.source = source;

  // Clicking the item is the user gesture, so this usually plays with sound.
  if (autoplayInput.checked) media.play().catch(() => {});
}

/**
 * Whether anyone is pushing to the live stream. An idle Mux live stream answers its playlist with 412
 * (`live_stream_inactive`), so the page can say so instead of surfacing a player error.
 */
async function isStreaming(source: NonNullable<SandboxSource['source']>): Promise<boolean> {
  const url = source.src ?? `https://stream.mux.com/${source.playbackId}.m3u8`;

  try {
    return (await fetch(url, { method: 'HEAD' })).status !== 412;
  } catch {
    return true;
  }
}

/** Red for a surprise, green for the error an entry exists to show. */
function errorTone(): string {
  if (!errorText) return 'text-neutral-500';

  if (errorText === 'idle') return 'text-amber-400';

  return current?.expectedError && errorText.startsWith(current.expectedError) ? 'text-emerald-400' : 'text-red-400';
}

/** Keys typed into the sidebar's fields aren't shortcuts. */
function isTyping(event: KeyboardEvent): boolean {
  return event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
}

groupsEl.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;

  const button = event.target.closest<HTMLButtonElement>('.demo-item');

  if (button?.dataset.id) select(button.dataset.id);
});

document.addEventListener('keydown', (event) => {
  if (isTyping(event)) return;

  const step = event.key === 'PageDown' || event.key === ']' ? 1 : event.key === 'PageUp' || event.key === '[' ? -1 : 0;
  if (!step) return;

  event.preventDefault();
  const index = current ? CURATED.indexOf(current) : -1;

  select(CURATED[(index + step + CURATED.length) % CURATED.length]!.id);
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
    stat('Error', errorText || 'none', errorTone()),
  ].join('');
}

// ---------------------------------------------------------------------------
// Under the hood
//
// Sizes come from `virtual:spf-mux-sizes`, measured from the built packages the first time this view opens (see
// `apps/sandbox/scripts/spf-mux-sizes.ts`), so they move with the code.

const MPEG_TS_FEATURE = 'mpegTsTransmuxFeature';

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

function renderSizes(sizes: SpfMuxSizes): string {
  const { elements, engine, features } = sizes;
  const bars = [
    { label: '&lt;mux-video&gt; (SPF)', bytes: elements.spf, tone: 'bg-emerald-400' },
    { label: '&lt;mux-video&gt; (hls.js)', bytes: elements.hlsJs, tone: 'bg-neutral-500' },
    { label: 'hls.js on its own', bytes: elements.hlsJsAlone, tone: 'bg-neutral-700' },
  ];
  const largest = Math.max(...bars.map(({ bytes }) => bytes));
  const costliest = Math.max(...features.map(({ bytes }) => bytes), 1);
  const smaller = Math.round((1 - elements.spf / elements.hlsJs) * 100);

  return html`
    <section>
      <h2 class="text-2xl font-semibold">Size: what a page pays for the media element</h2>
      <p class="mt-1 text-sm text-neutral-400">
        Gzipped, all dependencies included, measured from this checkout’s built packages
      </p>
      <div class="mt-4 flex flex-col gap-2">
        ${bars
          .map(
            ({ label, bytes, tone }) => html`
              <div class="grid grid-cols-[200px_1fr_80px] items-center gap-3">
                <span class="font-mono text-sm">${label}</span>
                <span class="${tone} h-6 rounded" style="width: ${(bytes / largest) * 100}%"></span>
                <span class="text-right font-mono text-sm">${kb(bytes)}</span>
              </div>
            `
          )
          .join('')}
      </div>
      <p class="mt-3 text-neutral-300">
        About <strong>${smaller}% smaller</strong>. The SPF engine Mux composes is ${kb(engine.withMpegTs)}; the rest is
        the custom element, Mux URL derivation, and shared media plumbing.
      </p>
    </section>

    <section class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8">
      <div>
        <h2 class="text-xl font-semibold">The engine is a list of features</h2>
        <p class="mt-1 text-xs text-neutral-400">
          packages/spf/src/playback/engines/hls-video-mpeg-ts.ts · each bar is what leaving that feature out saves
          (features share code, so they don’t sum)
        </p>
        <pre class="mt-3 rounded-lg bg-black/50 p-3 text-xs leading-5"><code>export const features = [
${features
          .map(({ name, bytes }) => {
            const tone = name === MPEG_TS_FEATURE ? 'text-amber-300' : '';
            const bar = name === MPEG_TS_FEATURE ? 'bg-amber-300' : 'bg-sky-500';

            return `<span class="${tone} grid grid-cols-[230px_1fr_60px] items-center gap-2">  ${name},<span class="${bar} h-2 rounded" style="width: ${(bytes / costliest) * 100}%"></span><span class="text-right text-neutral-400">${kb(bytes)}</span></span>`;
          })
          .join('')}] as const;</code></pre>
      </div>
      <div>
        <h2 class="text-xl font-semibold">Dropping a feature is one line</h2>
        <p class="mt-1 text-neutral-300">
          Mux’s engine is the generic HLS engine plus <code class="text-amber-300">${MPEG_TS_FEATURE}</code>. When Mux
          stops serving MPEG-TS, deleting that line takes the transmuxer with it:
        </p>
        <div class="mt-4 grid grid-cols-2 gap-3 font-mono">
          <div class="rounded-lg bg-white/5 p-3">
            <div class="text-xs text-neutral-400">engine with MPEG-TS</div>
            <div class="text-2xl">${kb(engine.withMpegTs)}</div>
          </div>
          <div class="rounded-lg bg-white/5 p-3">
            <div class="text-xs text-neutral-400">without</div>
            <div class="text-2xl">${kb(engine.withoutMpegTs)}</div>
          </div>
        </div>
        <p class="mt-3 text-sm text-neutral-400">
          The same holds for any feature in the list: a composition that doesn’t name it doesn’t ship it.
        </p>
      </div>
    </section>
  `;
}

document.getElementById('hood')!.innerHTML = html`
  <div class="flex max-w-6xl flex-col gap-8">
    <div id="sizes" class="flex flex-col gap-8">
      <p class="text-neutral-400">Measuring the built packages…</p>
    </div>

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

let sizesRequested = false;

async function loadSizes(): Promise<void> {
  if (sizesRequested) return;

  sizesRequested = true;

  const sizesEl = document.getElementById('sizes')!;
  const { default: result } = await import('virtual:spf-mux-sizes');

  sizesEl.innerHTML = result.ok
    ? renderSizes(result)
    : html`<p class="text-red-400">Couldn’t measure the packages (build them first): ${result.error}</p>`;
}

const hoodEl = document.getElementById('hood')!;
const playbackEl = document.getElementById('playback')!;

const playbackTab = document.querySelector<HTMLButtonElement>('#tab-playback')!;
const hoodTab = document.querySelector<HTMLButtonElement>('#tab-hood')!;

/** Show one view; the other's tab stays reachable with the arrow keys (the ARIA tabs pattern). */
function showView(view: 'playback' | 'hood'): void {
  const showHood = view === 'hood';
  if (showHood === !hoodEl.hidden) return;

  hoodEl.hidden = !showHood;
  playbackEl.hidden = showHood;

  for (const [tab, selected] of [
    [playbackTab, !showHood],
    [hoodTab, showHood],
  ] as const) {
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }

  if (showHood) {
    media?.pause();
    loadSizes();
  }
}

playbackTab.addEventListener('click', () => showView('playback'));
hoodTab.addEventListener('click', () => showView('hood'));

document.querySelector('[role="tablist"]')!.addEventListener('keydown', (event) => {
  if (!(event instanceof KeyboardEvent) || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;

  const next = hoodEl.hidden ? 'hood' : 'playback';

  showView(next);
  (next === 'hood' ? hoodTab : playbackTab).focus();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'u' && !isTyping(event)) showView(hoodEl.hidden ? 'hood' : 'playback');
});

setInterval(renderStats, 250);

select(location.hash.slice(1) || CURATED[0]!.id);
