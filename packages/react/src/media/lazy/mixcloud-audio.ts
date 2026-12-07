import { matchAdapterType } from '@videojs/media';

import type { LazyMediaDefinition } from '../lazy-media';

/**
 * Plays Mixcloud sources with `MixcloudAudio`.
 *
 * @experimental
 */
export const mixcloudAudio: LazyMediaDefinition = {
  match: matchAdapterType('mixcloud'),
  source: true,
  load: () => import('../mixcloud-audio').then((m) => m.MixcloudAudio),
};
