import { anyAbortSignal } from '@videojs/utils/events';
import { sleep } from '@videojs/utils/time';

import type { FetchOptions, Resource } from './fetch';

/** How long a request may take by default before it fails with a `TimeoutError`, matching `hls.js`'s loaders. */
export const DEFAULT_REQUEST_TIMEOUT_MS = 8000;

/** The config key every behavior that makes media requests reads, declared once so it carries one meaning. */
export interface RequestTimeoutConfig {
  /**
   * How long a media-playlist or segment request may take before it is aborted with a `TimeoutError`, in milliseconds:
   * until the response headers for a segment, whose body streams afterwards, and until the whole playlist has loaded.
   * Absent: {@link DEFAULT_REQUEST_TIMEOUT_MS}.
   */
  requestTimeoutMs?: number;
}

/** Any `Resource`-addressable fetch — `FetchText` and `FetchBytes` both qualify. */
type TimeoutableFetch = (addressable: Resource, options?: FetchOptions) => Promise<unknown>;

/**
 * Decorate a fetch so a request it hasn't resolved within `timeoutMs` is aborted and rejects with a `TimeoutError`. The
 * decorated fetch's type is preserved, so this wraps the playlist and segment fetches alike.
 *
 * The bound covers what the decorated fetch awaits: a streaming fetch resolves at the response headers, so its body is
 * never cut off; a text fetch resolves once the body is read, so the bound covers the whole load. The caller's abort
 * still reaches the request after it resolves, since a streamed body is read through it.
 */
export function timeoutFetch<Fetch extends TimeoutableFetch>(
  baseFetch: Fetch,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS
): Fetch {
  // SAFETY: the wrapper preserves the decorated fetch's arguments and result.
  return (async (addressable: Resource, options?: FetchOptions) => {
    // `timeout` aborts the request when time runs out; `settled` ends the wait once the request resolves or fails.
    const timeout = new AbortController();
    const settled = new AbortController();
    const signal = options?.signal ? anyAbortSignal([options.signal, timeout.signal]) : timeout.signal;

    const timedOut = sleep(timeoutMs, settled.signal).then(() => {
      const error = new DOMException(`No response within ${timeoutMs} ms`, 'TimeoutError');

      timeout.abort(error);
      throw error;
    });

    try {
      return await Promise.race([baseFetch(addressable, { ...options, signal }), timedOut]);
    } finally {
      settled.abort();
    }
  }) as Fetch;
}
