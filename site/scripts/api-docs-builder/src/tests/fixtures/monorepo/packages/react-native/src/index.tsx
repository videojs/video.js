/**
 * Mock React Native root entry.
 *
 * Exercises: a package with no preset subpaths, where the feature bundle, the media component, and the hooks are named
 * re-exports of the root entry. Type-only specifiers are never discovered.
 */
export { NativeMedia, type NativeMediaProps, nativeMediaDefaultProps } from './media/native-media';
export { Video, type VideoProps } from './media/video';
export { createPlayer } from './player/create-player';
export { NativePlayer, useMedia, usePlayer, useUntyped } from './player/native-player';
export {
  nativeLiveFeatures,
  nativeVideoFeatures,
  type NativeVideoFeatures,
  VideoPlayer,
} from './player/video-player';
export { selectPlayback } from './store/selectors';
export { PlayButton } from './ui/play-button';
