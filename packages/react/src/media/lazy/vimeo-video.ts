import { matchAdapterType } from '@videojs/media';

import type { LazyMediaDefinition } from '../lazy-media';

/**
 * Plays Vimeo sources with `VimeoVideo`.
 *
 * @experimental
 */
export const vimeoVideo: LazyMediaDefinition = {
  match: matchAdapterType('vimeo'),
  source: true,
  load: () => import('../vimeo-video').then((m) => m.VimeoVideo),
};
