import { createSelector } from '@videojs/store';

import { hasPlaybackStarted } from '../../core/ui/playback';
import type { ShowControlsButtonMediaState } from '../../core/ui/show-controls-button/core';
import { controlsFeature } from './features/controls';
import { fullscreenFeature } from './features/fullscreen';
import { pipFeature } from './features/pip';
import { remotePlaybackFeature } from './features/remote-playback';
import {
  audioTrackFeature,
  bufferFeature,
  errorFeature,
  liveFeature,
  metadataFeature,
  playbackFeature,
  playbackRateFeature,
  qualityFeature,
  sourceFeature,
  streamTypeFeature,
  timeFeature,
} from './features/shared';
import { textCuesFeature } from './features/text-cues';
import { textTrackFeature } from './features/text-track';
import { volumeFeature } from './features/volume';

/** Select the audio track state (audioTrackList, selectAudioTrack). */
export const selectAudioTrack = createSelector(audioTrackFeature);
/** Select the buffer state (buffered, seekable). */
export const selectBuffer = createSelector(bufferFeature);
/** Select the controls state (controlsVisible, userActive, toggleControls, requestControlsLock). */
export const selectControls = createSelector(controlsFeature);
/** Select the error state (error, dismissError). */
export const selectError = createSelector(errorFeature);
/** Select the fullscreen state (isFullscreen, fullscreenAvailability, requestFullscreen, exitFullscreen). */
export const selectFullscreen = createSelector(fullscreenFeature);
/** Select the live state (`liveEdgeStart`, `targetLiveWindow`). */
export const selectLive = createSelector(liveFeature);
/** Select resolved content metadata (title, poster). */
export const selectMetadata = createSelector(metadataFeature);
/**
 * Select the PiP state (isPictureInPicture, pictureInPictureAvailability, requestPictureInPicture,
 * exitPictureInPicture).
 */
export const selectPiP = createSelector(pipFeature);
/** Select the playback state (paused, ended, play, pause). */
export const selectPlayback = createSelector(playbackFeature);
/** Select the playback rate state (playbackRate, playbackRates, setPlaybackRate). */
export const selectPlaybackRate = createSelector(playbackRateFeature);
/** Select the quality state (videoRenditionList, activeVideoRendition, selectVideoRendition). */
export const selectQuality = createSelector(qualityFeature);
/** Select the remote playback state (remotePlaybackState, remotePlaybackAvailability, promptRemotePlayback). */
export const selectRemotePlayback = createSelector(remotePlaybackFeature);
/** Select the source state (currentSrc, canPlay). */
export const selectSource = createSelector(sourceFeature);
/** Select the stream type state (`streamType`: `'on-demand' | 'live' | 'unknown'`). */
export const selectStreamType = createSelector(streamTypeFeature);
/** Select the text cues state (textCues, watchTextCues). */
export const selectTextCues = createSelector(textCuesFeature);
/**
 * Select the text track state (textTrackList, subtitlesShowing, toggleSubtitles, selectSubtitlesTrack, chaptersCues,
 * thumbnailsTrack).
 */
export const selectTextTrack = createSelector(textTrackFeature);
/** Select the time state (currentTime, duration, seek). */
export const selectTime = createSelector(timeFeature);
/** Select the volume state (volume, muted, setVolume, setMuted). */
export const selectVolume = createSelector(volumeFeature);

/**
 * Select what the show controls button reads: the viewer's choice of controls, and whether playback has started, which
 * decides whether a skin still hides the controls.
 *
 * @internal
 */
export const selectShowControlsButton = Object.assign(
  (state: object): ShowControlsButtonMediaState | undefined => {
    const controls = selectControls(state);
    if (!controls) return undefined;

    const playback = selectPlayback(state);

    return {
      controls: controls.controls,
      controlsHiddenBeforeStart: controls.controlsHiddenBeforeStart,
      ...(controls.setControls && { setControls: controls.setControls }),
      started: playback ? hasPlaybackStarted(playback) : true,
    };
  },
  { displayName: 'controls' }
);
