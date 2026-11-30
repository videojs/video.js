/**
 * Mock React Native root entry.
 *
 * Exercises: a package with no preset subpaths, where the feature bundle and
 * the media component are named re-exports of the root entry. Type-only
 * specifiers are never discovered.
 */
export { type NativeMediaProps, nativeMediaDefaultProps } from './media/native-media';
export { Video, type VideoProps } from './media/video';
export {
  nativeLiveFeatures,
  nativeVideoFeatures,
  type NativeVideoFeatures,
  VideoPlayer,
} from './player/video-player';
export { PlayButton } from './ui/play-button';
