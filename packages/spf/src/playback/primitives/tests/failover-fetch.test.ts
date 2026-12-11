import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { signal } from '../../../core/signals/primitives';
import type { MaybeResolvedPresentation } from '../../../media/types';
import type { FetchText } from '../../../network/fetch';
import { createTrackedFetch, fetchStream, HttpStatusError } from '../../../network/fetch';
import { failFastStrategy, failoverFetch } from '../failover-fetch';

// `v0` is the selected track; `v1` is the same rendition on a backup CDN, so failing `v0`'s CDN has somewhere to go.
const BACKUP_URL = 'https://cdn-b.example.com/r.m3u8?cdn=cloudflare';

const presentationWithVideo = (
  url: string,
  { backupUrl = BACKUP_URL, audioUrls = [] }: { backupUrl?: string | null; audioUrls?: string[] } = {}
): MaybeResolvedPresentation => ({
  url: 'https://cdn-a.example.com/master.m3u8',
  selectionSets: [
    {
      id: 'video-set',
      type: 'video',
      switchingSets: [
        {
          id: 'sw',
          type: 'video',
          tracks: [
            { id: 'v0', type: 'video', url, bandwidth: 0 },
            ...(backupUrl ? [{ id: 'v1', type: 'video', url: backupUrl, bandwidth: 0 }] : []),
          ],
        },
      ],
    },
    ...(audioUrls.length
      ? [
          {
            id: 'audio-set',
            type: 'audio',
            switchingSets: [
              {
                id: 'asw',
                type: 'audio',
                tracks: audioUrls.map((audioUrl, i) => ({ id: `a${i}`, type: 'audio', url: audioUrl })),
              },
            ],
          },
        ]
      : []),
  ] as MaybeResolvedPresentation['selectionSets'],
});

// A query-keyed getCdnId (e.g. Mux's `cdn=`), falling back to origin when the
// param is absent — as it is on segment URLs after relative resolution.
const byCdnParam = (url: string) => new URL(url).searchParams.get('cdn') ?? new URL(url).origin;

const makeState = (presentation: MaybeResolvedPresentation, selectedId: string | undefined, failed?: string[]) => ({
  presentation: signal<MaybeResolvedPresentation | undefined>(presentation),
  selectedVideoTrackId: signal<string | undefined>(selectedId),
  failedCdns: signal<string[] | undefined>(failed),
});

// A network error: the kind of failure that points at the CDN.
const reject: FetchText = async () => {
  throw new TypeError('boom');
};

const rejectWith =
  (status: number): FetchText =>
  async (addressable) => {
    throw new HttpStatusError('test', { status, statusText: '' }, addressable.url);
  };

// The segment URL has dropped the playlist's `?cdn=` param during relative
// resolution, so it's not a valid CDN-identity source.
const segment = { url: 'https://cdn-a.example.com/0.ts' };

