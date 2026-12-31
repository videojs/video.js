import type { MediaStatsReading } from '@videojs/media';

/** A stats reading with the given figures, and other numbers or strings the media has under `properties`. */
export function createReading(
  figures: Partial<Omit<MediaStatsReading, 'read'>> = {},
  properties: Record<string, number | string> = {}
): MediaStatsReading {
  return {
    engine: undefined,
    delivery: undefined,
    sourceUrl: undefined,
    videoWidth: undefined,
    videoHeight: undefined,
    frameRate: undefined,
    decodedFrames: undefined,
    droppedFrames: undefined,
    bandwidthEstimate: undefined,
    bytesLoaded: undefined,
    bufferAhead: undefined,
    liveLatency: undefined,
    targetLiveLatency: undefined,
    viewportWidth: undefined,
    viewportHeight: undefined,
    pixelRatio: undefined,
    startupTime: undefined,
    stalls: undefined,
    stallTime: undefined,
    diagnostics: undefined,
    ...figures,
    read: (name) => properties[name],
  };
}
