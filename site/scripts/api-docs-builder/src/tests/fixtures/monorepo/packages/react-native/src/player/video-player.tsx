/**
 * Mock React Native feature bundles.
 *
 * Exercises: `native<Name>Features` naming mapped onto the web preset of the
 * same name, a type-annotated bundle array, a bundle (`nativeLiveFeatures`)
 * with no web preset to attach to, and a member (`nativeVolumeFeature`) that
 * is the package's own implementation of a feature, named by the `name` its
 * definition declares rather than by its identifier.
 */
import { playbackFeature } from '../../../core/src/dom/store/features/playback';
import { nativeVolumeFeature } from '../store/features/volume';

export type NativeVideoFeatures = [typeof nativeVolumeFeature, typeof playbackFeature];

export const nativeVideoFeatures: NativeVideoFeatures = [nativeVolumeFeature, playbackFeature];

export const nativeLiveFeatures = [playbackFeature];

export function VideoPlayer(): null {
  return null;
}
