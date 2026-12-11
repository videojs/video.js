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

  it.each([400, 401, 403, 404, 410])('does not retry a %i', async (status) => {
    const error = statusError(status);
    const base = vi.fn().mockRejectedValue(error);

    await expect(retryFetch(base, FAST)(resource)).rejects.toBe(error);
    expect(base).toHaveBeenCalledTimes(1);
  });

  it.each([408, 429])('retries a %i', async (status) => {
    const base = vi.fn().mockRejectedValueOnce(statusError(status)).mockResolvedValueOnce('body');

    expect(await retryFetch(base, FAST)(resource)).toBe('body');
    expect(base).toHaveBeenCalledTimes(2);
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
  describe('a streamed body', () => {
    /** A byte stream yielding `chunks`, then failing with `failure` if one is given. */
    async function* stream(chunks: number[][], failure?: Error) {
      for (const chunk of chunks) yield new Uint8Array(chunk);

      if (failure) throw failure;
    }

    async function read(body: AsyncIterable<Uint8Array>): Promise<number[]> {
      const bytes: number[] = [];

      for await (const chunk of body) bytes.push(...chunk);

      return bytes;
    }

    it('resumes where it broke, so each byte arrives once', async () => {
      const base = vi
        .fn()
        .mockResolvedValueOnce(stream([[1, 2], [3]], new TypeError('connection reset')))
        .mockResolvedValueOnce(stream([[1], [2, 3, 4], [5]]));

      expect(await read(await retryFetch(base, FAST)(resource))).toEqual([1, 2, 3, 4, 5]);
      expect(base).toHaveBeenCalledTimes(2);
    });

    it('shares one retry budget with the request', async () => {
      const reset = new TypeError('connection reset');
      const base = vi
        .fn()
        .mockRejectedValueOnce(new TypeError('network down'))
        .mockResolvedValueOnce(stream([[1]], reset));

      await expect(read(await retryFetch(base, { maxRetries: 1, baseDelayMs: 0 })(resource))).rejects.toBe(reset);
      expect(base).toHaveBeenCalledTimes(2);
    });

    it('does not resume a failure that is not worth retrying', async () => {
      const failure = new Error('corrupt');
      const base = vi.fn().mockResolvedValueOnce(stream([[1]], failure));

      await expect(read(await retryFetch(base, FAST)(resource))).rejects.toBe(failure);
      expect(base).toHaveBeenCalledTimes(1);
    });

    it('does not resume once the caller has aborted', async () => {
      const controller = new AbortController();
      const base = vi.fn().mockResolvedValueOnce(stream([[1]], new TypeError('aborted mid-body')));
      const body = await retryFetch(base, FAST)(resource, { signal: controller.signal });

      controller.abort();

      await expect(read(body)).rejects.toThrow('aborted mid-body');
      expect(base).toHaveBeenCalledTimes(1);
    });

    it('fails when the retried body is shorter than what was already read', async () => {
      const base = vi
        .fn()
        .mockResolvedValueOnce(stream([[1, 2, 3]], new TypeError('connection reset')))
        .mockResolvedValueOnce(stream([[1, 2]]));

      await expect(read(await retryFetch(base, FAST)(resource))).rejects.toThrow('1 bytes short');
    });
  });

  it('retries whatever a custom shouldRetry accepts', async () => {
    const base = vi.fn().mockRejectedValueOnce(statusError(404)).mockResolvedValueOnce('body');
    const shouldRetry = vi.fn((error: unknown) => error instanceof HttpStatusError);

    expect(await retryFetch(base, FAST, { shouldRetry })(resource)).toBe('body');
    expect(shouldRetry).toHaveBeenCalledTimes(1);
    expect(base).toHaveBeenCalledTimes(2);
  });

  it('waits as long as Retry-After asks when that is longer than the backoff', async () => {
    const limited = (retryAfter: string) =>
      new HttpStatusError(
        'fetchStream',
        new Response(null, { status: 429, headers: { 'Retry-After': retryAfter } }),
        ''
      );
    const base = vi
      .fn()
      .mockRejectedValueOnce(limited('5'))
      .mockRejectedValueOnce(limited('0'))
      .mockResolvedValue('ok');
    const wait = vi.fn(async (_ms: number, _signal: AbortSignal) => {});

    expect(await retryFetch(base, { maxRetries: 2, baseDelayMs: 100 }, { wait })(resource)).toBe('ok');
    expect(wait.mock.calls.map(([ms]) => ms)).toEqual([5000, 200]);
  });

  it('caps a Retry-After at 30 seconds', async () => {
    const error = new HttpStatusError(
      'fetchStream',
      new Response(null, { status: 503, headers: { 'Retry-After': '600' } }),
      ''
    );
    const base = vi.fn().mockRejectedValueOnce(error).mockResolvedValue('ok');
    const wait = vi.fn(async (_ms: number, _signal: AbortSignal) => {});

    await retryFetch(base, FAST, { wait })(resource);
    expect(wait.mock.calls.map(([ms]) => ms)).toEqual([30_000]);
  });

  describe('while offline', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('waits for the connection to return without spending a retry', async () => {
      const online = { onLine: false };

      vi.stubGlobal('navigator', online);

      const base = vi.fn(async (_resource: Resource) => {
        if (!online.onLine) throw new TypeError('Failed to fetch');

        return 'body';
      });
      let reconnect = () => {};
      const waitForOnline = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            reconnect = () => {
              online.onLine = true;
              resolve();
            };
          })
      );

      const result = retryFetch(base, { maxRetries: 0, baseDelayMs: 0 }, { waitForOnline })(resource);

      await vi.waitFor(() => expect(waitForOnline).toHaveBeenCalledTimes(1));
      reconnect();

      expect(await result).toBe('body');
      expect(base).toHaveBeenCalledTimes(2);
    });

    it('stops waiting when the caller aborts', async () => {
      vi.stubGlobal('navigator', { onLine: false });

      const controller = new AbortController();
      const base = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
      const waitForOnline = (signal: AbortSignal) =>
        new Promise<void>((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));

      const result = retryFetch(base, FAST, { waitForOnline })(resource, { signal: controller.signal });

      controller.abort();

      await expect(result).rejects.toThrow();
      expect(base).toHaveBeenCalledTimes(1);
    });
  });

  it('waits through a custom wait with the policy backoff', async () => {
    const base = vi.fn().mockRejectedValue(new TypeError('network down'));
    const wait = vi.fn(async (_ms: number, _signal: AbortSignal) => {});

    await expect(retryFetch(base, { maxRetries: 2, baseDelayMs: 100 }, { wait })(resource)).rejects.toThrow();
    expect(wait.mock.calls.map(([ms]) => ms)).toEqual([100, 200]);
  });
});
