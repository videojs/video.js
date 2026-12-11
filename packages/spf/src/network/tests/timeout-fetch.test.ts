import { describe, expect, it, vi } from 'vite-plus/test';

import type { FetchOptions, Resource } from '../fetch';
import { timeoutFetch } from '../timeout-fetch';

const playlist: Resource = { url: 'https://cdn.example.com/r.m3u8' };

/** A fetch that never answers, rejecting with its signal's abort reason as the platform fetch does. */
function hangingFetch() {
  return vi.fn(
    (_addressable: Resource, options?: FetchOptions) =>
      new Promise<string>((_resolve, reject) => {
        // SAFETY: timeoutFetch passes a signal on every request.
        const signal = options!.signal!;

        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      })
  );
}

function answeringFetch() {
  return vi.fn(async (_addressable: Resource, _options?: FetchOptions) => 'body');
}

describe('timeoutFetch', () => {
  it('rejects with a TimeoutError and aborts the request when it takes too long', async () => {
    const base = hangingFetch();

    await expect(timeoutFetch(base, 10)(playlist)).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(base.mock.calls[0]![1]!.signal!.aborted).toBe(true);
  });

  it('resolves with the response when it arrives in time', async () => {
    await expect(timeoutFetch(answeringFetch(), 1000)(playlist)).resolves.toBe('body');
  });

  it('stops the timer once the request resolves, so a streamed body is not cut off', async () => {
    const base = answeringFetch();

    await timeoutFetch(base, 10)(playlist);
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(base.mock.calls[0]![1]!.signal!.aborted).toBe(false);
  });

  it("still passes the caller's abort to the request after it resolves", async () => {
    const controller = new AbortController();
    const base = answeringFetch();

    await timeoutFetch(base, 1000)(playlist, { signal: controller.signal });
    controller.abort();

    expect(base.mock.calls[0]![1]!.signal!.aborted).toBe(true);
  });

  it("rejects with the caller's abort, not a timeout, when the caller aborts first", async () => {
    const controller = new AbortController();
    const pending = timeoutFetch(hangingFetch(), 1000)(playlist, { signal: controller.signal });

    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('passes the other request options through', async () => {
    const base = answeringFetch();

    await timeoutFetch(base, 1000)(playlist, { credentials: 'include' });

    expect(base).toHaveBeenCalledWith(playlist, expect.objectContaining({ credentials: 'include' }));
  });
});
