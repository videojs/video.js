import type {
  MediaDiagnosticsCapability,
  MediaLiveLatencyCapability,
  MediaNetworkCapability,
  MediaStatsReading,
} from '@videojs/media';
import { getMediaElement, getMediaEngineName } from '@videojs/media/dom';
import { isHTMLVideoElement } from '@videojs/utils/dom';
import { isFiniteNumber, isNumber, isString } from '@videojs/utils/predicate';
import { isBlobUrl } from '@videojs/utils/string';
import { getBufferAhead } from '@videojs/utils/time';

import type { PlayerTarget } from '../../player';
import { FrameRateMeter, getDelivery } from './stats-video';

// The stats feature loads this module on its first read, so players that never show stats don't ship it.

/** What a media can measure beyond its element, each optional; anything it has is checked before it's used. */
type MediaFigures = Partial<MediaNetworkCapability & MediaLiveLatencyCapability & MediaDiagnosticsCapability>;

/** What the player observed since the source loaded. */
export interface SessionStats {
  startupTime: number | undefined;
  stalls: number | undefined;
  stallTime: number | undefined;
}

/**
 * Create a reader for this attach: each call returns a reading that measures a figure when it's read, from the media,
 * the native video element it plays through, the viewport, and the session the feature observed. Measuring stops when
 * `signal` aborts.
 *
 * @internal
 */
export function createStatsReader(
  target: PlayerTarget,
  signal: AbortSignal,
  readSession: () => SessionStats
): () => MediaStatsReading {
  let meter: { video: HTMLVideoElement; frameRate: FrameRateMeter } | null = null;

  signal.addEventListener('abort', () => meter?.frameRate.destroy(), { once: true });

  function readFrameRate(video: HTMLVideoElement): number | undefined {
    if (meter?.video !== video) {
      meter?.frameRate.destroy();
      meter = { video, frameRate: new FrameRateMeter(video) };
    }

    return meter.frameRate.read();
  }

  return () => {
    const { media } = target;
    const element = getMediaElement(media);
    const video = isHTMLVideoElement(element) ? element : undefined;

    // Measured once per reading, for the figures that share them.
    let quality: VideoPlaybackQuality | undefined;
    let viewport: DOMRect | undefined;

    const readQuality = () => (quality ??= video?.getVideoPlaybackQuality?.());
    const readViewport = () => (viewport ??= (element ?? target.container)?.getBoundingClientRect());

    return {
      get engine() {
        return getMediaEngineName(media);
      },
      get delivery() {
        return video && getDelivery(video);
      },
      get sourceUrl() {
        // An engine playing through Media Source leaves the element on an object URL, which names nothing useful; the
        // source the media was given does.
        const current = video?.currentSrc;

        return isLoadableUrl(current) ? current : readMediaSrc(media);
      },
      get videoWidth() {
        return video?.videoWidth || undefined;
      },
      get videoHeight() {
        return video?.videoHeight || undefined;
      },
      get frameRate() {
        return video && !signal.aborted ? readFrameRate(video) : undefined;
      },
      get decodedFrames() {
        return readQuality()?.totalVideoFrames;
      },
      get droppedFrames() {
        return readQuality()?.droppedVideoFrames;
      },
      get bandwidthEstimate() {
        return readNumber(media, 'bandwidthEstimate');
      },
      get bytesLoaded() {
        return readNumber(media, 'bytesLoaded');
      },
      get bufferAhead() {
        return video && getBufferAhead(video.buffered, video.currentTime);
      },
      get liveLatency() {
        return readNumber(media, 'liveLatency');
      },
      get targetLiveLatency() {
        return readNumber(media, 'targetLiveLatency');
      },
      // A media component's own host can lay out as `display: contents`, with no box of its own, so the viewport is
      // the native element behind the media, otherwise the player container.
      get viewportWidth() {
        const rect = readViewport();

        return rect && Math.round(rect.width);
      },
      get viewportHeight() {
        const rect = readViewport();

        return rect && Math.round(rect.height);
      },
      get pixelRatio() {
        return globalThis.devicePixelRatio;
      },
      get startupTime() {
        return readSession().startupTime;
      },
      get stalls() {
        return readSession().stalls;
      },
      get stallTime() {
        return readSession().stallTime;
      },
      get diagnostics() {
        const { diagnostics } = media as MediaFigures;

        return Array.isArray(diagnostics) ? diagnostics : undefined;
      },
      read(name) {
        const value = (media as unknown as Record<string, unknown>)[name];

        return isNumber(value) || isString(value) ? value : undefined;
      },
    };
  };
}

function readNumber(
  media: PlayerTarget['media'],
  name: Exclude<keyof MediaFigures, 'diagnostics'>
): number | undefined {
  // SAFETY: any media may lack the figure, or hold something else under its name, so the value is checked.
  const value: unknown = (media as MediaFigures)[name];

  return isFiniteNumber(value) ? value : undefined;
}

function isLoadableUrl(url: string | undefined): url is string {
  return !!url && !isBlobUrl(url);
}

function readMediaSrc(media: PlayerTarget['media']): string | undefined {
  // SAFETY: media hosts expose `src` as a string when they have one; anything else is checked below.
  const { src } = media as { src?: unknown };

  return isString(src) && isLoadableUrl(src) ? src : undefined;
}
