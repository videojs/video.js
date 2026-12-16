import { type ErrorLike, type MediaPlaybackState, type MediaTimeState, resolveMimeType } from '@videojs/media';
import { isString } from '@videojs/utils/predicate';

/**
 * The player details a feedback link carries, read when the link is about to be used.
 *
 * @internal
 */
export interface FeedbackDetails {
  /** The Video.js version, such as `10.2.0`. */
  version: string;
  /** Which Video.js package renders the player. */
  platform: 'html' | 'react';
  /** The engine playing the media, such as `browser`, `hlsjs`, or `youtube`. */
  engine?: string | undefined;
  /** The source URL. Only the MIME type its extension implies is sent, never the URL. */
  currentSrc?: string | undefined;
  playback?: Pick<MediaPlaybackState, 'paused' | 'ended' | 'waiting'> | undefined;
  time?: Pick<MediaTimeState, 'currentTime' | 'duration'> | undefined;
  error?: ErrorLike | null | undefined;
  /** The player's locale, such as `en` or `pt-BR`. */
  locale?: string | undefined;
  /** The page's origin. Only an `http:` or `https:` origin is sent, never the page path. */
  origin?: string | undefined;
}

/** The longest error message a link carries, matching what the feedback form accepts. */
const MAX_ERROR_MESSAGE_LENGTH = 500;

/**
 * Adds the player's details to a feedback form's URL, as the query parameters the Video.js feedback form reads. Any
 * query the URL already has is kept, and parameters it shares with the details are replaced.
 *
 * @param href - The feedback form's absolute URL.
 * @returns `href` unchanged when it isn't an absolute URL.
 * @internal
 */
export function createFeedbackHref(href: string, details: FeedbackDetails): string {
  let url: URL;

  try {
    url = new URL(href);
  } catch {
    return href;
  }

  for (const [name, value] of Object.entries(getFeedbackParams(details))) {
    if (value === undefined) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }

  return url.href;
}

function getFeedbackParams(details: FeedbackDetails) {
  const { playback, time, error } = details;
  const duration = time && Number.isFinite(time.duration) && time.duration > 0 ? time.duration : undefined;

  return {
    source: 'player',
    version: details.version,
    platform: details.platform,
    media: details.engine,
    type: (details.currentSrc && resolveMimeType(details.currentSrc)) || undefined,
    state: playback && getPlaybackState(playback, error),
    time: time && Number.isFinite(time.currentTime) ? formatSeconds(time.currentTime) : undefined,
    duration: duration === undefined ? undefined : formatSeconds(duration),
    error: error ? String(error.code) : undefined,
    errorMessage: error?.message ? error.message.slice(0, MAX_ERROR_MESSAGE_LENGTH) : undefined,
    locale: details.locale || undefined,
    site: getSite(details.origin),
  };
}

function getPlaybackState(
  playback: Pick<MediaPlaybackState, 'paused' | 'ended' | 'waiting'>,
  error: ErrorLike | null | undefined
): string {
  if (error) return 'error';

  if (playback.ended) return 'ended';

  if (playback.waiting) return 'buffering';

  return playback.paused ? 'paused' : 'playing';
}

/** Tenths of a second are enough to find the moment, and keep the link short. */
function formatSeconds(seconds: number): string {
  return String(Math.max(0, Math.round(seconds * 10) / 10));
}

function getSite(origin: string | undefined): string | undefined {
  return isString(origin) && /^https?:\/\//.test(origin) ? origin : undefined;
}
