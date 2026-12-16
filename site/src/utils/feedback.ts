/**
 * Reads the link that opens `/feedback`. A player's "Send feedback" links put details about the player in the query
 * string; docs pages pass the page the reader came from. The parameters and limits match the feedback service's schema
 * (github.com/muxinc/videojs-feedback, `src/payload.ts`), so anything read here is accepted there.
 */

import { z } from 'zod/mini';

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

/**
 * Each parameter is checked on its own, and one that fails is dropped rather than failing the whole link, so a player
 * with one odd value still pre-fills the rest.
 */
function optional<T extends z.ZodMiniType>(schema: T) {
  return z.catch(z.optional(schema), undefined);
}

function text(max: number) {
  return z.string().check(z.trim(), z.minLength(1), z.maxLength(max));
}

const seconds = z.pipe(z.string().check(z.regex(/^\d+(\.\d+)?$/)), z.transform(Number));

/** Only the site's origin is kept, even if a player sends more. */
const site = z.pipe(
  z.url({ protocol: /^https?$/ }),
  z.transform((value) => new URL(value).origin)
);

const errorCode = z.pipe(
  text(64),
  z.transform((value) => (/^\d+$/.test(value) ? Number(value) : value))
);

const playerLink = z.object({
  version: optional(text(64)),
  platform: optional(z.enum(['html', 'react'])),
  media: optional(text(64)),
  type: optional(text(128)),
  state: optional(text(32)),
  time: optional(seconds),
  duration: optional(seconds),
  error: optional(errorCode),
  errorMessage: optional(text(500)),
  locale: optional(text(35)),
  site: optional(site),
});

/** Only paths on this site, so the link can't make the form record somewhere else. */
function pageOn(origin: string) {
  const resolved = z.pipe(
    z.string().check(z.regex(/^\/(?!\/)/)),
    z.transform((value) => new URL(value, origin))
  );
  // A path like `/\evil.example` still resolves to another host, so the origin is checked after resolving.
  const sameOrigin = z.pipe(
    resolved,
    z.custom<URL>((url) => url instanceof URL && url.origin === origin)
  );

  return z.pipe(
    sameOrigin,
    z.transform((url) => `${url.origin}${url.pathname}`)
  );
}

export function readFeedbackLink(search: string, origin: string): FeedbackLink {
  const params = Object.fromEntries(new URLSearchParams(search));

  if (params.source !== 'player') {
    return { source: 'docs', details: {}, pageUrl: optional(pageOn(origin)).parse(params.page) };
  }

  const link = playerLink.parse(params);

  const details: FeedbackDetails = {
    playerVersion: link.version,
    platform: link.platform,
    media: link.media,
    sourceType: link.type,
    playbackState: link.state,
    currentTime: link.time,
    duration: link.duration,
    error: { code: link.error, message: link.errorMessage },
    locale: link.locale,
    site: link.site,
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

function withoutEmpty(details: FeedbackDetails): FeedbackDetails {
  const error = details.error && withoutUndefined(details.error);

  return withoutUndefined({ ...details, error: error && Object.keys(error).length ? error : undefined });
}

function withoutUndefined<T extends object>(value: T): T {
  // SAFETY: only keys whose value is undefined are dropped, so the result still satisfies T's optional fields.
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}
