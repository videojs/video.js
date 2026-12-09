import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { type FetchOptions, HttpStatusError, type Resource } from '../fetch';
import { fetchWithRetry, retryFetch } from '../retry';

// Zero backoff keeps the tests instant; the policy's shape is what's under test, not its wall-clock timing.
const FAST = { maxRetries: 2, baseDelayMs: 0, firstByteTimeoutMs: 1000 };
const open = () => new AbortController().signal;

describe('fetchWithRetry', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns the first successful response without retrying', async () => {
    const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }));

    vi.stubGlobal('fetch', fetchMock);

    expect((await fetchWithRetry('https://x', {}, open(), FAST)).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not retry a 4xx — hands it back for the caller to surface', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 403 }));

    vi.stubGlobal('fetch', fetchMock);

    expect((await fetchWithRetry('https://x', {}, open(), FAST)).status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a 5xx and returns the eventual success', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));

    vi.stubGlobal('fetch', fetchMock);

    expect((await fetchWithRetry('https://x', {}, open(), FAST)).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns the last 5xx once the retry budget is spent', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 500 }));

    vi.stubGlobal('fetch', fetchMock);

    expect((await fetchWithRetry('https://x', {}, open(), FAST)).status).toBe(500);
    expect(fetchMock).toHaveBeenCalledTimes(3); // first attempt + maxRetries
  });

  it('retries a network error and rethrows after exhaustion', async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError('network down');
    });

    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchWithRetry('https://x', {}, open(), FAST)).rejects.toThrow('network down');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('propagates a caller abort without retrying', async () => {
    const controller = new AbortController();
    const reason = new Error('source replaced');
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      controller.abort(reason);

      // SAFETY: fetchWithRetry supplies its combined signal on every attempt.
      throw (init.signal as AbortSignal).reason;
    });

    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchWithRetry('https://x', {}, controller.signal, FAST)).rejects.toBe(reason);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries when the first-byte timeout fires', async () => {
    const policy = { maxRetries: 1, baseDelayMs: 0, firstByteTimeoutMs: 10 };
    const fetchMock = vi
      .fn()
      // First attempt hangs until its (timeout-combined) signal aborts.
      .mockImplementationOnce(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            (init.signal as AbortSignal).addEventListener(
              'abort',
              () => reject(new DOMException('t', 'TimeoutError')),
              {
                once: true,
              }
            );
          })
      )
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));

    vi.stubGlobal('fetch', fetchMock);

    expect((await fetchWithRetry('https://x', {}, open(), policy)).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('retryFetch', () => {
  const resource: Resource = { url: 'https://cdn.example.com/seg0.m4s' };
  const statusError = (status: number) => new HttpStatusError('fetchStream', { status, statusText: '' }, resource.url);

  it('retries a network error and returns the eventual result', async () => {
    const base = vi.fn().mockRejectedValueOnce(new TypeError('network down')).mockResolvedValueOnce('body');

    expect(await retryFetch(base, FAST)(resource)).toBe('body');
    expect(base).toHaveBeenCalledTimes(2);
  });

  it('retries a 5xx', async () => {
    const base = vi.fn().mockRejectedValueOnce(statusError(503)).mockResolvedValueOnce('body');

    expect(await retryFetch(base, FAST)(resource)).toBe('body');
    expect(base).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 4xx', async () => {
    const error = statusError(404);
    const base = vi.fn().mockRejectedValue(error);

    await expect(retryFetch(base, FAST)(resource)).rejects.toBe(error);
    expect(base).toHaveBeenCalledTimes(1);
  });

  it('does not retry a failure that is not a transport failure', async () => {
    const base = vi.fn().mockRejectedValue(new Error('Response has no body'));

    await expect(retryFetch(base, FAST)(resource)).rejects.toThrow('Response has no body');
    expect(base).toHaveBeenCalledTimes(1);
  });

  it('rethrows the last error once the retry budget is spent', async () => {
    const base = vi.fn().mockRejectedValue(new TypeError('network down'));

    await expect(retryFetch(base, FAST)(resource)).rejects.toThrow('network down');
    expect(base).toHaveBeenCalledTimes(3); // first attempt + maxRetries
  });

  it('retries a first-byte timeout', async () => {
    const base = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('No response headers in time', 'TimeoutError'))
      .mockResolvedValueOnce('body');

    expect(await retryFetch(base, FAST)(resource)).toBe('body');
    expect(base).toHaveBeenCalledTimes(2);
  });

  it("passes the caller's options through to every attempt", async () => {
    const controller = new AbortController();
    const options: FetchOptions = { signal: controller.signal, credentials: 'include' };
    const base = vi.fn().mockRejectedValueOnce(new TypeError('network down')).mockResolvedValueOnce('body');

    await retryFetch(base, FAST)(resource, options);

    expect(base.mock.calls.map(([, passed]) => passed)).toEqual([options, options]);
  });

  it('does not retry once the caller has aborted', async () => {
    const controller = new AbortController();
    const base = vi.fn(async (_resource: Resource, _options?: FetchOptions) => {
      controller.abort();
      throw new TypeError('aborted mid-request');
    });

    await expect(retryFetch(base, FAST)(resource, { signal: controller.signal })).rejects.toThrow();
    expect(base).toHaveBeenCalledTimes(1);
  });

  it('ends a backoff wait when the caller aborts', async () => {
    const controller = new AbortController();
    const base = vi.fn().mockRejectedValue(new TypeError('network down'));
    const pending = retryFetch(base, { maxRetries: 3, baseDelayMs: 60_000 })(resource, { signal: controller.signal });

    await vi.waitFor(() => expect(base).toHaveBeenCalledTimes(1));
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(base).toHaveBeenCalledTimes(1);
  });
  it('retries whatever a custom shouldRetry accepts', async () => {
    const base = vi.fn().mockRejectedValueOnce(statusError(404)).mockResolvedValueOnce('body');
    const shouldRetry = vi.fn((error: unknown) => error instanceof HttpStatusError);

    expect(await retryFetch(base, FAST, { shouldRetry })(resource)).toBe('body');
    expect(shouldRetry).toHaveBeenCalledTimes(1);
    expect(base).toHaveBeenCalledTimes(2);
  });

  it('waits through a custom wait with the policy backoff', async () => {
    const base = vi.fn().mockRejectedValue(new TypeError('network down'));
    const wait = vi.fn(async (_ms: number, _signal: AbortSignal) => {});

    await expect(retryFetch(base, { maxRetries: 2, baseDelayMs: 100 }, { wait })(resource)).rejects.toThrow();
    expect(wait.mock.calls.map(([ms]) => ms)).toEqual([100, 200]);
  });
});
