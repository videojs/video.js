import type { MediaPlaybackState } from '@videojs/media';
import {
  isMediaAutoplayCapable,
  isMediaPauseCapable,
  isMediaPlayedCapable,
  isMediaSeekCapable,
  isMediaSourceCapable,
  MediaReadyState,
} from '@videojs/media';
import { listen } from '@videojs/utils/events';
import { isString } from '@videojs/utils/predicate';

import { definePlayerFeature } from '../../feature';

/** @internal */
export const playbackFeature = definePlayerFeature({
  name: 'playback',
  state: ({ target, set }): MediaPlaybackState => ({
    paused: true,
    ended: false,
    started: false,
    waiting: false,
    autoplay: false,
    autoplaying: false,
    loop: false,
    play() {
      const { media } = target();
      const playing = media.play();

      // The `play` event is queued, so sync now, or an immediate second toggle would read the old state. A refused
      // `play()` leaves `paused` true, and `media.ended` can lag behind a replay.
      if (isMediaPauseCapable(media) && !media.paused) set({ paused: false, ended: false, started: true });

      return playing;
    },
    pause() {
      const { media } = target();

      if (isMediaPauseCapable(media)) {
        // Pausing also clears the browser's own autoplay flag, without an event when the media was already paused.
        media.pause();
        // The `pause` event is queued, so sync now, or an immediate second toggle would read the old state.
        set({ paused: media.paused, autoplaying: false });
      }
    },
    setLoop(loop) {
      const { media } = target();
      if (!isMediaSeekCapable(media)) return;

      media.loop = loop;
      set({ loop: media.loop });
    },
  }),

  attach({ target, signal, store, get, set }) {
    const { media } = target;
    if (!isMediaPauseCapable(media) || !isMediaSeekCapable(media) || !isMediaSourceCapable(media)) return;

    const autoplayEnabled = () => isMediaAutoplayCapable(media) && media.autoplay;

    // The browser starts `autoplay` once it can play through, and doesn't announce a refusal. So a new source starts an
    // attempt, and the state tracks it until playback starts, `pause()` cancels it, or the media shows it was refused.
    let autoplayCheck: number | undefined;

    const cancelAutoplayCheck = () => {
      if (autoplayCheck !== undefined) cancelAnimationFrame(autoplayCheck);

      autoplayCheck = undefined;
    };

    const startAutoplay = () => {
      cancelAutoplayCheck();

      // Already able to play through but still paused: the browser refused it before the store attached.
      const autoplaying =
        autoplayEnabled() &&
        !!(media.currentSrc || media.src) &&
        media.paused &&
        !media.ended &&
        media.currentTime === 0 &&
        media.readyState < MediaReadyState.HAVE_ENOUGH_DATA;

      set({ autoplay: autoplayEnabled(), autoplaying });
    };

    const refuseAutoplay = () => {
      if (get().autoplaying) set({ autoplaying: false });
    };

    // The browser starts an allowed autoplay as the media can play through. Chromium's muted autoplay lands a task or a
    // frame after `canplaythrough`, but before the second frame, so a media still paused then was refused. Embeds, which
    // don't play through, report a refusal with `pause` or `error` instead.
    const checkAutoplay = () => {
      if (!get().autoplaying) return;

      cancelAutoplayCheck();
      autoplayCheck = requestAnimationFrame(() => {
        autoplayCheck = requestAnimationFrame(() => {
          autoplayCheck = undefined;

          if (media.paused) refuseAutoplay();
        });
      });
    };

    signal.addEventListener('abort', cancelAutoplayCheck);

    // `currentTime` when playback last ran short of data, or `null` when it did
    // not. Safari reports `HAVE_CURRENT_DATA` for the whole of some MSE streams
    // while decoding and presenting normally, so `readyState` never climbs back
    // over `HAVE_FUTURE_DATA` and `playing` never fires. A frame presented since
    // then is proof the browser had future data after all.
    let starvedAt: number | null = null;

    // Embeds report an empty `[0, 0]` range before anything plays, so only a range with length counts.
    const hasPlayed = (): boolean => {
      if (!isMediaPlayedCapable(media)) return false;

      const { played } = media;

      for (let index = 0; index < played.length; index++) {
        if (played.end(index) > played.start(index)) return true;
      }

      return false;
    };

    // `started` follows how the store's `src` and `paused` change, never media events. Media resets `paused` before a
    // new `src` reads back, so the store never holds a new source alongside the old one's playback.
    //   1. No source: not started.
    //   2. A different source: started only if it is already playing.
    //   3. The same source: stays started, or starts as `paused` goes from true to false.
    // Seeks don't start playback, since a start offset seeks too. Attaching reads the media once: `paused` can't tell
    // "never played" from "played, then paused" on a remount, so played ranges settle it.
    let lastSrc: string | undefined;
    let lastPaused = true;

    const resolveStarted = () => {
      const { src: appSrc, currentSrc, paused } = store.state;
      // The source the app set, which adapters keep across their own swaps (AirPlay, for example). A `<video>` with
      // `<source>` children has only a `currentSrc`.
      const src = (isString(appSrc) && appSrc) || (isString(currentSrc) && currentSrc) || '';
      const isPaused = paused !== false;
      const previousSrc = lastSrc;
      const wasPaused = lastPaused;

      lastSrc = src;
      lastPaused = isPaused;

      let started: boolean;

      if (!src) started = false;
      else if (previousSrc === undefined) started = !isPaused || hasPlayed();
      else if (src !== previousSrc) started = !isPaused;
      else started = get().started || (wasPaused && !isPaused);

      if (started === get().started) return;

      // Only a new source starts an autoplay attempt, so starting playback ends it.
      set(started ? { started, autoplaying: false } : { started });
    };

    if (__DEV__ && !('src' in store.state)) {
      console.warn('[vjs-core] the playback feature reports `started` only alongside the source feature');
    }

    // Resolved a microtask after the store notifies, so `started` publishes as its own change rather than inside the
    // notification that reported `src` and `paused`.
    const scheduleResolve = () =>
      queueMicrotask(() => {
        if (!signal.aborted) resolveStarted();
      });

    signal.addEventListener('abort', store.subscribe(scheduleResolve), { once: true });

    // `paused` is what the triggering event reports, which can differ from what the media reads by then.
    const write = (paused: boolean) => {
      const starved = media.readyState < MediaReadyState.HAVE_FUTURE_DATA && !paused;

      if (!starved) starvedAt = null;
      else starvedAt ??= media.currentTime;

      set({
        paused,
        ended: media.ended,
        waiting: starved && starvedAt === media.currentTime,
        autoplay: autoplayEnabled(),
        // Media fires no event when `loop` changes, so each sync picks up a change made outside `setLoop()`.
        loop: media.loop,
        // Only a new source starts an attempt; events can only end one.
        autoplaying: get().autoplaying && !get().started && !media.ended,
      });
    };

    const sync = () => write(media.paused);

    // The browser reports running short of data; only an advancing `currentTime`
    // reports recovering from it.
    const starve = () => {
      starvedAt = media.currentTime;
      sync();
    };

    // `play` reports that `paused` went false, even when a `pause()` in the same task has already set it back. Taking
    // the event's word keeps that transition in the store; the `pause` event that follows reports the reversal.
    const reportPlay = () => {
      starvedAt = media.currentTime;
      write(false);
    };

    startAutoplay();
    sync();

    listen(media, 'emptied', startAutoplay, { signal });
    listen(media, 'loadstart', startAutoplay, { signal });
    // A media element's load algorithm resets `paused` without a `pause` event and queues `emptied`/`loadstart`, which
    // the store already follows. Some adapters take a new `src` before their engine starts that load and announce it
    // only with `sourcechange`; this bridges them until they queue the load events on assignment.
    listen(media, 'sourcechange', sync, { signal });
    listen(media, 'loadstart', sync, { signal });
    listen(media, 'canplaythrough', checkAutoplay, { signal });
    listen(media, 'pause', refuseAutoplay, { signal });
    listen(media, 'error', refuseAutoplay, { signal });
    listen(media, 'emptied', starve, { signal });
    listen(media, 'play', reportPlay, { signal });
    listen(media, 'pause', sync, { signal });
    listen(media, 'ended', sync, { signal });
    listen(media, 'playing', sync, { signal });
    listen(media, 'waiting', starve, { signal });
    listen(media, 'seeking', starve, { signal });
    listen(media, 'seeked', sync, { signal });
    listen(media, 'canplay', sync, { signal });
    listen(media, 'timeupdate', sync, { signal });
  },
});
