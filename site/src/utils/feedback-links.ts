import { PRODUCTION_URL } from '@/consts';

const FEEDBACK_PATH = '/feedback';

/**
 * Players open the feedback form on videojs.org. Returns the same link on `origin` instead, keeping the details the
 * player added, so previews and local development open their own copy of the form. Returns `undefined` for any other
 * link, or when `origin` is videojs.org already.
 *
 * The sandbox does the same in `apps/sandbox/app/shared/feedback-links.ts`, pointing at the docs site instead of
 * itself. Change both together.
 */
export function localFeedbackHref(href: string, origin: string): string | undefined {
  if (origin === PRODUCTION_URL.origin) return undefined;

  let url: URL;

  try {
    url = new URL(href);
  } catch {
    return undefined;
  }

  if (url.origin !== PRODUCTION_URL.origin || url.pathname !== FEEDBACK_PATH) return undefined;

  return `${origin}${url.pathname}${url.search}${url.hash}`;
}

/**
 * Sends the players' feedback buttons on this page to this site's form. Players open the form with `window.open`, so
 * this wraps it.
 */
export function initializeFeedbackLinks(): void {
  if (location.origin === PRODUCTION_URL.origin) return;

  const open = window.open.bind(window);

  window.open = (url, ...rest) => open((url && localFeedbackHref(String(url), location.origin)) ?? url, ...rest);
}
