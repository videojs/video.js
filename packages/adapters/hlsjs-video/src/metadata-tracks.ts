import type { Constructor } from '@videojs/utils/types';
import Hls from 'hls.js';

import type { HlsEngineHost } from './types';

/**
 * Ensures user-authored default metadata and chapters `<track>` elements stay hidden so browsers load their cues when
 * hls.js is active.
 *
 * Track elements are left in place rather than replaced, so React and `CustomMediaElement` keep valid references to the
 * nodes they render. Cues on sideloaded tracks are preserved in place by `withPreservedTextTracks`.
 */
export function HlsJsMetadataTracksMixin<Base extends Constructor<HlsEngineHost>>(BaseClass: Base) {
  class HlsJsMetadataTracks extends (BaseClass as Constructor<HlsEngineHost>) {
    constructor(...args: any[]) {
      super(...args);

      // Watch out here, AFTER the manifest is loaded!
      this.engine?.on(Hls.Events.MANIFEST_LOADED, () => this.#forceHiddenTracks());
      this.engine?.on(Hls.Events.MEDIA_ATTACHED, () => this.#forceHiddenTracks());
    }

    #forceHiddenTracks(): void {
      // The hls.js delegate always binds to the real `<video>` element.
      const target = this.target as HTMLVideoElement | null;
      if (!target) return;

      for (const trackEl of target.querySelectorAll('track')) {
        const { track } = trackEl;
        if (!track || !(track.kind === 'metadata' || track.kind === 'chapters')) continue;

        if (trackEl.default && track.mode !== 'hidden') {
          track.mode = 'hidden';
        }
      }
    }
  }

  return HlsJsMetadataTracks as unknown as Base;
}
