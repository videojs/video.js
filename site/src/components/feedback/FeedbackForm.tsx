import clsx from 'clsx';
import { useId, useRef, useState } from 'react';

import X from '@/assets/icons/x.svg?react';
import SegmentedControl from '@/components/SegmentedControl';
import { trackEvent, type FeedbackFailureReason } from '@/utils/analytics-events';
import {
  detailRows,
  readFeedbackLink,
  removeDetail,
  type FeedbackCategory,
  type FeedbackDetails,
  type FeedbackLink,
  type FeedbackSource,
} from '@/utils/feedback';

const MAX_MESSAGE_LENGTH = 5000;

// Long enough for a slow connection, short enough that nobody is left watching "Sending…".
const SEND_TIMEOUT_MS = 15_000;

const CATEGORIES: { value: FeedbackCategory; label: string }[] = [
  { value: 'problem', label: 'Problem' },
  { value: 'suggestion', label: 'Suggestion' },
  { value: 'other', label: 'Other' },
];

type Status = { state: 'idle' } | { state: 'sending' } | { state: 'sent' } | { state: 'failed'; message: string };

interface Row {
  key: string;
  label: string;
  value: string;
  remove: () => void;
}

interface FeedbackFormProps {
  /** The feedback service's submission URL. */
  endpoint: string;
}

