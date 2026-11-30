/**
 * Mock React Native feature bundles.
 *
 * Exercises: `native<Name>Features` naming mapped onto the web preset of the
 * same name, a type-annotated bundle array, and a bundle (`nativeLiveFeatures`)
 * with no web preset to attach to.
 */
import { playbackFeature } from '../../../core/src/dom/store/features/playback';

export type NativeVideoFeatures = [typeof playbackFeature];

export const nativeVideoFeatures: NativeVideoFeatures = [playbackFeature];

export const nativeLiveFeatures = [playbackFeature];

export function VideoPlayer(): null {
  return null;
}
