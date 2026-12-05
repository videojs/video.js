import { matchAdapterType } from '@videojs/media';

import type { LazyMediaDefinition } from '../lazy-media';

/**
 * Plays `stream.mux.com` sources with `MuxVideo`.
 *
 * @experimental
 */
export const muxVideo: LazyMediaDefinition = {
  match: matchAdapterType('mux'),
  source: true,
  fallback: true,
  preferPlayback: true,
  load: () => import('../mux-video').then((m) => m.MuxVideo),
};