export default function FeedbackForm({ endpoint }: FeedbackFormProps) {
  const messageId = useId();
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const noticeId = useId();
  // The form renders only in the browser (`client:only`), so the link can be read on the first render.
  const [link] = useState<FeedbackLink>(() => readFeedbackLink(window.feedbackParams ?? '', window.location.origin));
  const [details, setDetails] = useState<FeedbackDetails>(link.details);
  const [pageUrl, setPageUrl] = useState(link.pageUrl);
  const [category, setCategory] = useState<FeedbackCategory>(link.source === 'player' ? 'problem' : 'other');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<Status>({ state: 'idle' });

  const rows: Row[] =
    link.source === 'player'
      ? detailRows(details).map((row) => ({
          ...row,
          remove: () => setDetails((current) => removeDetail(current, row.key)),
        }))
      : pageUrl
        ? [{ key: 'page', label: 'Page', value: new URL(pageUrl).pathname, remove: () => setPageUrl(undefined) }]
        : [];

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (status.state === 'sending') return;

    // `required` lets a message of only spaces through, and the service would reject it.
    if (!message.trim()) {
      setStatus({ state: 'failed', message: 'Write a message before sending.' });
      messageRef.current?.focus();
      return;
    }

    setStatus({ state: 'sending' });

    let failure: Failure | undefined;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          category,
          source: link.source,
          diagnostics: link.source === 'player' ? details : { pageUrl },
          website: website || undefined,
        }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });

      if (!response.ok) failure = responseFailure(response);
    } catch (error) {
      failure =
        error instanceof DOMException && error.name === 'TimeoutError'
          ? { reason: 'timeout', message: "The feedback service didn't respond. Try again in a minute." }
          : {
              reason: 'network',
              message: "We couldn't reach the feedback service. Check your connection and try again.",
            };
    }

    if (!failure) {
      setStatus({ state: 'sent' });
      return;
    }

    setStatus({ state: 'failed', message: failure.message });
    trackEvent('feedback_send_failed', { reason: failure.reason, status: failure.status, source: link.source });
  }

  if (status.state === 'sent') {
    return (
      <div className="corner-squircle border-line rounded-lg border p-6" role="status">
        <h2 className="font-display text-h3 mb-2 uppercase">Thanks for your feedback</h2>
        <p className="mb-5">It's on its way to the Video.js maintainers.</p>
        <button
          type="button"
          onClick={() => {
            setMessage('');
            setStatus({ state: 'idle' });
          }}
          className={BUTTON_CLASS}
        >
          Send more feedback
        </button>
      </div>
    );
  }

  const sending = status.state === 'sending';

  return (
    <form
      onSubmit={submit}
      className="ph-no-capture grid gap-6"
      aria-describedby={noticeId}
      data-ph-capture-attribute-location="feedback-form"
    >
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">What kind of feedback is it?</legend>
        <SegmentedControl
          disabled={sending}
          value={category}
          onChange={setCategory}
          options={CATEGORIES}
          aria-label="Feedback type"
        />
      </fieldset>

      <div className="grid gap-2">
        {/* The placeholder does the prompting; the label is for screen readers. */}
        <label htmlFor={messageId} className="sr-only">
          Your message
        </label>
        <textarea
          id={messageId}
          ref={messageRef}
          disabled={sending}
          required
          rows={6}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={messagePlaceholder(link.source, category, Boolean(details.error))}
          value={message}
          onChange={(event) => {
            setMessage(event.target.value);

            // The error was about what they sent; once they change it, it no longer applies.
            if (status.state === 'failed') setStatus({ state: 'idle' });
          }}
          // One line of text plus the vertical padding and border, so resizing can't hide the text entirely.
          style={{ minHeight: 'calc(1lh + 1rem + 2px)' }}
          className="corner-squircle border-line bg-surface text-p3 placeholder:text-muted intent:border-line-strong focus-visible:border-line-strong w-full resize-y rounded-lg border px-3 py-2 shadow-xs"
        />
      </div>

      <div className="grid gap-2">
        <h2 className="font-semibold">Diagnostics</h2>
        <p className="text-p3">
          {rows.length > 0 &&
            (link.source === 'player'
              ? "Details from the player you came from, to help us find the problem. Remove any you'd rather not send. "
              : "Remove any details you'd rather not send. ")}
          Your browser always sends its name and version.
        </p>
        <ul className="corner-squircle border-line divide-line divide-y rounded-lg border">
          {rows.map((row) => (
            <li key={row.key} className="text-p3 flex items-center gap-3 px-3 py-2">
              <span className="w-32 shrink-0 font-semibold">{row.label}</span>
              <span className="min-w-0 flex-1 break-words">{row.value}</span>
              <button
                type="button"
                disabled={sending}
                onClick={row.remove}
                aria-label={`Remove ${row.label.toLowerCase()}`}
                className="corner-squircle text-muted intent:bg-hover intent:text-current flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
          {/* The browser sends this with every request, so it can't be removed. */}
          <li className="text-p3 flex items-center gap-3 px-3 py-2">
            <span className="w-32 shrink-0 font-semibold">Browser</span>
            <span className="min-w-0 flex-1 break-words">{navigator.userAgent}</span>
          </li>
        </ul>
      </div>

      {/* Hidden from people; a bot that fills it is dropped by the service. */}
      <div aria-hidden="true" className="absolute" style={{ left: '-9999px' }}>
        <label>
          Website
          <input
            type="text"
            tabIndex={-1}
            disabled={sending}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </label>
      </div>

      <p id={noticeId} className="text-p3">
        Your feedback goes to the Video.js maintainers, not the website you were on. Please don't include personal
        information. See our{' '}
        <a href="/privacy#information-collected-when-you-send-feedback" className="intent:decoration-gold underline">
          privacy notice
        </a>
        .
      </p>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={sending} className={clsx(BUTTON_CLASS, sending && 'cursor-progress')}>
          {sending ? 'Sending…' : 'Send feedback'}
        </button>
        <p role="alert" className="text-p3">
          {status.state === 'failed' ? status.message : null}
        </p>
      </div>
    </form>
  );
}

// The site's primary button, as in the Mux uploader: dark, turning to the reader's accent colour on hover and focus.
const BUTTON_CLASS =
  'bg-faded-black text-manila-light dark:bg-manila-light dark:text-faded-black text-p3 intent:bg-accent intent:text-faded-black corner-squircle inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg px-5 font-semibold shadow-sm transition select-none disabled:cursor-not-allowed disabled:opacity-60';

/** An example of useful feedback for the kind the reader picked, since a blank box gets "it's broken". */
function messagePlaceholder(source: FeedbackSource, category: FeedbackCategory, hasError: boolean): string {
  if (category === 'suggestion') {
    return source === 'docs'
      ? 'For example: an example of using captions with React would help.'
      : 'For example: I’d like a way to change the playback speed from the keyboard.';
  }

  if (category === 'problem') {
    if (source === 'docs') return 'For example: the install command on this page fails with a 404.';

    return hasError
      ? 'For example: I switched to the 1080p version, and the video stopped with this error.'
      : 'For example: after I skipped ahead, the video froze but the sound kept playing.';
  }

  return source === 'docs'
    ? 'What were you looking for, and was anything missing or unclear?'
    : 'Tell us what’s on your mind.';
}

interface Failure {
  reason: FeedbackFailureReason;
  message: string;
  status?: number;
}

function responseFailure(response: Response): Failure {
  const { status } = response;

  if (status === 429) {
    const minutes = Math.ceil(Number(response.headers.get('retry-after') || 60) / 60);

    return {
      reason: 'rate_limited',
      status,
      message: `You've sent a lot of feedback recently. Try again in ${minutes === 1 ? 'a minute' : `${minutes} minutes`}.`,
    };
  }

  if (status === 400 || status === 413) {
    return {
      reason: 'rejected',
      status,
      message: 'Something in the form wasn’t accepted. Check your message and try again.',
    };
  }

  return { reason: 'unavailable', status, message: "We couldn't send your feedback. Try again in a minute." };
}
