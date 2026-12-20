import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import FeedbackForm from '../FeedbackForm';

const ENDPOINT = 'https://feedback.example/v1/feedback';

function openWith(fragment: string) {
  window.history.replaceState(null, '', '/feedback');
  window.feedbackParams = fragment;
}

function stubPostHog() {
  const posthog = { init: vi.fn(), capture: vi.fn() };

  window.posthog = posthog;

  return posthog;
}

function mockFetch(response: Response) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
}

function sentBody(fetch: ReturnType<typeof mockFetch>) {
  return JSON.parse(String(fetch.mock.calls[0]?.[1]?.body));
}

describe('FeedbackForm', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete window.posthog;
    delete window.feedbackParams;
    window.history.replaceState(null, '', '/');
  });

  it('asks readers to leave out personal information before they write', () => {
    openWith('');
    render(<FeedbackForm endpoint={ENDPOINT} />);

    const form = screen.getByRole('link', { name: 'Privacy Notice' }).closest('form');

    expect(form?.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(form?.getAttribute('aria-describedby') ?? '')?.textContent).toContain(
      "Please don't include personal or sensitive information."
    );
  });

  it('asks readers to leave out personal information before they write', () => {
    openWith('');
    render(<FeedbackForm endpoint={ENDPOINT} />);

    const form = screen.getByRole('link', { name: 'Privacy Notice' }).closest('form');

    expect(document.getElementById(form?.getAttribute('aria-describedby') ?? '')?.textContent).toContain(
      "Please don't include personal or sensitive information."
    );
  });

  it('sends the message with the player details the reader kept', async () => {
    openWith('source=player&version=10.2.0&media=hls&error=4&site=https%3A%2F%2Fpublisher.example');
    const fetch = mockFetch(Response.json({ ok: true }, { status: 202 }));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    expect(screen.getByText('https://publisher.example')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Remove media' }));
    await user.type(screen.getByLabelText('Your message'), 'Captions drift');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    await screen.findByText('Thanks for your feedback');
    expect(fetch.mock.calls[0]?.[0]).toBe(ENDPOINT);
    expect(sentBody(fetch)).toEqual({
      message: 'Captions drift',
      category: 'problem',
      source: 'player',
      diagnostics: { playerVersion: '10.2.0', error: { code: 4 }, site: 'https://publisher.example' },
    });
  });

  it('shows error zero and sends neither hidden duration nor raw error text', async () => {
    openWith('source=player&duration=600&error=0&errorMessage=private');
    const fetch = mockFetch(Response.json({ ok: true }, { status: 202 }));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    expect(screen.getByText('0').closest('.ph-no-capture')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Remove error' }));
    await user.type(screen.getByLabelText('Your message'), 'Playback failed');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    await screen.findByText('Thanks for your feedback');
    expect(sentBody(fetch).diagnostics).toEqual({});
  });

  it('sends docs feedback with the page it came from', async () => {
    openWith('page=%2Fdocs%2Fguides%2Fskins');
    const fetch = mockFetch(Response.json({ ok: true }, { status: 202 }));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    expect(screen.getByText('/docs/guides/skins')).toBeTruthy();
    expect(screen.getByText(navigator.userAgent)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Suggestion' }));
    await user.type(screen.getByLabelText('Your message'), 'More examples please');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch)).toEqual({
      message: 'More examples please',
      category: 'suggestion',
      source: 'docs',
      diagnostics: { pageUrl: `${window.location.origin}/docs/guides/skins` },
    });
  });

  it('leaves the page out when the reader removes it', async () => {
    openWith('page=%2Fdocs%2Fguides%2Fskins');
    const fetch = mockFetch(Response.json({ ok: true }, { status: 202 }));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    expect(screen.getByText(/Remove any details/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Remove page' }));

    // Only the browser row is left, which can't be removed, so the form stops offering to remove details.
    expect(screen.queryByText(/Remove any/)).toBeNull();

    await user.type(screen.getByLabelText('Your message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentBody(fetch).diagnostics).toEqual({});
  });

  it('tells the reader when to try again after a rate limit', async () => {
    openWith('');
    mockFetch(Response.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '300' } }));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    await user.type(screen.getByLabelText('Your message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Try again in 5 minutes');
  });

  it('locks the submission while sending and allows edits again on failure', async () => {
    openWith('source=player&media=hls');
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      finish = resolve;
    });

    vi.spyOn(globalThis, 'fetch').mockReturnValue(pending);
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    const message = screen.getByLabelText('Your message');
    const category = screen.getByRole('button', { name: 'Suggestion' });
    const remove = screen.getByRole('button', { name: 'Remove media' });

    await user.type(message, 'Captions drift');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    expect(message).toBeDisabled();
    expect(category).toBeDisabled();
    expect(remove).toBeDisabled();

    finish(new Response(null, { status: 503 }));
    await screen.findByText(/couldn't send your feedback/);
    expect(message).toBeEnabled();
    expect(category).toBeEnabled();
    expect(remove).toBeEnabled();
  });

  it('keeps the message when sending fails', async () => {
    openWith('');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    await user.type(screen.getByLabelText('Your message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    expect((await screen.findByRole('alert')).textContent).toContain("couldn't reach");
    // SAFETY: the label belongs to the form's only textarea.
    expect((screen.getByLabelText('Your message') as HTMLTextAreaElement).value).toBe('Hello');
  });

  it('asks for a message instead of sending only spaces', async () => {
    openWith('');
    const fetch = mockFetch(Response.json({ ok: true }, { status: 202 }));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    const textarea = screen.getByLabelText('Your message');

    await user.type(textarea, '   ');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    expect(screen.getByRole('alert').textContent).toBe('Write a message before sending.');
    expect(document.activeElement).toBe(textarea);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('clears the error once the reader edits the message', async () => {
    openWith('');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    await user.type(screen.getByLabelText('Your message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));
    expect((await screen.findByRole('alert')).textContent).toContain("couldn't reach");

    await user.type(screen.getByLabelText('Your message'), '!');

    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it('gives up when the service takes too long', async () => {
    openWith('');
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError'));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    await user.type(screen.getByLabelText('Your message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    expect((await screen.findByRole('alert')).textContent).toContain("didn't respond");
    expect(fetch.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
    expect(screen.getByRole('button', { name: 'Send feedback' })).toBeTruthy();
  });

  it('reports failed sends to analytics without the message', async () => {
    openWith('source=player&version=10.2.0');
    const posthog = stubPostHog();

    mockFetch(Response.json({ error: 'unavailable' }, { status: 503 }));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    await user.type(screen.getByLabelText('Your message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    await screen.findByText(/couldn't send your feedback/);
    expect(posthog.capture).toHaveBeenCalledWith('feedback_send_failed', {
      reason: 'unavailable',
      status: 503,
      source: 'player',
    });
  });

  it("doesn't report a successful send", async () => {
    openWith('');
    const posthog = stubPostHog();

    mockFetch(Response.json({ ok: true }, { status: 202 }));
    const user = userEvent.setup();

    render(<FeedbackForm endpoint={ENDPOINT} />);

    await user.type(screen.getByLabelText('Your message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send feedback' }));

    await screen.findByText('Thanks for your feedback');
    expect(posthog.capture).not.toHaveBeenCalled();
  });
});
