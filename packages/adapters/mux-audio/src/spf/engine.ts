import { defineCompositionFactory } from '@videojs/spf';
import type { HlsAudioMpegTsAdapter } from '@videojs/spf/adapters/hls-audio-mpeg-ts';
import { behaviors, defaultConfig, initialState } from '@videojs/spf/engines/hls-audio-mpeg-ts';

/**
 * Create the engine the SPF Mux audio Media plays through: `@videojs/spf/engines/hls-audio-mpeg-ts`'s, defaulting
 * `continuousMediaAcrossDiscontinuities` on. Mux media timestamps run on across the discontinuity a live encoder
 * reconnect adds; only the PDT jumps, by the outage.
 */
export const createEngine: typeof HlsAudioMpegTsAdapter.createEngine = defineCompositionFactory(behaviors, {
  defaultConfig: { ...defaultConfig, continuousMediaAcrossDiscontinuities: true },
  initialState,
});
