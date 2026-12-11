import { HttpStatusError } from './fetch';

/**
 * What kind of failure a request met, which decides how it is handled: whether repeating it can help, and whether it
 * says anything about the CDN that served it.
 *
 * - `aborted`: the caller cancelled it.
 * - `offline`: a transport failure while the browser reports no network connection.
 * - `hung`: no response in time, from the request timeout or a 408.
 * - `unreachable`: the request or its body failed in transport (a network error or dropped connection).
 * - `server-error`: a 5xx.
 * - `missing`: a 404 or 410. The same content may still be on another CDN.
 * - `auth`: a 401 or 403. Signed URLs share their token across CDNs, so another CDN would refuse it too.
 * - `rate-limited`: a 429.
 * - `other`: anything else, such as another 4xx or a response with no body.
 */
export type FailureClass =
  | 'aborted'
  | 'offline'
  | 'hung'
  | 'unreachable'
  | 'server-error'
  | 'missing'
  | 'auth'
  | 'rate-limited'
  | 'other';

function classifyStatus(status: number): FailureClass {
  if (status >= 500) return 'server-error';

  if (status === 408) return 'hung';

  if (status === 404 || status === 410) return 'missing';

  if (status === 401 || status === 403) return 'auth';

  if (status === 429) return 'rate-limited';

  return 'other';
}

/** Classify what a request threw. */
export function classifyFailure(error: unknown): FailureClass {
  if (error instanceof HttpStatusError) return classifyStatus(error.status);

  if (error instanceof DOMException) {
    if (error.name === 'AbortError') return 'aborted';

    if (error.name === 'TimeoutError') return isOffline() ? 'offline' : 'hung';
  }

  // `fetch` rejects with a `TypeError` for a network error, and a dropped body read surfaces as one too.
  if (error instanceof TypeError) return isOffline() ? 'offline' : 'unreachable';

  return 'other';
}

/**
 * Whether the browser reports no network connection. `navigator.onLine` is only reliable when false: true means a
 * network interface is up, not that the internet is reachable.
 */
export function isOffline(): boolean {
  return globalThis.navigator?.onLine === false;
}

const RETRYABLE_CLASSES: ReadonlySet<FailureClass> = new Set(['hung', 'unreachable', 'server-error', 'rate-limited']);

/** Whether repeating a request that failed this way can succeed. */
export function isRetryableFailure(failureClass: FailureClass): boolean {
  return RETRYABLE_CLASSES.has(failureClass);
}

const CDN_CLASSES: ReadonlySet<FailureClass> = new Set(['hung', 'unreachable', 'server-error', 'missing']);

/** Whether a failure points at the CDN that served the request, so another CDN could do better. */
export function isCdnFailure(failureClass: FailureClass): boolean {
  return CDN_CLASSES.has(failureClass);
}