describe('failoverFetch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(
    [
      { name: 'fetchStream', baseFetch: fetchStream },
      {
        name: 'createTrackedFetch',
        baseFetch: createTrackedFetch(
          { fastEstimate: 0, slowEstimate: 0, fastTotalWeight: 0, slowTotalWeight: 0, bytesSampled: 0 },
          () => {}
        ),
      },
    ].flatMap((fetch) => ['HTTP', 'body', 'aborted body'].map((failure) => ({ ...fetch, failure })))
  )('tracks streaming failures without tripping on abort ($name, $failure)', async ({ baseFetch, failure }) => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0');
    const fetch = failoverFetch(baseFetch, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byCdnParam,
    });
    const controller = new AbortController();
    const error = new TypeError('body failed');
    const data = new Uint8Array([1]);
    let emitted = false;

    const body = new ReadableStream<Uint8Array>(
      {
        pull(stream) {
          if (emitted) {
            if (failure === 'aborted body') controller.abort();

            stream.error(error);
          } else {
            emitted = true;
            stream.enqueue(data);
          }
        },
      },
      { highWaterMark: 0 }
    );

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      failure === 'HTTP' ? new Response('upstream failed', { status: 503 }) : new Response(body)
    );

    const result = fetch(segment, { signal: controller.signal, minChunkSize: 1 });

    if (failure === 'HTTP') {
      await expect(result).rejects.toThrow('503');
    } else {
      const chunks: Uint8Array[] = [];
      const consume = async () => {
        for await (const chunk of await result) chunks.push(chunk);
      };

      await expect(consume()).rejects.toBe(error);
      expect(chunks).toEqual([data]);
    }

    expect(state.failedCdns.get()).toEqual(failure === 'aborted body' ? undefined : ['fastly']);
  });

  it('trips the selected track CDN — not the failed addressable — on a failed fetch', async () => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0');
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byCdnParam,
    });

    await expect(fetch(segment)).rejects.toThrow('boom');
    // Keyed on the track URL (`cdn=fastly`), not the param-less segment URL.
    expect(state.failedCdns.get()).toEqual(['fastly']);
    expect(byCdnParam(segment.url)).not.toBe('fastly');
  });

  it('does not trip on an aborted fetch', async () => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0');
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byCdnParam,
    });
    const controller = new AbortController();

    controller.abort();

    await expect(fetch(segment, { signal: controller.signal })).rejects.toThrow();
    expect(state.failedCdns.get()).toBeUndefined();
  });

  it('no-ops when the selected track cannot be located', async () => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'missing');
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byCdnParam,
    });

    await expect(fetch(segment)).rejects.toThrow();
    expect(state.failedCdns.get()).toBeUndefined();
  });

  it('does not mark the last CDN as failed, and reports the failure instead', async () => {
    const state = makeState(
      presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly', { backupUrl: null }),
      'v0'
    );
    const onUnrecovered = vi.fn();
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byCdnParam,
      onUnrecovered,
    });

    await expect(fetch(segment)).rejects.toThrow('boom');
    expect(state.failedCdns.get()).toBeUndefined();
    expect(onUnrecovered).toHaveBeenCalledWith({
      track: expect.objectContaining({ id: 'v0' }),
      url: segment.url,
      error: expect.objectContaining({ message: 'boom' }),
    });
  });

  it('treats a CDN as the last one when every other CDN has already failed', async () => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0', ['cloudflare']);
    const onUnrecovered = vi.fn();
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byCdnParam,
      onUnrecovered,
    });

    await expect(fetch(segment)).rejects.toThrow('boom');
    expect(state.failedCdns.get()).toEqual(['cloudflare']);
    expect(onUnrecovered).toHaveBeenCalledOnce();
  });

  it('does not mark a CDN as failed when audio has no other CDN, even if video does', async () => {
    const presentation = presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly', {
      audioUrls: ['https://cdn-a.example.com/audio.m3u8?cdn=fastly'],
    });
    const state = makeState(presentation, 'v0');
    const onUnrecovered = vi.fn();
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byCdnParam,
      onUnrecovered,
    });

    await expect(fetch(segment)).rejects.toThrow('boom');
    expect(state.failedCdns.get()).toBeUndefined();
    expect(onUnrecovered).toHaveBeenCalledOnce();
  });

  it('does not report a failure it could fail over from', async () => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0');
    const onUnrecovered = vi.fn();
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byCdnParam,
      onUnrecovered,
    });

    await expect(fetch(segment)).rejects.toThrow('boom');
    expect(state.failedCdns.get()).toEqual(['fastly']);
    expect(onUnrecovered).not.toHaveBeenCalled();
  });

  it.each([404, 410, 500, 503])('fails over a %i, which another CDN may not have', async (status) => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0');
    const onUnrecovered = vi.fn();
    const fetch = failoverFetch(rejectWith(status), state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byCdnParam,
      onUnrecovered,
    });

    await expect(fetch(segment)).rejects.toThrow(String(status));
    expect(state.failedCdns.get()).toEqual(['fastly']);
    expect(onUnrecovered).not.toHaveBeenCalled();
  });

  it.each([401, 403, 429, 400])(
    'reports a %i without failing over, as another CDN would fail it too',
    async (status) => {
      const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0');
      const onUnrecovered = vi.fn();
      const fetch = failoverFetch(rejectWith(status), state, {
        selectedKey: 'selectedVideoTrackId',
        request: 'segment',
        getCdnId: byCdnParam,
        onUnrecovered,
      });

      await expect(fetch(segment)).rejects.toThrow(String(status));
      expect(state.failedCdns.get()).toBeUndefined();
      expect(onUnrecovered).toHaveBeenCalledOnce();
    }
  );

  it('passes a successful fetch through unchanged', async () => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8'), 'v0');
    const ok: FetchText = async () => 'body';
    const fetch = failoverFetch(ok, state, { selectedKey: 'selectedVideoTrackId', request: 'segment' });

    await expect(fetch(segment)).resolves.toBe('body');
    expect(state.failedCdns.get()).toBeUndefined();
  });
});

