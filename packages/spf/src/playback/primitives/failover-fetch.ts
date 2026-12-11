import { isFunction, isObject } from '@videojs/utils/predicate';

import { type ReadonlySignal, type Signal, update } from '../../core/signals/primitives';
import type { MaybeResolvedPresentation, PartiallyResolvedTrack, ResolvedTrack } from '../../media/types';
import {
  addFailedCdn,
  type FailedRequest,
  getCdnId as defaultGetCdnId,
  type GetCdnId,
  type GetFailureDomain,
} from '../../media/utils/cdn';
import { findTrackById, getAllTracks, getTracksByType } from '../../media/utils/tracks';
import { classifyFailure, isCdnFailure } from '../../network/classify-failure';
import type { FetchOptions, Resource } from '../../network/fetch';
import { isTransientFailure, type RetryStrategy } from '../../network/retry';

type SelectedTrackKey = 'selectedVideoTrackId' | 'selectedAudioTrackId' | 'selectedTextTrackId';

/**
 * State a failover-decorated fetch reads: the presentation, the per-type selected-track key, and the failover monitor's
 * `failedCdns`.
 *
 * `failedCdns` is _optional_ — the failover monitor owns that signal, so a behavior's narrow state is assignable here
 * without the behavior declaring it (and the intersection shares keys, so it isn't a weak type). When no monitor is
 * composed the signal is absent and tracking no-ops.
 */
type FailoverState<K extends SelectedTrackKey> = {
  presentation: ReadonlySignal<MaybeResolvedPresentation | undefined>;
  failedCdns?: Signal<string[] | undefined>;
} & { [P in K]: ReadonlySignal<string | undefined> };

/** Any `Resource`-addressable fetch — both `FetchText` and `FetchBytes` qualify. */
type FailoverableFetch = (addressable: Resource, options?: FetchOptions) => Promise<unknown>;

/** A failed request that failing over didn't recover, handed to {@link FailoverFetchConfig.onUnrecovered}. */
export interface UnrecoveredFetch {
  /** The selected track the request was made for. */
  track: PartiallyResolvedTrack | ResolvedTrack;
  /** The URL that failed: the media playlist or a segment. */
  url: string;
  /** What the request threw. */
  error: unknown;
}

export interface FailoverFetchConfig<K extends SelectedTrackKey> {
  selectedKey: K;
  /** What the decorated fetch requests, which decides what part of the delivery path its failure blames. */
  request: FailedRequest;
  getCdnId?: GetCdnId;
  /** What a failure blames; see {@link GetFailureDomain}. Absent: the selected track's CDN alone. */
  getFailureDomain?: GetFailureDomain;
  /**
   * Called for a failure that failing over won't fix: one that doesn't point at the CDN (a refused credential, a rate
   * limit, a response that isn't usable), or one that does when marking the CDN as failed would leave video or audio
   * with no CDN to play from. The request's retries are spent, so this is where the caller reports it.
   */
  onUnrecovered?: (failure: UnrecoveredFetch) => void;
}

/** The config key that opts a failover-decorated fetch into failing over without retrying first. */
export interface FailFastConfig {
  failover?: {
    /**
     * Fail over on a CDN failure without retrying it first, whenever another CDN can take over, so a hung CDN costs one
     * request timeout rather than every retry's. A failure with no CDN to move to is still retried. Off by default:
     * moving viewers to another CDN on one failure can shift traffic for a blip that a retry would have ridden out.
     */
    failFast?: boolean;
  };
}

// The types playback needs. A text track failing over is welcome, but text alone never decides whether a CDN may go.
const PLAYABLE_TYPES = ['video', 'audio'] as const;

/**
 * Whether marking `failed` as failed would prune every video or every audio track. A type the source doesn't carry
 * can't be emptied.
 */
function wouldEmptyAPlayableType(
  presentation: MaybeResolvedPresentation,
  failed: readonly string[],
  getCdnId: GetCdnId
): boolean {
  const failedSet = new Set(failed);

  return PLAYABLE_TYPES.some((type) => {
    const tracks = getTracksByType(presentation, type);

    return tracks.length > 0 && tracks.every((track) => failedSet.has(getCdnId(track.url)));
  });
}

/**
 * The selected track, the CDNs a failure of its `request` blames, and whether marking them as failed would still leave
 * video and audio something to play. Absent when nothing is selected or the selected track can't be found.
 */
