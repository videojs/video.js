import { matchAdapterType } from '@videojs/media';

import type { LazyMediaDefinition } from '../lazy-media';

/**
 * Plays Spotify sources with `SpotifyAudio`.
 *
 * @experimental
 */
export const spotifyAudio: LazyMediaDefinition = {
  match: matchAdapterType('spotify'),
  source: true,
  load: () => import('../spotify-audio').then((m) => m.SpotifyAudio),
};
