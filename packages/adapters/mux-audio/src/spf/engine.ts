import { getMuxCdnId } from '@videojs/mux';
import { defineCompositionFactory } from '@videojs/spf';
import type { HlsAudioMpegTsAdapter } from '@videojs/spf/adapters/hls-audio-mpeg-ts';
import { behaviors, defaultConfig, initialState } from '@videojs/spf/engines/hls-audio-mpeg-ts';

/**
 * Create the engine the SPF Mux audio Media plays through: `@videojs/spf/engines/hls-audio-mpeg-ts`'s, defaulting
 * `continuousMediaAcrossDiscontinuities` on and keying CDNs with {@link getMuxCdnId}. Mux media timestamps run on
 * across the discontinuity a live encoder reconnect adds; only the PDT jumps, by the outage. A `redundant_streams`
 * manifest spreads one rendition across several playlist hosts and segment CDNs, which the engine's origin-only default
 * can't tell apart.
 */
export const createEngine: typeof HlsAudioMpegTsAdapter.createEngine = defineCompositionFactory(behaviors, {
  defaultConfig: { ...defaultConfig, continuousMediaAcrossDiscontinuities: true, getCdnId: getMuxCdnId },
  initialState,
});
