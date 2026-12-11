import { matchAdapterType } from '@videojs/media';

import type { LazyMediaDefinition } from '../lazy-media';

/**
 * Plays DASH with `DashVideo`.
 *
 * @experimental
 */
export const dashVideo: LazyMediaDefinition = {
  match: matchAdapterType('dash'),
  source: true,
  fallback: true,
  load: () => import('../dash-video').then((m) => m.DashVideo),
};
