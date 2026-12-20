import Button from '@/components/Button';
import SegmentedControl from '@/components/SegmentedControl';

import { CATEGORIES, DIAGNOSTICS_HINTS, PrivacyNotice } from './FeedbackForm';

/** The most rows a player link can fill, one per detail `detailRows` lists. */
const MAX_DETAIL_ROWS = 9;

/**
 * A disabled stand-in for `FeedbackForm`, rendered on the server while the form loads. It mirrors the form's layout,
 * and an inline script sizes its diagnostics to the link the reader arrived with, so the page doesn't move when the
 * form replaces it.
 */
export default function FeedbackFormSkeleton() {
  return (
    <div className="ph-no-capture grid gap-6" aria-busy="true">
      <p role="status" className="sr-only">
        Loading the feedback form…
      </p>

      <fieldset disabled className="grid gap-2">
        <legend className="mb-2 font-semibold">What kind of feedback is it?</legend>
        <SegmentedControl pending value={null} onChange={() => {}} options={CATEGORIES} aria-label="Feedback type" />
      </fieldset>

      <textarea
        disabled
        aria-label="Your message"
        rows={6}
        className="corner-squircle border-line bg-surface text-p3 w-full cursor-wait resize-none rounded-lg border px-3 py-2 opacity-60 shadow-xs"
      />

      <div className="grid gap-2">
        <h2 className="font-semibold">Diagnostics</h2>
        <p className="text-p3">
          <span data-hint="player" hidden>
            {DIAGNOSTICS_HINTS.player}{' '}
          </span>
          <span data-hint="docs" hidden>
            {DIAGNOSTICS_HINTS.docs}{' '}
          </span>
          {DIAGNOSTICS_HINTS.browser}
        </p>
        <ul aria-hidden="true" className="corner-squircle border-line divide-line divide-y rounded-lg border">
          {Array.from({ length: MAX_DETAIL_ROWS }, (_, index) => (
            <li key={index} data-detail-row hidden className="text-p3 flex items-center gap-3 px-3 py-2">
              <span className="w-32 shrink-0">
                <Bar className="w-24" />
              </span>
              <Bar className={index % 2 ? 'w-1/4' : 'w-1/3'} />
              {/* Holds the place of the row's remove button, which sets its height. */}
              <span className="ml-auto size-7 shrink-0" />
            </li>
          ))}
          <li className="text-p3 flex items-center gap-3 px-3 py-2">
            <span className="w-32 shrink-0 font-semibold">Browser</span>
            <span data-browser className="min-w-0 flex-1 break-words opacity-60" />
          </li>
        </ul>
      </div>

      <PrivacyNotice />

      <div>
        <Button loading>Send feedback</Button>
      </div>

      {/* Runs as the page is parsed, before the form loads; the server can't see the link's fragment. */}
      <script dangerouslySetInnerHTML={{ __html: `(${sizeToLink.toString()})()` }} />
    </div>
  );
}

/**
 * Shows as many placeholder rows as the link has details, the hint the form will show with them, and the browser, which
 * reads the same here as in the form. Inlined into the page, so it can't reference anything outside itself.
 */
function sizeToLink() {
  const root = document.currentScript?.parentElement;
  if (!root) return;

  const params = new URLSearchParams(window.feedbackParams ?? '');
  const player = params.get('source') === 'player';
  // The parameters `readFeedbackLink` turns into rows. A value it would reject still counts here, which is rare.
  const keys = player ? ['site', 'version', 'platform', 'media', 'type', 'state', 'time', 'error', 'locale'] : ['page'];
  const count = keys.filter((key) => params.get(key)?.trim()).length;

  root.querySelectorAll<HTMLElement>('[data-detail-row]').forEach((row, index) => {
    row.hidden = index >= count;
  });

  const hint = root.querySelector<HTMLElement>(`[data-hint="${player ? 'player' : 'docs'}"]`);

  if (hint && count > 0) hint.hidden = false;

  const browser = root.querySelector('[data-browser]');

  if (browser) browser.textContent = navigator.userAgent;
}

/** A grey line standing in for text that isn't known yet. */
function Bar({ className }: { className: string }) {
  return (
    <span
      className={`bg-line block h-[calc(1lh-0.25rem)] shrink-0 animate-pulse rounded-sm motion-reduce:animate-none ${className}`}
    />
  );
}
