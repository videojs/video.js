import { matchAdapterType } from '@videojs/media';

import type { LazyMediaDefinition } from '../lazy-media';

/**
 * Plays YouTube sources with `YouTubeVideo`.
 *
 * @experimental
 */
export const youtubeVideo: LazyMediaDefinition = {
  match: matchAdapterType('youtube'),
  source: true,
  load: () => import('../youtube-video').then((m) => m.YouTubeVideo),
};
