import { defineCompositionFactory } from '@videojs/spf';
import type { HlsVideoMpegTsAdapter } from '@videojs/spf/adapters/hls-video-mpeg-ts';
import { behaviors, defaultConfig, initialState } from '@videojs/spf/engines/hls-video-mpeg-ts';

/**
 * Create the engine the SPF Mux video Media plays through: `@videojs/spf/engines/hls-video-mpeg-ts`'s, defaulting
 * `continuousMediaAcrossDiscontinuities` on. Mux media timestamps run on across the discontinuity a live encoder
 * reconnect adds; only the PDT jumps, by the outage.
 */
export const createEngine: typeof HlsVideoMpegTsAdapter.createEngine = defineCompositionFactory(behaviors, {
  defaultConfig: { ...defaultConfig, continuousMediaAcrossDiscontinuities: true },
  initialState,
});
