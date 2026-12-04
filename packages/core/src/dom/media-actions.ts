import type { MediaFeatureAvailability } from '@videojs/media';
import { noop } from '@videojs/utils/function';
import { isPromise, isUndefined } from '@videojs/utils/predicate';

import type { MediaToggleAction } from '../core/ui/input-action';
import { isPlaybackActive } from '../core/ui/playback';
import { hasCaptionTracks } from '../core/ui/text-track';
import { roundPlaybackRate } from '../core/ui/utils/playback-rates';
import { isEffectivelyMuted } from '../core/ui/volume';
import { getMediaInputActionValue } from './media-action-value';
import type { AnyPlayerStore } from './player';
import {
  selectFullscreen,
  selectPiP,
  selectPlayback,
  selectPlaybackRate,
  selectTextTrack,
  selectTime,
  selectVolume,
} from './store/selectors';

export { getMediaInputActionValue } from './media-action-value';

export type MediaInputActionName =
  | MediaToggleAction
  | 'toggleLoop'
  | 'seekStep'
  | 'volumeStep'
  | 'speedUp'
  | 'speedDown';

export interface MediaInputActionContext {
  store: AnyPlayerStore;
  /** The store state the input acted on, when it can differ from the current one. */
  state?: object | undefined;
  value?: number | undefined;
  key?: string | undefined;
}

export type MediaInputActionResolver = (context: MediaInputActionContext) => void;

/** Swallow a rejected promise, since input actions have no caller to report it to. */
export function ignoreRejection(result: unknown): void {
  if (isPromise(result)) result.catch(noop);
}

export const MEDIA_INPUT_ACTION_OVERRIDES: Record<MediaInputActionName, MediaInputActionResolver> = {
  // A tap fires a doubletap window after the click, and the click can start playback by itself, as Safari's start
  // button over a refused autoplay does, so a tap toggles from the state its pointer-down found.
  togglePaused({ store, state = store.state }) {
    const playback = selectPlayback(state);
    if (!playback) return;

    // A pending autoplay counts as playing, so the toggle cancels it, as the play button does.
    ignoreRejection(isPlaybackActive(playback) ? playback.pause() : playback.play());
  },

  toggleMuted({ store }) {
    const volume = selectVolume(store.state);
    if (!volume) return;

    // Volume 0 reads as muted, so the toggle unmutes it rather than muting again.
    volume.setMuted(!isEffectivelyMuted(volume));
  },

  toggleFullscreen({ store }) {
    const fullscreen = selectFullscreen(store.state);
    if (!fullscreen) return;

    ignoreRejection(fullscreen.isFullscreen ? fullscreen.exitFullscreen() : fullscreen.requestFullscreen());
  },

  togglePictureInPicture({ store }) {
    const pip = selectPiP(store.state);
    if (!pip) return;

    ignoreRejection(pip.isPictureInPicture ? pip.exitPictureInPicture() : pip.requestPictureInPicture());
  },

  toggleSubtitles({ store }) {
    selectTextTrack(store.state)?.toggleSubtitles();
  },

  toggleLoop({ store }) {
    const playback = selectPlayback(store.state);

    playback?.setLoop(!playback.loop);
  },

  seekStep({ store, value, key }) {
    const step = getMediaInputActionValue('seekStep', key, value)!;

    const time = selectTime(store.state);
    if (!time) return;

    time.seek(time.currentTime + step);
  },

  volumeStep({ store, value, key }) {
    const step = getMediaInputActionValue('volumeStep', key, value)!;

    const vol = selectVolume(store.state);
    if (!vol) return;

    vol.setVolume(vol.volume + step);
  },

  // With a `value`, steps by that amount, so a hotkey can change speed in finer or coarser steps than the menu offers.
  // Otherwise moves to the next faster or slower of the player's rates, stopping at the ends.
  speedUp({ store, value }) {
    const rate = selectPlaybackRate(store.state);
    if (!rate) return;

    if (!isUndefined(value)) {
      rate.setPlaybackRate(roundPlaybackRate(rate.playbackRate + value));
      return;
    }

    const { playbackRates, playbackRate } = rate;
    const faster = playbackRates.filter((candidate) => candidate > playbackRate);
    if (faster.length === 0) return;

    rate.setPlaybackRate(Math.min(...faster));
  },

  speedDown({ store, value }) {
    const rate = selectPlaybackRate(store.state);
    if (!rate) return;

    if (!isUndefined(value)) {
      rate.setPlaybackRate(roundPlaybackRate(rate.playbackRate - value));
      return;
    }

    const { playbackRates, playbackRate } = rate;
    const slower = playbackRates.filter((candidate) => candidate < playbackRate);
    if (slower.length === 0) return;

    rate.setPlaybackRate(Math.max(...slower));
  },
};

/** A toggle action's state: whether what it toggles is on, and whether the player can run it. */
export interface MediaToggleState {
  /**
   * Whether the toggled state is on: playing (or waiting to autoplay), muted, looping, showing captions, in
   * picture-in-picture, or fullscreen.
   */
  active: boolean;
  /** Whether the player can run the action. `unsupported` when the player lacks the feature the action needs. */
  availability: MediaFeatureAvailability;
}

/**
 * Derive a toggle action's state from the player store state, using the same rules its runner uses to pick a direction.
 *
 * @internal
 */
export function getMediaToggleState(action: MediaToggleAction | 'toggleLoop', state: object): MediaToggleState {
  switch (action) {
    case 'togglePaused': {
      const playback = selectPlayback(state);
      if (!playback) return UNSUPPORTED;

      return { active: isPlaybackActive(playback), availability: 'available' };
    }
    case 'toggleMuted': {
      const volume = selectVolume(state);
      if (!volume) return UNSUPPORTED;

      return { active: isEffectivelyMuted(volume), availability: volume.mutedAvailability };
    }
    case 'toggleLoop': {
      const playback = selectPlayback(state);
      if (!playback) return UNSUPPORTED;

      return { active: playback.loop, availability: 'available' };
    }
    case 'toggleSubtitles': {
      const textTrack = selectTextTrack(state);
      if (!textTrack) return UNSUPPORTED;

      return {
        active: textTrack.subtitlesShowing,
        availability: hasCaptionTracks(textTrack) ? 'available' : 'unavailable',
      };
    }
    case 'togglePictureInPicture': {
      const pip = selectPiP(state);
      if (!pip) return UNSUPPORTED;

      return { active: pip.isPictureInPicture, availability: pip.pictureInPictureAvailability };
    }
    case 'toggleFullscreen': {
      const fullscreen = selectFullscreen(state);
      if (!fullscreen) return UNSUPPORTED;

      return { active: fullscreen.isFullscreen, availability: fullscreen.fullscreenAvailability };
    }
  }
}

const UNSUPPORTED: MediaToggleState = { active: false, availability: 'unsupported' };
