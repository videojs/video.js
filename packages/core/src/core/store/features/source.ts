import type { MediaSourceState } from '@videojs/media';
import { isMediaSourceCapable, MediaReadyState } from '@videojs/media';
import { listen } from '@videojs/utils/events';

import { definePlayerFeature } from '../../feature';

/** @internal */
export const sourceFeature = definePlayerFeature({
  name: 'source',
  state: (): MediaSourceState => ({
    src: '',
    currentSrc: '',
    canPlay: false,
  }),

  attach({ target, signal, set }) {
    const { media } = target;
    if (!isMediaSourceCapable(media)) return;

    const sync = () =>
      set({
        src: media.src,
        currentSrc: media.currentSrc,
        canPlay: media.readyState >= MediaReadyState.HAVE_FUTURE_DATA,
      });

    sync();

    listen(media, 'canplay', sync, { signal });
    listen(media, 'canplaythrough', sync, { signal });
    // `emptied` and `loadstart` cover every source change on a media element. Some adapters take a new `src` before
    // their engine starts loading it and announce it only with `sourcechange`; this bridges them until they queue the
    // load events on assignment.
    listen(media, 'sourcechange', sync, { signal });
    listen(media, 'loadstart', sync, { signal });
    listen(media, 'emptied', sync, { signal });
  },
});
