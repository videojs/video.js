import {
  audioTrackFeature,
  bufferFeature,
  errorFeature,
  metadataFeature,
  playbackFeature,
  playbackRateFeature,
  qualityFeature,
  timeFeature,
} from '@videojs/core';
import { createSelector } from '@videojs/store';

import { nativeControlsFeature } from './features/controls';

/** Select playback state from a react-native player store. */
export const selectPlayback = createSelector(playbackFeature);

/** Select time state from a react-native player store. */
export const selectTime = createSelector(timeFeature);

/** Select buffer state from a react-native player store. */
export const selectBuffer = createSelector(bufferFeature);

/** Select error state from a react-native player store. */
export const selectError = createSelector(errorFeature);

/** Select content metadata from a react-native player store. */
export const selectMetadata = createSelector(metadataFeature);

/** Select playback-rate state from a react-native player store. */
export const selectPlaybackRate = createSelector(playbackRateFeature);

/** Select controls visibility state from a react-native player store. */
export const selectControls = createSelector(nativeControlsFeature);

/**
 * Select quality state from a react-native player store. `undefined` until the player composes `qualityFeature`.
 *
 * @internal
 */
export const selectQuality = createSelector(qualityFeature);

/**
 * Select audio-track state from a react-native player store. `undefined` until the player composes `audioTrackFeature`.
 *
 * @internal
 */
export const selectAudioTrack = createSelector(audioTrackFeature);
