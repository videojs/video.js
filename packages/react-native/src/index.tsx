// The type only. `toEngineHandle` stays internal on purpose — exporting a blessed `number` -> handle
// cast would hand consumers the escape hatch the brand exists to close.
export type { NativeEngineHandle } from './media/engine-store';
export type { NativeEvents, NativeMedia } from './media/native-capability';
export { type PlayerSurface, PlayerSurfaceHost } from './media/player-surface-host';
export { ReactNativeMedia, type ReactNativeMediaProps, reactNativeMediaDefaultProps } from './media/react-native-media';
export { Video, type VideoProps, type VideoStyle, videoDefaultStyle as VideoDefaultStyle } from './media/video';
export type { Breakpoint, BreakpointSheet } from './player/breakpoints';
export { Container, type ContainerProps, defaultBreakpoints } from './player/container';
export type { NativePlayerContextValue } from './player/context';
export {
  type AnyNativeFeature,
  type AnyNativePlayerStore,
  createPlayer,
  type CreatePlayerConfig,
  type CreatePlayerResult,
  type NativePlayerStore,
  type PlayerProps,
  type UsePlayerHook,
} from './player/create-player';
// `usePlayer` and `useMedia` come from the preset, not `./player/context` — the factory's are typed
// against the composed features, while the context pair is untyped and stays internal.
export {
  nativeVideoFeatures,
  type NativeVideoFeatures,
  useMedia,
  usePlayer,
  VideoPlayer,
  type VideoPlayerProps,
} from './player/video-player';
export { VideoSkin, type VideoSkinProps } from './skins/default';
export { NeutralVideoSkin, type NeutralVideoSkinProps } from './skins/neutral';
export { ScaffoldVideoSkin, type ScaffoldVideoSkinProps } from './skins/scaffold';
export type { NativePlayerTarget } from './store/native-player-target';
export {
  selectBuffer,
  selectControls,
  selectError,
  selectMetadata,
  selectPlayback,
  selectPlaybackRate,
  selectTime,
} from './store/selectors';
export { BufferingIndicator, type BufferingIndicatorProps } from './ui/buffering-indicator';
export { Controls, type ControlsProps } from './ui/controls';
export { InlineError, type InlineErrorProps } from './ui/inline-error';
export { PlayButton, type PlayButtonProps } from './ui/play-button';
export { Poster, type PosterProps } from './ui/poster';
export { SeekButton, type SeekButtonProps } from './ui/seek-button';
export { Time } from './ui/time';
export type { PlayerTheme } from './ui/theme/resolve-theme';
export { TimeSlider, type TimeSliderProps } from './ui/time-slider';
export { Title, type TitleProps } from './ui/title';
export type { ObjectFit, ResizeMode } from './utils/object-fit';
