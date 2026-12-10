// Component state, props, and option types
export type {
  AddTextTrack,
  AirPlayButtonState,
  AlertDialogProps,
  AudioTrackRadioGroupOption,
  AudioTrackRadioGroupProps,
  AudioTrackRadioGroupState,
  BufferingIndicatorState,
  BuiltInIndicatorStatus,
  ButtonState,
  CaptionsButtonState,
  CaptionsRadioGroupOption,
  CaptionsRadioGroupProps,
  CaptionsRadioGroupState,
  CastButtonState,
  ChapterCueValue,
  ChapterImage,
  ContextMenuProps,
  ContextMenuState,
  ShowControlsButtonMediaState,
  ShowControlsButtonState,
  ControlsProps,
  ControlsState,
  ControlsVisibility,
  DeriveCustomStatus,
  DialogProps,
  DialogScope,
  DialogState,
  FeedbackButtonState,
  FullscreenButtonState,
  HlsDateRangeAttribute,
  HlsMetadataCue,
  Id3Frame,
  IndicatorCoreProps,
  IndicatorDirection,
  IndicatorLifecycleState,
  IndicatorStatus,
  IndicatorVolumeLevel,
  InferCueValue,
  InferSchemaOutput,
  InferTextTrackCue,
  InputAction,
  InputActionEvent,
  InputActionSource,
  InputIndicatorLabels,
  LiveButtonState,
  LoopButtonState,
  MediaSnapshot,
  MenuInput,
  MenuOptionState,
  MenuProps,
  MenuState,
  MuteButtonState,
  PiPButtonState,
  PlaybackRateButtonState,
  PlaybackRateRadioGroupOption,
  PlaybackRateRadioGroupProps,
  PlaybackRateRadioGroupState,
  PlayButtonState,
  PopoverAlign,
  PopoverBoundary,
  PopoverProps,
  PopoverSide,
  PopoverState,
  PosterState,
  QualityRadioGroupOption,
  QualityRadioGroupProps,
  QualityRadioGroupState,
  RadioOption,
  RadioOptionsState,
  SeekButtonDirection,
  SeekButtonState,
  SeekIndicatorProps,
  SeekIndicatorState,
  SliderInput,
  SliderProps,
  SliderSegmentGeometry,
  SliderSegmentRange,
  SliderSegmentState,
  SliderState,
  StandardSchemaV1,
  StandardSchemaV1Props,
  StandardSchemaV1Result,
  StatsButtonAction,
  StatsButtonMediaState,
  StatsButtonState,
  StatsCopyState,
  StatsGraph,
  StatsPanelState,
  StatsRow,
  StatusAnnouncerLabels,
  StatusAnnouncerState,
  StatusDetails,
  StatusIndicatorProps,
  StatusIndicatorState,
  TextCueFormat,
  TextCueFormatResult,
  TextCueInit,
  TextCuesSource,
  TextTrackContent,
  TextTrackDefinition,
  TextTrackHandle,
  TextTrackIdentity,
  TextTrackInit,
  TextTracksSource,
  ThumbnailCoords,
  ThumbnailCrossOrigin,
  ThumbnailCueValue,
  ThumbnailFetchPriority,
  ThumbnailImage,
  ThumbnailLoading,
  ThumbnailProps,
  ThumbnailState,
  TimeProps,
  TimeSliderChapterRange,
  TimeSliderMarkerRange,
  TimeSliderProps,
  TimeSliderState,
  TimeState,
  TimeType,
  TitleState,
  TooltipGroupProps,
  TooltipProps,
  TooltipState,
  TransitionFlags,
  TransitionState,
  TransitionStatus,
  VolumeIndicatorProps,
  VolumeIndicatorState,
  VolumeLevel,
  VolumePopoverState,
  VolumeSliderProps,
  VolumeSliderState,
} from '@videojs/core';
export {
  appleHlsChapters,
  chaptersTrack,
  defineTextTrack,
  getActiveTextCues,
  getTextCues,
  getTextTracks,
  hlsMetadataTrack,
  jsonLdChapters,
  muxStoryboard,
  podcastChapters,
} from '@videojs/core';
export type { TextParams, TranslationKey, TranslationOptions } from '@videojs/core/i18n';
export * from './constants';
// Core
export * from '@videojs/core/dom';
// Media predicates
export {
  type AdapterType,
  hasMetadata,
  isMediaAudioTrackCapable,
  isMediaBufferCapable,
  isMediaErrorCapable,
  isMediaLiveCapable,
  isMediaPauseCapable,
  isMediaPlaybackRateCapable,
  isMediaRemotePlaybackCapable,
  isMediaSeekCapable,
  isMediaSourceCapable,
  isMediaStreamTypeCapable,
  isMediaTextTrackCapable,
  isMediaVideoDimensionsCapable,
  isMediaVideoRenditionCapable,
  isMediaVolumeCapable,
  isQuerySelectorAllCapable,
  MediaError,
  type NodeListLike,
  resolveAdapterType,
  resolveMimeType,
} from '@videojs/media';
// Media types
export type {
  AudioRenditionLike,
  AudioRenditionListLike,
  AudioTrackLike,
  AudioTrackListLike,
  CanPlayTypeResult,
  CommonMedia,
  CommonMediaEvents,
  DataCueLike,
  EngineAdapter,
  ErrorLike,
  EventLike,
  EventTargetLike,
  MediaAudioRenditionCapability,
  MediaAudioTrack,
  MediaAudioTrackCapability,
  MediaAudioTrackState,
  MediaAutoplayCapability,
  MediaBufferCapability,
  MediaBufferEvents,
  MediaBufferState,
  MediaContentData,
  MediaContentDataCapability,
  MediaContentDataEvents,
  MediaContentValue,
  MediaControlsCapability,
  MediaControlsState,
  MediaCrossOriginType,
  MediaErrorCapability,
  MediaErrorEvents,
  MediaErrorState,
  MediaEvents,
  MediaFullscreenCapability,
  MediaFullscreenState,
  MediaLiveCapability,
  MediaLiveEvents,
  MediaLiveState,
  MediaMetadataState,
  MediaPauseCapability,
  MediaPauseEvents,
  MediaPictureInPictureCapability,
  MediaPictureInPictureEvents,
  MediaPictureInPictureState,
  MediaPlaybackCapability,
  MediaPlaybackEvents,
  MediaPlaybackRateCapability,
  MediaPlaybackRateEvents,
  MediaPlaybackRateState,
  MediaPlaybackState,
  MediaPlayedCapability,
  MediaPlaysInlineCapability,
  MediaPosterCapability,
  MediaPreloadType,
  MediaQualityState,
  MediaReadyStateValue,
  MediaRemotePlaybackCapability,
  MediaRemotePlaybackState,
  MediaResolution,
  MediaSeekCapability,
  MediaSeekEvents,
  MediaSourceCapability,
  MediaSourceEvents,
  MediaSourceState,
  MediaStreamType,
  MediaStreamTypeCapability,
  MediaStreamTypeEvents,
  MediaStatsState,
  MediaStreamTypeState,
  MediaTargetLike,
  MediaTextCue,
  MediaTextCuesState,
  MediaTextTrack,
  MediaTextTrackCapability,
  MediaTextTrackState,
  MediaThumbnailsTrack,
  MediaTimeState,
  MediaTrackCues,
  MediaVideoDimensionsCapability,
  MediaVideoDimensionsEvents,
  MediaVideoRendition,
  MediaVideoRenditionCapability,
  MediaVideoTrackCapability,
  MediaVolumeCapability,
  MediaVolumeEvents,
  MediaVolumeState,
  RemotePlaybackConnectionState,
  RemotePlaybackEvents,
  RemotePlaybackLike,
  TextCueLike,
  TextCueListLike,
  TextTrackCueLike,
  TextTrackFilter,
  TextTrackKind,
  TextTrackLike,
  TextTrackListEvents,
  TextTrackListLike,
  TextTrackMode,
  TextTrackSource,
  TimeRangeLike,
  VTTCueLike,
  VideoEvents,
  VideoRenditionLike,
  VideoRenditionListLike,
  VideoTargetLike,
  VideoTrackLike,
  VideoTrackListLike,
} from '@videojs/media';
// Media
export * from '@videojs/media/dom';
export type { WithMediaTracks } from '@videojs/media/media-tracks';
// Store
export type { Comparator, Selector } from '@videojs/store';
export { createSelector, shallowEqual } from '@videojs/store';
export { useSelector, useStore } from '@videojs/store/react';
// i18n
export {
  type CreateI18nOptions,
  type CreateI18nResult,
  createI18n,
  createTranslator,
  type FlatTranslations,
  findLocaleKeys,
  getI18nTranslations,
  hasRegisteredLocale,
  I18nContext,
  type I18nContextValue,
  I18nProvider,
  type I18nProviderProps,
  type Locale,
  onI18nRegistryChange,
  registerI18n,
  Text,
  type TextProps,
  type TranslationParams,
  type Translations,
  type Translator,
  useLocale,
  useTranslator,
} from './i18n';
// Media primitives
export { Container, type ContainerProps } from './player/container';
export {
  type PlayerContextValue,
  useContainer,
  useContainerAttach,
  useMedia,
  useMediaAttach,
  useOptionalContainer,
  useOptionalPlayer,
  usePlayer,
  usePlayerContext,
} from './player/context';
// Text tracks
export { useCreateTextTrack } from './text-track/use-create-text-track';
export { useActiveTextCues, useTextCues } from './text-track/use-text-cues';
export { useTextTracks } from './text-track/use-text-tracks';
// Player API
export {
  type CreatePlayerConfig,
  type CreatePlayerResult,
  createPlayer,
  type PlayerProps,
} from './player/create-player';
// UI
export { AirPlayButton, type AirPlayButtonProps } from './ui/airplay-button/component';
export { AlertDialog } from './ui/alert-dialog';
export {
  type AudioTrackOption,
  type AudioTrackOptionsProps,
  type AudioTrackOptionsResult,
  useAudioTrackOptions,
} from './ui/audio-track';
export { AudioTrackRadioGroup } from './ui/audio-track-radio-group';
export { BufferingIndicator, type BufferingIndicatorProps } from './ui/buffering-indicator/component';
export { CaptionsButton, type CaptionsButtonProps } from './ui/captions-button/component';
export {
  type CaptionsOption,
  type CaptionsOptionsProps,
  type CaptionsOptionsResult,
  CaptionsRadioGroup,
  useCaptionsOptions,
} from './ui/captions-radio-group';
export { CastButton, type CastButtonProps } from './ui/cast-button/component';
export { ContextMenu } from './ui/context-menu';
export { ShowControlsButton, type ShowControlsButtonProps } from './ui/show-controls-button/component';
export { Controls } from './ui/controls';
export type { ControlsContentProps } from './ui/controls/content';
export type { ControlsGroupProps } from './ui/controls/group';
export type { ControlsRootProps } from './ui/controls/root';
export { Dialog, type DialogContextValue, useDialogContext } from './ui/dialog';
export { ErrorDialog, type ErrorDialogContextValue, useErrorDialogContext } from './ui/error-dialog';
export { FeedbackButton, type FeedbackButtonProps } from './ui/feedback-button';
export { FullscreenButton, type FullscreenButtonProps } from './ui/fullscreen-button/component';
export { Gesture, type GestureProps, MediaGesture, type MediaGestureProps } from './ui/gesture/component';
export { type UseDoubleTapGestureOptions, useDoubleTapGesture } from './ui/gesture/use-doubletap-gesture';
export { type UseTapGestureOptions, useTapGesture } from './ui/gesture/use-tap-gesture';
export { useButton } from './ui/hooks/use-button';
export { useSlider } from './ui/hooks/use-slider';
export { Hotkey, type HotkeyProps, MediaHotkey, type MediaHotkeyProps } from './ui/hotkey/component';
export { type UseHotkeyOptions, useHotkey } from './ui/hotkey/use-hotkey';
export { useHotkeyShortcut } from './ui/hotkey/use-hotkey-shortcut';
export { LiveButton, type LiveButtonProps } from './ui/live-button/component';
export { LoopButton, type LoopButtonProps } from './ui/loop-button/component';
export { Menu, type MenuContextValue, useMenuContext, useOptionalMenuContext } from './ui/menu';
export { MuteButton, type MuteButtonProps } from './ui/mute-button/component';
export { PiPButton, type PiPButtonProps } from './ui/pip-button/component';
export { PlayButton, type PlayButtonProps } from './ui/play-button/component';
export {
  type PlaybackRateOption,
  type PlaybackRateOptionsProps,
  type PlaybackRateOptionsResult,
  usePlaybackRateOptions,
} from './ui/playback-rate';
export { PlaybackRateButton, type PlaybackRateButtonProps } from './ui/playback-rate-button/component';
export { PlaybackRateRadioGroup } from './ui/playback-rate-radio-group';
export { Popover, type PopoverContextValue, usePopoverContext } from './ui/popover';
export { Poster } from './ui/poster';
export type { PosterImageProps } from './ui/poster/image';
export type { PosterRootProps } from './ui/poster/root';
export {
  type QualityOption,
  type QualityOptionsProps,
  type QualityOptionsResult,
  useQualityOptions,
} from './ui/quality';
export { QualityRadioGroup } from './ui/quality-radio-group';
export { SeekButton, type SeekButtonProps } from './ui/seek-button/component';
export { SeekIndicator } from './ui/seek-indicator';
export type { SeekIndicatorRootProps } from './ui/seek-indicator/root';
export type { SeekIndicatorValueProps } from './ui/seek-indicator/value';
export { Slider } from './ui/slider';
export type { SliderBufferProps } from './ui/slider/buffer';
export type { SliderFillProps } from './ui/slider/fill';
export type { SliderRootProps } from './ui/slider/root';
export type { SliderThumbProps } from './ui/slider/thumb';
export type { SliderThumbnailRootProps } from './ui/slider/thumbnail/root';
export type { SliderTrackProps } from './ui/slider/track';
export type { SliderValueProps } from './ui/slider/value';
export { StatsButton, type StatsButtonProps } from './ui/stats-button/component';
export { Stats } from './ui/stats';
export { StatsPanel } from './ui/stats-panel';
export { StatusAnnouncer, type StatusAnnouncerProps } from './ui/status-announcer/component';
export { StatusIndicator } from './ui/status-indicator';
export type { StatusIndicatorRootProps } from './ui/status-indicator/root';
export type { StatusIndicatorValueProps } from './ui/status-indicator/value';
export { Thumbnail } from './ui/thumbnail';
export type { ThumbnailImageProps } from './ui/thumbnail/image';
export type { ThumbnailRootProps } from './ui/thumbnail/root';
export { Time } from './ui/time';
export { TimeSlider } from './ui/time-slider';
export type { TimeSliderChapterTitleProps, TimeSliderChapterTitleState } from './ui/time-slider/chapter-title';
export type {
  TimeSliderChapterState,
  TimeSliderChaptersProps,
  TimeSliderChaptersState,
} from './ui/time-slider/chapters';
export type { TimeSliderMarkerState, TimeSliderMarkersProps, TimeSliderMarkersState } from './ui/time-slider/markers';
export { Title } from './ui/title';
export type { TitleProps } from './ui/title/component';
export { Tooltip, type TooltipContent, type TooltipContextValue, useTooltipContext } from './ui/tooltip';
export { VideoJsVersion, type VideoJsVersionProps } from './ui/videojs-version';
export { VolumeIndicator } from './ui/volume-indicator';
export type { VolumeIndicatorFillProps } from './ui/volume-indicator/fill';
export type { VolumeIndicatorRootProps } from './ui/volume-indicator/root';
export type { VolumeIndicatorValueProps } from './ui/volume-indicator/value';
export { VolumePopover } from './ui/volume-popover';
export { VolumeSlider } from './ui/volume-slider';
// Utilities
export { mergeProps } from './utils/merge-props';
export type { HTMLProps, RenderFunction, RenderProp, UIComponentProps } from './utils/types';
export { useAttachMedia } from './utils/use-attach-media';
export { composeRefs, useComposedRefs } from './utils/use-composed-refs';
export { useDestroy } from './utils/use-destroy';
export { useLatestRef } from './utils/use-latest-ref';
export {
  type MediaEventHandler,
  type MediaEventPropName,
  type MediaEventProps,
  useMediaEvents,
} from './utils/use-media-events';
export { useMediaInstance } from './utils/use-media-instance';
export { type MediaRefProps, useMediaRef } from './utils/use-media-ref';

export { renderElement } from './utils/use-render';
export * from './version';
