import { matchAdapterType } from '@videojs/media';

import type { LazyMediaDefinition } from '../lazy-media';

/**
 * Plays SoundCloud sources with `SoundCloudAudio`.
 *
 * @experimental
 */
export const soundcloudAudio: LazyMediaDefinition = {
  match: matchAdapterType('soundcloud'),
  source: true,
  load: () => import('../soundcloud-audio').then((m) => m.SoundCloudAudio),
};
