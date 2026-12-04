export type InputActionSource = 'gesture' | 'hotkey';

/** Player state toggles that hotkeys, gestures, and menu action items all run the same way. */
export type MediaToggleAction =
  | 'togglePaused'
  | 'toggleMuted'
  | 'toggleFullscreen'
  | 'toggleSubtitles'
  | 'togglePictureInPicture';

export type InputAction =
  | MediaToggleAction
  | 'toggleControls'
  | 'seekStep'
  | 'seekToPercent'
  | 'volumeStep'
  | 'speedUp'
  | 'speedDown'
  | (string & {});

export interface InputActionEvent {
  action?: string | undefined;
  value?: number | undefined;
  source?: InputActionSource | undefined;
  key?: string | undefined;
  repeat?: boolean | undefined;
}

export interface MediaSnapshot {
  paused?: boolean | undefined;
  /** Whether playback has started or the media is trying to autoplay. */
  started?: boolean | undefined;
  volume?: number | undefined;
  muted?: boolean | undefined;
  playbackRate?: number | undefined;
  isFullscreen?: boolean | undefined;
  subtitlesShowing?: boolean | undefined;
  /** When false, caption toggles are unavailable and status feedback is suppressed. */
  subtitlesAvailable?: boolean | undefined;
  isPictureInPicture?: boolean | undefined;
  currentTime?: number | undefined;
  duration?: number | undefined;
  seeking?: boolean | undefined;
}

/** @internal */
export function isInputActionIncluded(
  action: string | undefined,
  actions: readonly InputAction[] | undefined
): boolean {
  if (!action) return false;

  return !actions || actions.includes(action);
}
