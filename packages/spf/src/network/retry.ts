import { anyAbortSignal } from '@videojs/utils/events';

import { type FetchOptions, HttpStatusError, type Resource } from './fetch';

/**
 * Naive retry-with-backoff and a first-byte timeout — the first slice of the network-resilience feature's Tier 1
 * (`internal/design/spf/features/network-resilience.md`). Retries transient failures (network errors, first-byte
 * timeouts, and 5xx) with capped exponential backoff, and treats a 4xx as fatal.
 *
 * Deliberately minimal: the per-fetch-site policy, the full error-class matrix (`Retry-After`, 408 / 429 handling), a
 * session retry budget, and a circuit breaker all belong to that feature. This is the least that keeps a flaky server
 * from parking playback on a single transient blip. `fetchDrm` retries through {@link fetchWithRetry}; media-playlist
 * and segment fetches through the {@link retryFetch} decorator, under the engine's `retry` config.
 */

/** Retry policy. Defaults mirror hls.js's key/segment loader: ≈1s / 2s / 4s backoff, an 8s first-byte ceiling. */
export interface RetryPolicy {
  /** Attempts _after_ the first. */
  maxRetries: number;
  /** Backoff base; retry N waits `baseDelayMs * 2 ** (N - 1)`. */
  baseDelayMs: number;
  /** Abort — and retry — a request whose response headers don't arrive within this window. */
  firstByteTimeoutMs: number;
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = { maxRetries: 3, baseDelayMs: 1000, firstByteTimeoutMs: 8000 };

/** 5xx is transient; a 4xx (bad token, malformed request) is the client's to fix, so it is fatal — no retry. */
function isTransientStatus(status: number): boolean {
  return status >= 500;
}

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError');
}

/** A delay that rejects when the signal aborts, so a backoff wait never outlives a torn-down request. */
export function backoffDelay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());

    const timer = setTimeout(resolve, ms);

    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(abortError());
      },
      { once: true }
    );
  });
}

/**
 * Fetch `url` under the naive retry/timeout policy. Resolves with the first successful response, or a fatal 4xx the
 * caller surfaces as-is; throws the last error once retries are exhausted on a network error or first-byte timeout. The
 * caller's `signal` is honoured — an external abort propagates immediately and is never retried, so it stays
 * distinguishable from the internal first-byte timeout.
 */
export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  signal: AbortSignal,
  policy: RetryPolicy = DEFAULT_RETRY_POLICY
): Promise<Response> {
  let attempt = 0;

  for (;;) {
    if (signal.aborted) throw abortError();

    const combined = anyAbortSignal([signal, AbortSignal.timeout(policy.firstByteTimeoutMs)]);

    try {
      const response = await fetch(url, { ...init, signal: combined });
      // Success, or a fatal status the caller must see as-is (4xx). Either way, stop.
      if (response.ok || !isTransientStatus(response.status)) return response;

      // Transient 5xx: out of budget hands the last response back to throw on.
      if (attempt >= policy.maxRetries) return response;
    } catch (error) {
      // The caller's own abort is not our timeout — propagate it, never retry.
      if (signal.aborted) throw error;

      // Network error or first-byte timeout: out of budget rethrows.
      if (attempt >= policy.maxRetries) throw error;
    }

    attempt++;
    await backoffDelay(policy.baseDelayMs * 2 ** (attempt - 1), signal);
  }
}

/** The part of {@link RetryPolicy} {@link retryFetch} reads; the decorated fetch owns its own timeout. */
export type RetryFetchPolicy = Pick<RetryPolicy, 'maxRetries' | 'baseDelayMs'>;

/** The config key every behavior that retries requests reads, declared once so it carries one meaning. */
export interface RetryConfig {
  /**
   * Retry policy for media-playlist and segment requests: how many times a transient failure is retried and the backoff
   * between attempts. Absent fields take {@link DEFAULT_RETRY_POLICY}.
   */
  retry?: Partial<RetryFetchPolicy>;
}

/** Any `Resource`-addressable fetch — `FetchText` and `FetchBytes` both qualify. */
type RetryableFetch = (addressable: Resource, options?: FetchOptions) => Promise<unknown>;

/**
 * Whether a failed attempt is worth repeating: a network error, a first-byte timeout, or a 5xx. A 4xx and anything that
 * isn't a transport failure (a missing body, say) would fail the same way again.
 */
export function isTransientFailure(error: unknown): boolean {
  if (error instanceof HttpStatusError) return isTransientStatus(error.status);

  return error instanceof TypeError || (error instanceof DOMException && error.name === 'TimeoutError');
}

/** How {@link retryFetch} decides on and waits for a retry. Each field defaults to this module's own. */
export interface RetryStrategy {
  /** Whether a failed attempt is worth repeating. Defaults to {@link isTransientFailure}. */
  shouldRetry?: (error: unknown) => boolean;
  /** Wait `ms` before the next attempt, rejecting when `signal` aborts. Defaults to {@link backoffDelay}. */
  wait?: (ms: number, signal: AbortSignal) => Promise<void>;
}

/**
 * Decorate a fetch so a failure `strategy` deems worth repeating is retried under `policy` before the caller sees it.
 * The decorated fetch's type is preserved, so this wraps the playlist and segment fetches alike.
 *
 * Retries cover reaching the response: a failure while reading the body is left to the caller. A request timeout is the
 * decorated fetch's to apply (see `timeoutFetch`); the `TimeoutError` it raises is retried like a network error. The
 * caller's own abort is never retried and ends a backoff wait at once.
 *
 * Sits below `failoverFetch`, so a CDN is only marked as failed once its retries are spent.
 */
export function retryFetch<Fetch extends RetryableFetch>(
  baseFetch: Fetch,
  policy?: Partial<RetryFetchPolicy>,
  { shouldRetry = isTransientFailure, wait = backoffDelay }: RetryStrategy = {}
): Fetch {
  const { maxRetries, baseDelayMs } = { ...DEFAULT_RETRY_POLICY, ...policy };

  // SAFETY: the wrapper preserves the decorated fetch's arguments and result.
  return (async (addressable: Resource, options?: FetchOptions) => {
    // A caller without a signal gets one that never aborts, so the rest of the loop can rely on having one.
    const signal = options?.signal ?? new AbortController().signal;

    for (let attempt = 0; ; attempt++) {
      if (signal.aborted) throw abortError();

      try {
        return await baseFetch(addressable, options);
      } catch (error) {
        if (signal.aborted || attempt >= maxRetries || !shouldRetry(error)) throw error;
      }

      await wait(baseDelayMs * 2 ** attempt, signal);
    }
  }) as Fetch;
}
