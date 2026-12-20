import type { Media } from '@videojs/media';
import { getMediaEngineName } from '@videojs/media/dom';

import type { FeedbackDetails } from '../../core/ui/feedback-button/url';
import { selectError, selectPlayback, selectSource, selectTime } from '../store/selectors';

/** @internal */
export interface PlayerFeedbackContext {
  version: string;
  platform: FeedbackDetails['platform'];
  media: Media | null | undefined;
  locale: string | undefined;
}

/**
 * Reads the details a feedback link carries from the player's state as it is now.
 *
 * @internal
 */
export function getPlayerFeedbackDetails(state: object, context: PlayerFeedbackContext): FeedbackDetails {
  const { media } = context;

  return {
    version: context.version,
    platform: context.platform,
    media,
    engine: getMediaEngineName(media),
    currentSrc: selectSource(state)?.currentSrc,
    playback: selectPlayback(state),
    time: selectTime(state),
    error: selectError(state)?.error,
    locale: context.locale,
    origin: location.origin,
  };
}

/**
 * Opens the feedback form in a new tab. The details are in the URL's fragment, so the form's server never sees them,
 * and no referrer is sent.
 *
 * @internal
 */
export function openFeedbackForm(href: string): void {
  window.open(href, '_blank', 'noopener,noreferrer');
}