describe('failFastStrategy', () => {
  const config = { selectedKey: 'selectedVideoTrackId' as const, request: 'segment' as const, getCdnId: byCdnParam };
  const status = (code: number) => new HttpStatusError('test', { status: code, statusText: '' }, segment.url);

  it('keeps the default strategy unless failFast is on', () => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0');

    expect(failFastStrategy(state, config)).toEqual({});
    expect(failFastStrategy(state, { ...config, failover: { failFast: false } })).toEqual({});
  });

  it('skips retrying a CDN failure when another CDN can take over', () => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0');
    const { shouldRetry } = failFastStrategy(state, { ...config, failover: { failFast: true } });

    expect(shouldRetry?.(new TypeError('Failed to fetch'))).toBe(false);
    expect(shouldRetry?.(new DOMException('timed out', 'TimeoutError'))).toBe(false);
    expect(shouldRetry?.(status(503))).toBe(false);
  });

  it('still retries a CDN failure with no other CDN to move to', () => {
    const state = makeState(
      presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly', { backupUrl: null }),
      'v0'
    );
    const { shouldRetry } = failFastStrategy(state, { ...config, failover: { failFast: true } });

    expect(shouldRetry?.(new TypeError('Failed to fetch'))).toBe(true);
  });

  it('retries what failing over would not fix, and nothing more', () => {
    const state = makeState(presentationWithVideo('https://cdn-a.example.com/r.m3u8?cdn=fastly'), 'v0');
    const { shouldRetry } = failFastStrategy(state, { ...config, failover: { failFast: true } });

    expect(shouldRetry?.(status(429))).toBe(true);
    expect(shouldRetry?.(status(403))).toBe(false);
    expect(shouldRetry?.(status(404))).toBe(false);
  });
});

describe('failoverFetch failure domains', () => {
  // Mux's shape: a track per (playlist host × segment CDN) pair, keyed on both.
  const redundant = (hosts: string[], cdns: string[]): MaybeResolvedPresentation => ({
    url: 'https://manifest.example.com/master.m3u8',
    selectionSets: [
      {
        id: 'video-set',
        type: 'video',
        switchingSets: [
          {
            id: 'sw',
            type: 'video',
            tracks: hosts.flatMap((host) =>
              cdns.map((cdn) => ({
                id: `${host}-${cdn}`,
                type: 'video',
                url: `https://${host}.example.com/r.m3u8?cdn=${cdn}`,
                bandwidth: 0,
              }))
            ),
          },
        ],
      },
    ] as MaybeResolvedPresentation['selectionSets'],
  });
  const byHostAndCdn = (url: string) => `${new URL(url).origin} cdn=${new URL(url).searchParams.get('cdn')}`;
  const byPart = (url: string, request: 'playlist' | 'segment') =>
    request === 'segment' ? (new URL(url).searchParams.get('cdn') ?? '') : new URL(url).origin;

  it('marks the failed segment CDN as failed behind every playlist host', async () => {
    const state = makeState(redundant(['r1', 'r2', 'r3'], ['c1', 'c2']), 'r1-c1');
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byHostAndCdn,
      getFailureDomain: byPart,
    });

    await expect(fetch(segment)).rejects.toThrow('boom');
    expect(state.failedCdns.get()).toEqual([
      'https://r1.example.com cdn=c1',
      'https://r2.example.com cdn=c1',
      'https://r3.example.com cdn=c1',
    ]);
  });

  it('marks the failed playlist host as failed for every segment CDN', async () => {
    const state = makeState(redundant(['r1', 'r2'], ['c1', 'c2', 'c3']), 'r1-c1');
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'playlist',
      getCdnId: byHostAndCdn,
      getFailureDomain: byPart,
    });

    await expect(fetch(segment)).rejects.toThrow('boom');
    expect(state.failedCdns.get()).toEqual([
      'https://r1.example.com cdn=c1',
      'https://r1.example.com cdn=c2',
      'https://r1.example.com cdn=c3',
    ]);
  });

  it('reports instead when every path goes through the failed part', async () => {
    const state = makeState(redundant(['r1', 'r2', 'r3'], ['c1']), 'r1-c1');
    const onUnrecovered = vi.fn();
    const fetch = failoverFetch(reject, state, {
      selectedKey: 'selectedVideoTrackId',
      request: 'segment',
      getCdnId: byHostAndCdn,
      getFailureDomain: byPart,
      onUnrecovered,
    });

    await expect(fetch(segment)).rejects.toThrow('boom');
    expect(state.failedCdns.get()).toBeUndefined();
    expect(onUnrecovered).toHaveBeenCalledOnce();
  });
});