function blamedCdns<K extends SelectedTrackKey>(
  state: FailoverState<K>,
  config: Pick<FailoverFetchConfig<K>, 'selectedKey' | 'request' | 'getCdnId' | 'getFailureDomain'>
): { track: PartiallyResolvedTrack | ResolvedTrack; cdns: string[]; canFailOver: boolean } | undefined {
  const getCdnId = config.getCdnId ?? defaultGetCdnId;
  const presentation = state.presentation.get();
  const trackId = state[config.selectedKey].get();
  const track = presentation && trackId ? findTrackById(presentation, trackId) : undefined;
  if (!presentation || !track) return undefined;

  const cdns = [getCdnId(track.url)];

  if (config.getFailureDomain) {
    const { getFailureDomain, request } = config;
    const domain = getFailureDomain(track.url, request);

    for (const other of getAllTracks(presentation.selectionSets ?? [])) {
      const cdn = getCdnId(other.url);

      if (!cdns.includes(cdn) && getFailureDomain(other.url, request) === domain) cdns.push(cdn);
    }
  }

  const failed = state.failedCdns?.get() ?? [];

  return { track, cdns, canFailOver: !wouldEmptyAPlayableType(presentation, [...failed, ...cdns], getCdnId) };
}

/**
 * The retry strategy for the fetch a `failoverFetch` decorates. Under `failFast`, a CDN failure isn't retried when
 * another CDN can take over, so it reaches the failover at once; everything else retries as usual. Without `failFast`,
 * the default strategy.
 */
export function failFastStrategy<K extends SelectedTrackKey>(
  state: FailoverState<K>,
  config: Pick<FailoverFetchConfig<K>, 'selectedKey' | 'request' | 'getCdnId' | 'getFailureDomain'> & FailFastConfig
): RetryStrategy {
  if (!config.failover?.failFast) return {};

  return {
    shouldRetry: (error) => {
      if (!isTransientFailure(error)) return false;

      if (!state.failedCdns || !isCdnFailure(classifyFailure(error))) return true;

      return !blamedCdns(state, config)?.canFailOver;
    },
  };
}

/**
 * Decorate a fetch so a failed request or body read fails over: it marks the **selected track's** CDN as failed in
 * `failedCdns`, so track selection moves to the next CDN. The decorated fetch's type is preserved, so this wraps both
 * `resolve-track`'s playlist `FetchText` and the segment loaders' `FetchBytes`.
 *
 * Only a failure that points at the CDN fails over: one that hung, didn't get through, met a 5xx, or found the resource
 * missing (see `isCdnFailure`). Anything else, such as a refused credential that every CDN would refuse too, goes to
 * `onUnrecovered`. So does a CDN failure when marking the CDN as failed would leave video or audio with nothing to
 * play: there is no other CDN to move to, and pruning the last one would turn a network failure into "no supported
 * track". Either way the request still rejects. Retries belong below this decorator, so a failure that reaches it has
 * already been retried. An aborted request is neither.
 *
 * With `getFailureDomain`, a failure marks every CDN that shares the selected track's failure domain for that kind of
 * request, such as every playlist host whose tracks use the failed segment CDN. That moves playback straight to a path
 * that avoids the failed part, rather than to another that also goes through it.
 *
 * The CDN id comes from the selected track's media-playlist URL, never the failed addressable: a segment URL resolves
 * relative to its playlist and, per RFC 3986, drops the playlist's query string (`…/r.m3u8?cdn=fastly` → `…/0.ts`), so
 * a query-keyed `getCdnId` (e.g. Mux's `cdn=`) keyed on it would derive an id that never matches the ones
 * `deriveCdnPriority` / track-switching build from `track.url`. The in-flight fetch belongs to the selected track — a
 * source or track switch aborts it, and aborts don't trip — so the selected track is the right CDN to fail over. For
 * `resolve-track` the resolving track _is_ the selected track, so this is identical to keying on its addressable.
 *
 * No-op when no failover monitor is composed (it owns the signal) or the selected track can't be located.
 */
export function failoverFetch<K extends SelectedTrackKey, Fetch extends FailoverableFetch>(
  baseFetch: Fetch,
  state: FailoverState<K>,
  config: FailoverFetchConfig<K>
): Fetch {
  const trackFailure = (addressable: Resource, error: unknown, options?: FetchOptions) => {
    if (options?.signal?.aborted || !state.failedCdns) return;

    const failureClass = classifyFailure(error);
    if (failureClass === 'aborted') return;

    const blamed = blamedCdns(state, config);
    if (!blamed) return;

    if (!isCdnFailure(failureClass) || !blamed.canFailOver) {
      config.onUnrecovered?.({ track: blamed.track, url: addressable.url, error });
      return;
    }

    update(state.failedCdns, (failed) => blamed.cdns.reduce(addFailedCdn, failed));
  };

  // SAFETY: the wrapper preserves fetch arguments and text or byte-iterable results.
  return (async (addressable: Resource, options?: FetchOptions) => {
    try {
      const result = await baseFetch(addressable, options);

      if (!isObject(result) || !(Symbol.asyncIterator in result) || !isFunction(result[Symbol.asyncIterator])) {
        return result;
      }

      // SAFETY: the result has a callable async iterator, as required by AsyncIterable.
      const body = result as AsyncIterable<unknown>;

      return {
        async *[Symbol.asyncIterator]() {
          try {
            yield* body;
          } catch (error) {
            trackFailure(addressable, error, options);
            throw error;
          }
        },
      };
    } catch (error) {
      trackFailure(addressable, error, options);
      throw error;
    }
  }) as Fetch;
}
