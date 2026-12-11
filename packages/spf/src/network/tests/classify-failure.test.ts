import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { classifyFailure, isCdnFailure, isRetryableFailure } from '../classify-failure';
import { HttpStatusError } from '../fetch';

const statusError = (status: number) =>
  new HttpStatusError('test', { status, statusText: '' }, 'https://example.com/a');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('classifyFailure', () => {
  it.each([
    [500, 'server-error'],
    [503, 'server-error'],
    [408, 'hung'],
    [404, 'missing'],
    [410, 'missing'],
    [401, 'auth'],
    [403, 'auth'],
    [429, 'rate-limited'],
    [400, 'other'],
  ] as const)('classifies a %i as %s', (status, expected) => {
    expect(classifyFailure(statusError(status))).toBe(expected);
  });

  it('classifies transport failures', () => {
    expect(classifyFailure(new TypeError('Failed to fetch'))).toBe('unreachable');
    expect(classifyFailure(new DOMException('timed out', 'TimeoutError'))).toBe('hung');
    expect(classifyFailure(new DOMException('Aborted', 'AbortError'))).toBe('aborted');
    expect(classifyFailure(new Error('Response has no body'))).toBe('other');
  });

  it('classifies a transport failure as offline while the browser reports no connection', () => {
    vi.stubGlobal('navigator', { onLine: false });

    expect(classifyFailure(new TypeError('Failed to fetch'))).toBe('offline');
    expect(classifyFailure(new DOMException('timed out', 'TimeoutError'))).toBe('offline');
    // A status came back, so the network was there.
    expect(classifyFailure(statusError(503))).toBe('server-error');
  });
});

describe('isRetryableFailure', () => {
  it('retries what a repeat can fix', () => {
    expect(isRetryableFailure('hung')).toBe(true);
    expect(isRetryableFailure('unreachable')).toBe(true);
    expect(isRetryableFailure('server-error')).toBe(true);
    expect(isRetryableFailure('rate-limited')).toBe(true);
    expect(isRetryableFailure('missing')).toBe(false);
    expect(isRetryableFailure('auth')).toBe(false);
    expect(isRetryableFailure('offline')).toBe(false);
    expect(isRetryableFailure('other')).toBe(false);
  });
});

describe('isCdnFailure', () => {
  it('blames the CDN only for what another CDN could serve', () => {
    expect(isCdnFailure('hung')).toBe(true);
    expect(isCdnFailure('unreachable')).toBe(true);
    expect(isCdnFailure('server-error')).toBe(true);
    expect(isCdnFailure('missing')).toBe(true);
    expect(isCdnFailure('auth')).toBe(false);
    expect(isCdnFailure('rate-limited')).toBe(false);
    expect(isCdnFailure('offline')).toBe(false);
    expect(isCdnFailure('other')).toBe(false);
  });
});
