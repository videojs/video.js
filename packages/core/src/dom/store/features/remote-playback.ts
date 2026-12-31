import type { MediaRemotePlaybackState } from '@videojs/media';
import { isMediaRemotePlaybackCapable } from '@videojs/media';
import { isWebKitAirPlayCapable, listen, type WebkitAvailabilityEvent } from '@videojs/utils/dom';
import { noop } from '@videojs/utils/function';

import { definePlayerFeature } from '../../feature';
import { exitFullscreen, isFullscreen } from '../../presentation/fullscreen';
import { isRemotePlaybackConnected, requestRemotePlayback } from '../../presentation/remote-playback';

export const remotePlaybackFeature = definePlayerFeature({
  name: 'remotePlayback',
  state: ({ target }): MediaRemotePlaybackState => ({
    remotePlaybackState: 'disconnected',
    remotePlaybackProvider: undefined,
    remotePlaybackAvailability: 'unsupported',

    async promptRemotePlayback() {
      const { media, container } = target();
      if (isRemotePlaybackConnected(media)) return requestRemotePlayback(media);

      if (isFullscreen(container, media)) {
        await exitFullscreen(media);
      }

      return await requestRemotePlayback(media);
    },
  }),

  attach({ target, signal, set }) {
    const { media } = target;
    if (!isMediaRemotePlaybackCapable(media)) return;

    // Leave remote playback unsupported for media that disable it, rather than relying on the platform to reject
    // `watchAvailability()`: a custom media may not.
    if (media.disableRemotePlayback === true) return;

    const remote = media.remote;

    set({ remotePlaybackProvider: remote.provider });

    // Safari's W3C `media.remote` events don't fire reliably for AirPlay
    // session changes. When WebKit's AirPlay APIs are available, drive both
    // state slices off the WebKit events and skip the W3C listeners entirely
    // so the two paths can't double-write or conflict.
    if (!remote.provider && isWebKitAirPlayCapable(media)) {
      const syncConnection = () => {
        set({
          remotePlaybackState: media.webkitCurrentPlaybackTargetIsWireless ? 'connected' : 'disconnected',
        });
      };

      const syncAvailability = (event: Event) => {
        const { availability } = event as WebkitAvailabilityEvent;

        set({ remotePlaybackAvailability: availability === 'available' ? 'available' : 'unavailable' });
      };

      listen(media, 'webkitplaybacktargetavailabilitychanged', syncAvailability, { signal });
      listen(media, 'webkitcurrentplaybacktargetiswirelesschanged', syncConnection, { signal });

      // Sync initial connection state in case AirPlay was already active.
      syncConnection();
      return;
    }

    // The same remote handles events, availability and cleanup even if an extension is removed.
    const syncState = () => set({ remotePlaybackState: remote.state });

    syncState();

    listen(remote, 'connect', syncState, { signal });
    listen(remote, 'connecting', syncState, { signal });
    listen(remote, 'disconnect', syncState, { signal });

    remote
      .watchAvailability((available: boolean) => {
        set({ remotePlaybackAvailability: available ? 'available' : 'unavailable' });
      })
      .catch(() => {
        set({ remotePlaybackAvailability: 'unsupported' });
      });

    signal.addEventListener('abort', () => {
      // Some implementations return `void` rather than a promise.
      remote.cancelWatchAvailability?.()?.catch(noop);
    });
  },
});
