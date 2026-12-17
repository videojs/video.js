/**
 * Mock React Native volume feature.
 *
 * Exercises: a feature the package implements itself. Its export name carries
 * a `native` prefix, while the `name` it declares is the one the web feature
 * and its reference page use.
 */
import { definePlayerFeature } from '../../../../core/src/dom/feature';
import type { MediaVolumeState } from '../../../../media/src/core/state';

export const nativeVolumeFeature = definePlayerFeature({
  name: 'volume',
  state: (): MediaVolumeState => ({
    volume: 1,
    muted: false,
    volumeAvailability: 'available',
    setVolume(_volume: number) {
      return 1;
    },
    toggleMuted() {
      return false;
    },
  }),
});
