/**
 * Players link to the feedback form on videojs.org. In the sandbox, those links go to the docs site that matches where
 * the sandbox runs instead, so the whole flow can be tried before it ships: the local docs site in development, and the
 * same pull request's docs site preview on a Vercel preview. Anywhere else, the links are left alone.
 *
 * The docs site does the same for its own pages in `site/src/utils/feedback-links.ts`. Change both together.
 */

const PRODUCTION_FORM = new URL('https://videojs.org/feedback');

/** `pnpm dev` serves the docs site here. */
const LOCAL_DOCS_ORIGIN = 'http://localhost:4321';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

export interface SandboxLocation {
  hostname: string;
  /** The pull request a Vercel preview was built for, or empty. */
  pullRequest: string;
}

/** The docs site whose form the sandbox's feedback links should open, or `undefined` to keep videojs.org. */
export function feedbackFormOrigin({ hostname, pullRequest }: SandboxLocation): string | undefined {
  if (LOCAL_HOSTNAMES.has(hostname)) return LOCAL_DOCS_ORIGIN;

  if (/^\d+$/.test(pullRequest)) return `https://deploy-preview-${pullRequest}--vjs10-site.netlify.app`;

  return undefined;
}

/** `href` on `origin` instead, keeping the details the player added, when it's a link to the videojs.org form. */
export function retargetFeedbackHref(href: string, origin: string): string | undefined {
  let url: URL;

  try {
    url = new URL(href);
  } catch {
    return undefined;
  }

  if (url.origin !== PRODUCTION_FORM.origin || url.pathname !== PRODUCTION_FORM.pathname) return undefined;

  return `${origin}${url.pathname}${url.search}${url.hash}`;
}

/**
 * Sends the players' feedback links on this page to the matching docs site. Runs before a link is shown, focused or
 * followed, after the player has added its details.
 */
export function initializeFeedbackLinks(): void {
  const origin = feedbackFormOrigin({ hostname: location.hostname, pullRequest: __SANDBOX_PULL_REQUEST__ });
  if (!origin) return;

  const retarget = (event: Event) => {
    // Skins render their menus in shadow DOM, so look along the event's whole path for the link.
    const link = event.composedPath().find((target) => target instanceof HTMLAnchorElement);
    if (!link) return;

    const href = retargetFeedbackHref(link.href, origin);

    if (href) link.href = href;
  };

  for (const type of ['pointerover', 'focusin', 'click', 'auxclick']) {
    document.addEventListener(type, retarget, { capture: true });
  }
}
