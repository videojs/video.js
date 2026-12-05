import { listen } from '@videojs/utils/dom';

import type { MuxDataOptions, MuxDataSdk } from './types';

type MuxDataStateData = NonNullable<ReturnType<NonNullable<MuxDataOptions['getStateData']>>>;

/**
 * Options for {@link monitorMedia}: the SDK's monitor options, less the state callbacks this integration supplies.
 *
 * @internal
 */
export interface MuxDataMonitorOptions extends Omit<MuxDataOptions, 'getStateData' | 'getPlayheadTime'> {
  /**
   * The URL of the stream the player is playing: a manifest or file URL, never a `blob:`. Read on every state read, so
   * it follows source changes. An empty string falls back to the element's `currentSrc`.
   */
  getSourceUrl: () => string;
}

/**
 * A live Mux Data monitor on one media element.
 *
 * @internal
 */
export interface MuxDataMonitor {
  emit: (type: string, data?: Record<string, unknown>) => void;
  updateData: (data: Record<string, unknown>) => void;
  addHLSJS: (options: Pick<MuxDataOptions, 'hlsjs' | 'Hls'>) => void;
  removeHLSJS: () => void;
  addDashJS: (options: Pick<MuxDataOptions, 'dashjs'>) => void;
  removeDashJS: () => void;
  destroy: () => void;
}

/** The element events the SDK's own `<video>` monitor forwards, which this integration reports the same way. */
const PLAYBACK_EVENTS = [
  'loadstart',
  'pause',
  'play',
  'playing',
  'seeking',
  'seeked',
  'timeupdate',
  'ratechange',
  'stalled',
  'waiting',
  'error',
  'ended',
] as const;

const MEDIA_ERR_ABORTED = 1;

const MEDIA_ERROR_MESSAGES: Record<number, string> = {
  2: 'MEDIA_ERR_NETWORK',
  3: 'MEDIA_ERR_DECODE',
  4: 'MEDIA_ERR_SRC_NOT_SUPPORTED',
};

function secondsToMs(seconds: number): number {
  return Math.floor(seconds * 1000);
}

function isFullscreen(): boolean {
  const doc = document as Document & { webkitFullscreenElement?: Element | null };

  return !!(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/** Safari's `getStartDate()`: the program date of the stream's start, when the manifest carries one. */
function startDateOf(target: HTMLMediaElement): number | undefined {
  const { getStartDate } = target as HTMLMediaElement & { getStartDate?: () => Date };
  const time = getStartDate?.call(target)?.getTime();

  return time || undefined;
}

/**
 * Monitor a media element with Mux Data through the SDK's custom-integration API (`init`, `emit`, `updateData`) rather
 * than its `<video>` monitor.
 *
 * The integration reports the same element events and state as the `<video>` monitor, with one difference: the source
 * URL comes from `getSourceUrl`, which reads it from the player's media, not from the element. Under MSE the element
 * only has a `blob:`, which the SDK reports as `MSE style URL`, and without an env key Mux Data cannot attribute such a
 * view. The SDK's `<video>` monitor always replaces a caller's state callback, so this owns the integration instead.
 *
 * Engine integrations (hls.js, dash.js) attach on top, as with the `<video>` monitor, and add their rendition, request,
 * and error data.
 *
 * @internal
 */
export function monitorMedia(
  sdk: MuxDataSdk,
  target: HTMLMediaElement,
  { getSourceUrl, ...options }: MuxDataMonitorOptions
): MuxDataMonitor {
  const emit: MuxDataMonitor['emit'] = (type, data) => (sdk.emit as (...args: unknown[]) => void)(target, type, data);

  const getPlayheadTime = () => secondsToMs(target.currentTime);

  const getStateData = (): MuxDataStateData => {
    const video = target as Partial<HTMLVideoElement>;
    const style = getComputedStyle(target);
    const playheadTime = getPlayheadTime();

    // Field for field what the SDK's `<video>` monitor reports, `preload`'s raw string included.
    const state: Record<string, unknown> = {
      player_is_paused: target.paused,
      player_width: parseInt(style.width, 10),
      player_height: parseInt(style.height, 10),
      player_autoplay_on: target.autoplay,
      player_preload_on: target.preload,
      player_language_code: target.lang,
      player_is_fullscreen: isFullscreen(),
      video_poster_url: video.poster,
      video_source_url: getSourceUrl() || target.currentSrc,
      video_source_duration: secondsToMs(target.duration),
      video_source_height: video.videoHeight,
      video_source_width: video.videoWidth,
      view_dropped_frame_count: video.getVideoPlaybackQuality?.().droppedVideoFrames,
    };

    const startDate = playheadTime > 0 ? startDateOf(target) : undefined;

    if (startDate) {
      state.player_program_time = startDate + playheadTime;

      if (target.seekable.length > 0) {
        state.player_live_edge_program_time = startDate + secondsToMs(target.seekable.end(target.seekable.length - 1));
      }
    }

    return state as MuxDataStateData;
  };

  sdk.init(target, {
    ...options,
    getPlayheadTime,
    getStateData,
    data: {
      player_software: 'HTML5 Video Element',
      ...options.data,
    },
  });

  emit('playerready');

  if (!target.paused) {
    emit('play');

    if (target.readyState > 2) emit('playing');
  }

  const cleanups = PLAYBACK_EVENTS.map((type) =>
    listen(target, type, () => {
      if (type !== 'error') return emit(type);

      const { error } = target;
      // An aborted load is the viewer's or the player's choice, not a playback failure.
      if (!error || error.code === MEDIA_ERR_ABORTED) return;

      emit('error', {
        player_error_code: error.code,
        player_error_message: MEDIA_ERROR_MESSAGES[error.code] ?? error.message,
      });
    })
  );

  const emitPlaybackMode = (mode: 'standard' | 'fullscreen' | 'pip') =>
    emit('playbackmodechange', { player_playback_mode: mode, player_playback_mode_data: '{}' });

  cleanups.push(
    listen(target, 'enterpictureinpicture', () => emitPlaybackMode('pip')),
    listen(target, 'leavepictureinpicture', () => emitPlaybackMode(isFullscreen() ? 'fullscreen' : 'standard')),
    listen(document, 'fullscreenchange', () => {
      const element = document.fullscreenElement;
      if (element && (element === target || element.contains(target))) return emitPlaybackMode('fullscreen');

      if (!isFullscreen()) emitPlaybackMode(document.pictureInPictureElement === target ? 'pip' : 'standard');
    })
  );

  return {
    emit,
    updateData: (data) => sdk.updateData(target, data),
    addHLSJS: (engine) => sdk.addHLSJS(target, engine as Parameters<MuxDataSdk['addHLSJS']>[1]),
    removeHLSJS: () => sdk.removeHLSJS(target),
    addDashJS: (engine) => sdk.addDashJS(target, engine as Parameters<MuxDataSdk['addDashJS']>[1]),
    removeDashJS: () => sdk.removeDashJS(target),
    destroy: () => {
      for (const cleanup of cleanups) cleanup();

      emit('destroy');
    },
  };
}
