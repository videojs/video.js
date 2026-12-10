import { isBlobUrl } from '@videojs/utils/string';

// The stats reader loads this module, so players that never show stats don't ship it.

/** How long the meter keeps counting frames after the last read, in milliseconds. */
const FRAME_RATE_IDLE_TIMEOUT = 5000;
/** The span of media time each frame-rate sample covers, in seconds. */
const FRAME_RATE_WINDOW = 1;

interface FrameSample {
  mediaTime: number;
  presentedFrames: number;
}

/**
 * Measures the frame rate a video presents, in frames per second of media time, so playback rate does not skew it.
 * Counting runs only while someone reads it: the first read starts it, and it stops once reads stop for a few seconds.
 *
 * @internal
 */
export class FrameRateMeter {
  #video: HTMLVideoElement;
  #frameRate: number | undefined;
  #anchor: FrameSample | null = null;
  #callbackId: number | null = null;
  #lastReadAt = 0;

  constructor(video: HTMLVideoElement) {
    this.#video = video;
  }

  /** The most recent measurement, or `undefined` before a full sample or where the browser cannot count frames. */
  read(): number | undefined {
    this.#lastReadAt = performance.now();
    this.#start();

    return this.#frameRate;
  }

  destroy(): void {
    this.#stop();
    this.#frameRate = undefined;
  }

  #start(): void {
    if (this.#callbackId !== null || !('requestVideoFrameCallback' in this.#video)) return;

    this.#callbackId = this.#video.requestVideoFrameCallback(this.#onFrame);
  }

  #stop(): void {
    if (this.#callbackId !== null) this.#video.cancelVideoFrameCallback(this.#callbackId);

    this.#callbackId = null;
    this.#anchor = null;
  }

  #onFrame = (now: DOMHighResTimeStamp, metadata: VideoFrameCallbackMetadata): void => {
    this.#callbackId = null;

    if (now - this.#lastReadAt > FRAME_RATE_IDLE_TIMEOUT) {
      this.#stop();
      return;
    }

    this.#sample({ mediaTime: metadata.mediaTime, presentedFrames: metadata.presentedFrames });
    this.#start();
  };

  #sample(sample: FrameSample): void {
    const anchor = this.#anchor;
    const elapsed = anchor ? sample.mediaTime - anchor.mediaTime : 0;

    // A seek moves media time without presenting the frames in between, so start counting again from here.
    if (!anchor || elapsed < 0 || elapsed > FRAME_RATE_WINDOW * 2) {
      this.#anchor = sample;
      return;
    }

    if (elapsed < FRAME_RATE_WINDOW) return;

    this.#frameRate = (sample.presentedFrames - anchor.presentedFrames) / elapsed;
    this.#anchor = sample;
  }
}

/**
 * How media data reaches a video element: through Media Source Extensions, or the browser's own loading.
 *
 * @internal
 */
export function getDelivery(video: HTMLVideoElement): 'mse' | 'native' | undefined {
  const { currentSrc, srcObject } = video;
  // Media Source Extensions attach through an object URL or, with `ManagedMediaSource`, through `srcObject`.
  if (isBlobUrl(currentSrc)) return 'mse';

  if (srcObject && !(globalThis.MediaStream && srcObject instanceof MediaStream)) return 'mse';

  return currentSrc ? 'native' : undefined;
}
