import { matchHls } from '@videojs/media';

import type { LazyMediaDefinition } from '../lazy-media';

/**
 * Plays HLS through hls.js with `HlsJsVideo`.
 *
 * @experimental
 */
export const hlsjsVideo: LazyMediaDefinition = {
  match: matchHls('mse'),
  source: true,
  fallback: true,
  preferPlayback: true,
  load: () => import('../hlsjs-video').then((m) => m.HlsJsVideo),
};
