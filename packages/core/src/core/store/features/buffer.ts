import type { MediaBufferState } from '@videojs/media';
import { isMediaBufferCapable } from '@videojs/media';
import { listen } from '@videojs/utils/events';
import { serializeTimeRanges } from '@videojs/utils/time';

import { definePlayerFeature } from '../../feature';

/** @internal */
export const bufferFeature = definePlayerFeature({
  name: 'buffer',
  state: (): MediaBufferState => ({
    buffered: [],
    seekable: [],
  }),

  attach({ target, signal, set }) {
    const { media } = target;
    if (!isMediaBufferCapable(media)) return;

    const sync = () => {
      // An adapter has no time ranges once it detaches from its element.
      const ranges = isMediaBufferCapable(media) ? media : null;

      set({
        buffered: ranges ? serializeTimeRanges(ranges.buffered) : [],
        seekable: ranges ? serializeTimeRanges(ranges.seekable) : [],
      });
    };

    sync();

    listen(media, 'loadedmetadata', sync, { signal });
    listen(media, 'durationchange', sync, { signal });
    listen(media, 'progress', sync, { signal });
    listen(media, 'emptied', sync, { signal });
  },
});
