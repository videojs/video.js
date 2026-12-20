import {
  type ErrorLike,
  isMediaSeekCapable,
  isMediaStreamTypeCapable,
  type Media,
  MediaStreamTypes,
  type MediaPlaybackState,
  type MediaTimeState,
  resolveMimeType,
} from '@videojs/media';
import { isString } from '@videojs/utils/predicate';

/**
 * The player details a feedback link carries, read when the viewer chooses to send feedback.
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
  /** The original media, since the store substitutes the live edge for an infinite duration. */
  media?: Media | null | undefined;
  playback?: Pick<MediaPlaybackState, 'paused' | 'ended' | 'waiting'> | undefined;
  time?: Pick<MediaTimeState, 'currentTime' | 'duration'> | undefined;
  error?: ErrorLike | null | undefined;
  /** The player's locale, such as `en` or `pt-BR`. */
  locale?: string | undefined;
  /** The page's origin. Only an `http:` or `https:` origin is sent, never the page path. */
  origin?: string | undefined;
}

/**
 * Puts player details in a fresh URL fragment so the browser never requests them from the site. Preserves the form's
 * own query parameters.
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

  const params = new URLSearchParams();

  for (const [name, value] of Object.entries(getFeedbackParams(details))) {
    if (value !== undefined) params.set(name, value);
  }

  url.hash = params.toString();
  return url.href;
}

function getFeedbackParams(details: FeedbackDetails) {
  const { playback, time, error, media } = details;
  const live =
    (isMediaStreamTypeCapable(media) && media.streamType === MediaStreamTypes.LIVE) ||
    (isMediaSeekCapable(media) && media.duration === Number.POSITIVE_INFINITY);
  const duration = !live && time && Number.isFinite(time.duration) && time.duration > 0 ? time.duration : undefined;

  return {
    source: 'player',
    version: details.version,
    platform: details.platform,
    media: details.engine,
    type: (details.currentSrc && resolveMimeType(details.currentSrc)) || undefined,
    state: playback && getPlaybackState(playback, error),
    time: time && Number.isFinite(time.currentTime) ? formatSeconds(time.currentTime) : undefined,
    duration: duration === undefined ? undefined : formatSeconds(duration),
    // Adapter messages can contain signed source URLs.
    error: error ? String(error.code) : undefined,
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
