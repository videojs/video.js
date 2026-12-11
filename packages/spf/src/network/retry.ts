import { anyAbortSignal, onEvent } from '@videojs/utils/events';
import { isFunction, isObject } from '@videojs/utils/predicate';
import { sleep } from '@videojs/utils/time';

import { classifyFailure, isOffline, isRetryableFailure } from './classify-failure';
import { type FetchOptions, HttpStatusError, type Resource } from './fetch';

/**
 * Retry-with-backoff and a first-byte timeout — the first slice of the network-resilience feature's Tier 1
 * (`internal/design/spf/features/network-resilience.md`). Retries the failures `classifyFailure` deems retryable with
 * capped exponential backoff, honouring `Retry-After`.
 *
 * Deliberately minimal: the per-fetch-site policy, a session retry budget, and a circuit breaker all belong to that
 * feature. This is the least that keeps a flaky server from parking playback on a single transient blip. `fetchDrm`
 * retries through {@link fetchWithRetry}; media-playlist and segment fetches through the {@link retryFetch} decorator,
 * under the engine's `retry` config.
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
    await sleep(policy.baseDelayMs * 2 ** (attempt - 1), signal);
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
 * Whether a failed attempt is worth repeating: a request that hung, didn't get through, met a 5xx, or was rate-limited.
 * A missing resource, a refused credential, and anything that isn't a transport failure (a missing body, say) would
 * fail the same way again.
 */
export function isTransientFailure(error: unknown): boolean {
  return isRetryableFailure(classifyFailure(error));
}

/** How {@link retryFetch} decides on and waits for a retry. Each field defaults to this module's own. */
export interface RetryStrategy {
  /** Whether a failed attempt is worth repeating. Defaults to {@link isTransientFailure}. */
  shouldRetry?: (error: unknown) => boolean;
  /** Wait `ms` before the next attempt, rejecting when `signal` aborts. Defaults to `sleep`. */
  wait?: (ms: number, signal: AbortSignal) => Promise<void>;
  /**
   * Wait for the browser to report a network connection, rejecting when `signal` aborts. Defaults to its `online`
   * event.
   */
  waitForOnline?: (signal: AbortSignal) => Promise<void>;
}

/** The longest `Retry-After` honoured. A server asking for more is treated as asking for this. */
const MAX_RETRY_AFTER_MS = 30_000;

/** The wait a failed attempt asked for through `Retry-After`, if any. */
function retryAfterMs(error: unknown): number {
  return error instanceof HttpStatusError && error.retryAfterMs !== undefined
    ? Math.min(error.retryAfterMs, MAX_RETRY_AFTER_MS)
    : 0;
}

async function waitForOnlineEvent(signal: AbortSignal): Promise<void> {
  if (!isOffline()) return;

  await onEvent(globalThis, 'online', { signal });
}

/** Whether a fetch result is a body still to be read: `FetchBytes` resolves to one, `FetchText` to the finished text. */
function isByteStream(result: unknown): result is AsyncIterable<Uint8Array> {
  return isObject(result) && Symbol.asyncIterator in result && isFunction(result[Symbol.asyncIterator]);
}

/**
 * Yield `body`'s bytes. When reading it fails, `resume` supplies a fresh copy of the same body (or rethrows a failure
 * not worth retrying), and reading carries on from where the caller left off: the bytes it already has are skipped, so
 * it sees one unbroken stream.
 */
async function* resumeOnFailure(
  body: AsyncIterable<Uint8Array>,
  resume: (error: unknown) => Promise<AsyncIterable<Uint8Array>>
): AsyncGenerator<Uint8Array> {
  let source = body;
  let delivered = 0;

  for (;;) {
    let skip = delivered;

    try {
      for await (const chunk of source) {
        if (skip >= chunk.byteLength) {
          skip -= chunk.byteLength;
          continue;
        }

        const fresh = chunk.subarray(skip);

        skip = 0;
        delivered += fresh.byteLength;
        yield fresh;
      }
    } catch (error) {
      source = await resume(error);
      continue;
    }

    if (skip > 0) throw new Error(`Retried response ended ${skip} bytes short of what was already delivered`);

    return;
  }
}

/**
 * Decorate a fetch so a failure `strategy` deems worth repeating is retried under `policy` before the caller sees it.
 * The decorated fetch's type is preserved, so this wraps the playlist and segment fetches alike.
 *
 * A failure reaching the response is retried by requesting again. A failure partway through a streamed body is retried
 * by requesting the resource again and resuming the stream where it broke, so the caller, which may already have
 * appended what it read, sees each byte once. Both draw on one retry budget per call. A text fetch reads its body
 * before resolving, so a failure there is a failure reaching the response.
 *
 * A request timeout is the decorated fetch's to apply (see `timeoutFetch`); the `TimeoutError` it raises is retried
 * like a network error. A `Retry-After` longer than the backoff is waited out instead. A failure while the browser is
 * offline waits for it to come back online and doesn't count against the budget. The caller's own abort is never
 * retried and ends any wait at once.
 *
 * Sits below `failoverFetch`, so a CDN is only marked as failed once its retries are spent.
 */
export function retryFetch<Fetch extends RetryableFetch>(
  baseFetch: Fetch,
  policy?: Partial<RetryFetchPolicy>,
  { shouldRetry = isTransientFailure, wait = sleep, waitForOnline = waitForOnlineEvent }: RetryStrategy = {}
): Fetch {
  const { maxRetries, baseDelayMs } = { ...DEFAULT_RETRY_POLICY, ...policy };

  // SAFETY: the wrapper preserves the decorated fetch's arguments, and its result apart from replacing a byte stream
  // with one carrying the same bytes.
  return (async (addressable: Resource, options?: FetchOptions) => {
    // A caller without a signal gets one that never aborts, so the rest can rely on having one.
    const signal = options?.signal ?? new AbortController().signal;
    let attempt = 0;

    // Wait out the backoff before the next attempt, or rethrow a failure that isn't getting one.
    const backOff = async (error: unknown): Promise<void> => {
      if (signal.aborted) throw error;

      // Stopgap, subject to change: a failure while offline waits for the connection to return and tries again without
      // spending a retry, so it neither ends playback nor blames the CDN. A connection that never returns leaves the
      // request waiting until the caller aborts it, as a media element waits.
      if (classifyFailure(error) === 'offline') {
        await waitForOnline(signal);
        return;
      }

      if (attempt >= maxRetries || !shouldRetry(error)) throw error;

      // The server's own `Retry-After` wins when it asks for longer than the backoff.
      const delayMs = Math.max(baseDelayMs * 2 ** attempt, retryAfterMs(error));

      attempt++;
      await wait(delayMs, signal);
    };

    const request = async (): Promise<unknown> => {
      for (;;) {
        if (signal.aborted) throw abortError();

        try {
          return await baseFetch(addressable, options);
        } catch (error) {
          await backOff(error);
        }
      }
    };

    const result = await request();
    if (!isByteStream(result)) return result;

    return resumeOnFailure(result, async (error) => {
      await backOff(error);

      const retried = await request();
      if (!isByteStream(retried)) throw error;

      return retried;
    });
  }) as Fetch;
}
