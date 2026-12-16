/**
 * Reads the link that opens `/feedback`. A player's "Send feedback" links put details about the player in the query
 * string; docs pages pass the page the reader came from. The parameters and limits match the feedback service's schema
 * (github.com/muxinc/videojs-feedback, `src/payload.ts`), so anything read here is accepted there.
 */

export type FeedbackSource = 'player' | 'docs';
export type FeedbackCategory = 'problem' | 'suggestion' | 'other';

/** Details about the player, sent as the submission's `diagnostics`. */
export interface FeedbackDetails {
  playerVersion?: string;
  platform?: 'html' | 'react';
  media?: string;
  sourceType?: string;
  playbackState?: string;
  currentTime?: number;
  duration?: number;
  error?: { code?: number | string; message?: string };
  locale?: string;
  site?: string;
}

export interface FeedbackLink {
  source: FeedbackSource;
  details: FeedbackDetails;
  /** The videojs.org page a docs reader came from. */
  pageUrl?: string;
}

/** One detail as the form lists it, so the reader can see and remove each one before sending. */
export interface FeedbackDetailRow {
  key: keyof FeedbackDetails;
  label: string;
  value: string;
}

export function readFeedbackLink(search: string, origin: string): FeedbackLink {
  const params = new URLSearchParams(search);
  const text = (name: string, max: number) => {
    const value = params.get(name)?.trim();

    return value ? value.slice(0, max) : undefined;
  };

  if (params.get('source') !== 'player') {
    return { source: 'docs', details: {}, pageUrl: readPage(params.get('page'), origin) };
  }

  const platform = params.get('platform');
  const errorCode = text('error', 64);
  const errorMessage = text('errorMessage', 500);

  const details: FeedbackDetails = {
    playerVersion: text('version', 64),
    platform: platform === 'html' || platform === 'react' ? platform : undefined,
    media: text('media', 64),
    sourceType: text('type', 128),
    playbackState: text('state', 32),
    currentTime: readSeconds(params.get('time')),
    duration: readSeconds(params.get('duration')),
    error:
      errorCode || errorMessage
        ? { code: errorCode && /^\d+$/.test(errorCode) ? Number(errorCode) : errorCode, message: errorMessage }
        : undefined,
    locale: text('locale', 35),
    site: readSite(params.get('site')),
  };

  return { source: 'player', details: withoutEmpty(details) };
}

export function detailRows(details: FeedbackDetails): FeedbackDetailRow[] {
  const rows: (FeedbackDetailRow | undefined)[] = [
    row('site', 'Website', details.site),
    row('playerVersion', 'Video.js version', details.playerVersion),
    row('platform', 'Platform', details.platform && { html: 'HTML', react: 'React' }[details.platform]),
    row('media', 'Media', details.media),
    row('sourceType', 'Source type', details.sourceType),
    row('playbackState', 'Playback state', details.playbackState),
    row('currentTime', 'Position', formatPosition(details.currentTime, details.duration)),
    row('error', 'Error', details.error && [details.error.code, details.error.message].filter(Boolean).join(': ')),
    row('locale', 'Language', details.locale),
  ];

  return rows.filter((entry) => entry !== undefined);
}

/** Removing the position also removes the duration, since the form shows them as one row. */
export function removeDetail(details: FeedbackDetails, key: keyof FeedbackDetails): FeedbackDetails {
  const rest: FeedbackDetails = { ...details };

  delete rest[key];

  if (key === 'currentTime') delete rest.duration;

  return rest;
}

function row(key: keyof FeedbackDetails, label: string, value: string | undefined): FeedbackDetailRow | undefined {
  return value ? { key, label, value } : undefined;
}

function formatPosition(time: number | undefined, duration: number | undefined): string | undefined {
  if (time === undefined) return undefined;

  return duration === undefined ? formatTime(time) : `${formatTime(time)} of ${formatTime(duration)}`;
}

function formatTime(seconds: number): string {
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const secs = String(whole % 60).padStart(2, '0');

  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${minutes}:${secs}`;
}

function readSeconds(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;

  const number = Number(value);

  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

/** Only the site's origin is kept, even if a player sends more. */
function readSite(value: string | null): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value);

    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

/** Only paths on this site, so the link can't make the form record somewhere else. */
function readPage(value: string | null, origin: string): string | undefined {
  if (!value?.startsWith('/') || value.startsWith('//')) return undefined;

  try {
    const url = new URL(value, origin);

    return url.origin === origin ? `${url.origin}${url.pathname}` : undefined;
  } catch {
    return undefined;
  }
}

function withoutEmpty(details: FeedbackDetails): FeedbackDetails {
  const error = details.error && withoutUndefined(details.error);

  return withoutUndefined({ ...details, error: error && Object.keys(error).length ? error : undefined });
}

function withoutUndefined<T extends object>(value: T): T {
  // SAFETY: only keys whose value is undefined are dropped, so the result still satisfies T's optional fields.
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}
