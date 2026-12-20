import Button from '@/components/Button';
import SegmentedControl from '@/components/SegmentedControl';
import { DETAIL_ROWS } from '@/utils/feedback';

import { CATEGORIES, DIAGNOSTICS_HINTS, PrivacyNotice } from './FeedbackForm';

// A docs link's one detail, after the player's.
const ROWS = [...DETAIL_ROWS, { param: 'page', label: 'Page' }];

/**
 * A disabled stand-in for `FeedbackForm`, rendered on the server while the form loads. It mirrors the form's layout,
 * and an inline script fills its diagnostics from the link the reader arrived with, so each row wraps as it will in the
 * form and the page doesn't move when the form replaces it.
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
          {ROWS.map(({ param, label }) => (
            <li key={param} data-param={param} hidden className="text-p3 flex items-center gap-3 px-3 py-2">
              <span className="w-32 shrink-0 font-semibold">{label}</span>
              <span data-value className="min-w-0 flex-1 wrap-anywhere opacity-60" />
              {/* Holds the place of the row's remove button, which sets the height of a one-line row. */}
              <span className="size-7 shrink-0" />
            </li>
          ))}
          <li className="text-p3 flex items-center gap-3 px-3 py-2">
            <span className="w-32 shrink-0 font-semibold">Browser</span>
            <span data-browser className="min-w-0 flex-1 wrap-anywhere opacity-60" />
          </li>
        </ul>
      </div>

      <PrivacyNotice />

      <div>
        <Button loading>Send feedback</Button>
      </div>

      {/* Runs as the page is parsed, before the form loads; the server can't see the link's fragment. */}
      <script dangerouslySetInnerHTML={{ __html: `(${fillFromLink.toString()})()` }} />
    </div>
  );
}

/**
 * Fills in the details the link carries, the hint the form shows with them, and the browser, so the skeleton's rows
 * wrap as the form's will. Inlined into the page, so it can't reference anything outside itself.
 */
function fillFromLink() {
  const root = document.currentScript?.parentElement;
  if (!root) return;

  const params = new URLSearchParams(location.hash.slice(1));
  const player = params.get('source') === 'player';
  let filled = false;

  // Close to how `readFeedbackLink` and `detailRows` show each value; a value they'd reject still shows here, which is rare.
  function shown(param: string): string | undefined {
    const value = params.get(param)?.trim();
    if (!value || player === (param === 'page')) return undefined;

    try {
      if (param === 'site') {
        const url = new URL(value);

        return /^https?:$/.test(url.protocol) ? url.origin : undefined;
      }

      if (param === 'page') return value.startsWith('/') ? new URL(value, location.origin).pathname : undefined;
    } catch {
      return undefined;
    }

    return value;
  }

  root.querySelectorAll<HTMLElement>('[data-param]').forEach((row) => {
    const value = shown(row.dataset.param ?? '');
    const cell = row.querySelector('[data-value]');

    row.hidden = !value;

    if (value && cell) cell.textContent = value;

    filled ||= Boolean(value);
  });

  const hint = root.querySelector<HTMLElement>(`[data-hint="${player ? 'player' : 'docs'}"]`);

  if (hint && filled) hint.hidden = false;

  const browser = root.querySelector('[data-browser]');

  if (browser) browser.textContent = navigator.userAgent;
}
