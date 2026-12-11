import { getMuxCdnId, getMuxFailureDomain } from '@videojs/mux';
import { defineCompositionFactory } from '@videojs/spf';
import type { HlsVideoMpegTsAdapter } from '@videojs/spf/adapters/hls-video-mpeg-ts';
import { behaviors, defaultConfig, initialState } from '@videojs/spf/engines/hls-video-mpeg-ts';

/**
 * Create the engine the SPF Mux video Media plays through: `@videojs/spf/engines/hls-video-mpeg-ts`'s, defaulting
 * `continuousMediaAcrossDiscontinuities` on, keying CDNs with {@link getMuxCdnId}, and blaming a failure on the half of
 * the delivery path it points at with {@link getMuxFailureDomain}. Mux media timestamps run on across the discontinuity
 * a live encoder reconnect adds; only the PDT jumps, by the outage. A `redundant_streams` manifest spreads one
 * rendition across several playlist hosts and segment CDNs, which the engine's origin-only default can't tell apart.
 */
export const createEngine: typeof HlsVideoMpegTsAdapter.createEngine = defineCompositionFactory(behaviors, {
  defaultConfig: {
    ...defaultConfig,
    continuousMediaAcrossDiscontinuities: true,
    getCdnId: getMuxCdnId,
    getFailureDomain: getMuxFailureDomain,
  },
  initialState,
});
