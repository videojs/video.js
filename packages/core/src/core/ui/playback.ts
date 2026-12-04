import type { MediaPlaybackState } from '@videojs/media';

/** Whether playback has begun, counting a pending autoplay as begun. */
export function hasPlaybackStarted(playback: Pick<MediaPlaybackState, 'started' | 'autoplaying'>): boolean {
  return playback.started || playback.autoplaying;
}

/** Whether playback counts as playing for a play/pause toggle, counting a pending autoplay as playing. */
export function isPlaybackActive(playback: Pick<MediaPlaybackState, 'paused' | 'autoplaying'>): boolean {
  return !playback.paused || playback.autoplaying;
}
