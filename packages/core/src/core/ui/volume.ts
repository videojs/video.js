import type { MediaVolumeState } from '@videojs/media';

/** Whether audio counts as muted for a mute toggle, counting volume 0 as muted. */
export function isEffectivelyMuted(volume: Pick<MediaVolumeState, 'muted' | 'volume'>): boolean {
  return volume.muted || volume.volume === 0;
}
