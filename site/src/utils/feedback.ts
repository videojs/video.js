/**
 * Reads the link that opens `/feedback`. A player's "Send feedback" links put details about the player in the URL
 * fragment; docs pages pass the page the reader came from. The parameters and limits match the feedback service's
 * schema (github.com/muxinc/videojs-feedback, `src/payload.ts`), so anything read here is accepted there.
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
  error?: { code: number | string };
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

const seconds = z.pipe(z.string().check(z.regex(/^\d+(\.\d+)?$/)), z.coerce.number());

/** Only the site's origin is kept, even if a player sends more. */
const site = z.pipe(
  z.url({ protocol: /^https?$/ }).check(z.maxLength(2048)),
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
  locale: optional(text(35)),
  site: optional(site),
});

/** Only paths on this site, so the link can't make the form record somewhere else. */
function pageOn(path: string | undefined, origin: string): string | undefined {
  if (!path?.startsWith('/') || path.startsWith('//') || !URL.canParse(path, origin)) return undefined;

  // A backslash after the leading slash can still change the host.
  const url = new URL(path, origin);
  const page = url.origin + url.pathname;

  return url.origin === origin && page.length <= 2048 ? page : undefined;
}

export function readFeedbackLink(fragment: string, origin: string): FeedbackLink {
  const params = Object.fromEntries(new URLSearchParams(fragment));
  if (params.source !== 'player') return { source: 'docs', details: {}, pageUrl: pageOn(params.page, origin) };

  const link = playerLink.parse(params);

  const details: FeedbackDetails = {
    playerVersion: link.version,
    platform: link.platform,
    media: link.media,
    sourceType: link.type,
    playbackState: link.state,
    currentTime: link.time,
    duration: link.time === undefined ? undefined : link.duration,
    error: link.error === undefined ? undefined : { code: link.error },
    locale: link.locale,
    site: link.site,
  };

  return { source: 'player', details: withoutUndefined(details) };
}

/**
 * The details the form lists, in order, with the link parameter each comes from. The loading skeleton reads this too,
 * so its rows match the form's.
 */
export const DETAIL_ROWS = [
  { key: 'site', param: 'site', label: 'Website' },
  { key: 'playerVersion', param: 'version', label: 'Video.js version' },
  { key: 'platform', param: 'platform', label: 'Platform' },
  { key: 'media', param: 'media', label: 'Media' },
  { key: 'sourceType', param: 'type', label: 'Source type' },
  { key: 'playbackState', param: 'state', label: 'Playback state' },
  { key: 'currentTime', param: 'time', label: 'Position' },
  { key: 'error', param: 'error', label: 'Error' },
  { key: 'locale', param: 'locale', label: 'Language' },
] as const satisfies readonly { key: keyof FeedbackDetails; param: string; label: string }[];

export function detailRows(details: FeedbackDetails): FeedbackDetailRow[] {
  const values = {
    site: details.site,
    playerVersion: details.playerVersion,
    platform: details.platform && { html: 'HTML', react: 'React' }[details.platform],
    media: details.media,
    sourceType: details.sourceType,
    playbackState: details.playbackState,
    currentTime: formatPosition(details.currentTime, details.duration),
    error: details.error && String(details.error.code),
    locale: details.locale,
  } satisfies Record<(typeof DETAIL_ROWS)[number]['key'], string | undefined>;

  return DETAIL_ROWS.flatMap(({ key, label }) => {
    const value = values[key];

    return value ? [{ key, label, value }] : [];
  });
}

/** Removing the position also removes the duration, since the form shows them as one row. */
export function removeDetail(details: FeedbackDetails, key: keyof FeedbackDetails): FeedbackDetails {
  const rest: FeedbackDetails = { ...details };

  delete rest[key];

  if (key === 'currentTime') delete rest.duration;

  return rest;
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

function withoutUndefined<T extends object>(value: T): T {
  // SAFETY: only keys whose value is undefined are dropped, so the result still satisfies T's optional fields.
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}
