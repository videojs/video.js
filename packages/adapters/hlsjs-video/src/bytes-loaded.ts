import Hls from 'hls.js';

/**
 * Counts the media bytes hls.js downloads for the current source, starting over when a new manifest loads.
 *
 * @internal
 */
export function countBytesLoaded(hls: Hls): { readonly bytes: number } {
  const counter = { bytes: 0 };

  hls.on(Hls.Events.MANIFEST_LOADING, () => {
    counter.bytes = 0;
  });

  hls.on(Hls.Events.FRAG_LOADED, (_event, { frag, part }) => {
    counter.bytes += (part ?? frag).stats.loaded;
  });

  return counter;
}
