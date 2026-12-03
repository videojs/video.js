import type { MediaFeatureAvailability } from '@videojs/media';
import { isCaptionOrSubtitleTrack } from '@videojs/utils/dom';

import type { ContextMenuAction, ContextMenuActionItemState } from '../../../core/ui/context-menu/action-item';
import { MEDIA_INPUT_ACTION_OVERRIDES } from '../../media-actions';
import type { AnyPlayerStore } from '../../player';
import { selectFullscreen, selectPiP, selectPlayback, selectTextTrack, selectVolume } from '../../store/selectors';

/**
 * Derive an action item's state from the player store state. A player without the action's feature reports it
 * `unsupported`.
 *
 * @internal
 */
export function getContextMenuActionItemState(
  action: ContextMenuAction,
  state: object,
  disabled = false
): ContextMenuActionItemState {
  const { active, availability } = getActionState(action, state);

  return { action, active, availability, disabled };
}

function getActionState(
  action: ContextMenuAction,
  state: object
): { active: boolean; availability: MediaFeatureAvailability } {
  switch (action) {
    case 'togglePaused': {
      const playback = selectPlayback(state);
      if (!playback) return unsupported();

      // A pending autoplay counts as playing, as it does for the play button.
      return { active: !playback.paused || playback.autoplaying, availability: 'available' };
    }
    case 'toggleMuted': {
      const volume = selectVolume(state);
      if (!volume) return unsupported();

      return { active: volume.muted || volume.volume === 0, availability: volume.mutedAvailability };
    }
    case 'toggleLoop': {
      const playback = selectPlayback(state);
      if (!playback) return unsupported();

      return { active: playback.loop, availability: 'available' };
    }
    case 'toggleSubtitles': {
      const textTrack = selectTextTrack(state);
      if (!textTrack) return unsupported();

      const available = (textTrack.textTrackList ?? []).some(isCaptionOrSubtitleTrack);

      return { active: textTrack.subtitlesShowing, availability: available ? 'available' : 'unavailable' };
    }
    case 'togglePictureInPicture': {
      const pip = selectPiP(state);
      if (!pip) return unsupported();

      return { active: pip.isPictureInPicture, availability: pip.pictureInPictureAvailability };
    }
    case 'toggleFullscreen': {
      const fullscreen = selectFullscreen(state);
      if (!fullscreen) return unsupported();

      return { active: fullscreen.isFullscreen, availability: fullscreen.fullscreenAvailability };
    }
  }
}

function unsupported(): { active: boolean; availability: MediaFeatureAvailability } {
  return { active: false, availability: 'unsupported' };
}

/**
 * Run a context menu action against the player store.
 *
 * @internal
 */
export function runContextMenuAction(action: ContextMenuAction, store: AnyPlayerStore): void {
  switch (action) {
    case 'toggleLoop': {
      const playback = selectPlayback(store.state);

      playback?.setLoop(!playback.loop);
      break;
    }
    case 'toggleSubtitles': {
      selectTextTrack(store.state)?.toggleSubtitles();
      break;
    }
    default: {
      MEDIA_INPUT_ACTION_OVERRIDES[action]({ store });
    }
  }
}
