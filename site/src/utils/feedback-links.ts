import { PRODUCTION_URL } from '@/consts';

const FEEDBACK_PATH = '/feedback';

/**
 * Players link to the feedback form on videojs.org. Returns the same link on `origin` instead, keeping the details the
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

function pointAtThisSite(event: Event): void {
  // Players can render their menus in shadow DOM, so look along the event's whole path for the link.
  const link = event.composedPath().find((target) => target instanceof HTMLAnchorElement);
  if (!link) return;

  const href = localFeedbackHref(link.href, location.origin);

  if (href) link.href = href;
}

/**
 * Sends the players' feedback links on this page to this site's form. Runs before the link is shown, focused or
 * followed, after the player has added its details.
 */
export function initializeFeedbackLinks(): void {
  if (location.origin === PRODUCTION_URL.origin) return;

  for (const type of ['pointerover', 'focusin', 'click', 'auxclick']) {
    document.addEventListener(type, pointAtThisSite, { capture: true });
  }
}
