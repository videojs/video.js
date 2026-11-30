import type { MuxSourceBase } from './source';

/**
 * The `customData` a Mux custom Cast receiver reads from a load request, under the `mux` key. Matches what
 * `<mux-video>` sends, minus the playback values (`startTime`, `preferCmcd`) Video.js has no counterpart for.
 */
export interface MuxCastCustomData {
  mux: {
    playbackId: string;
    minResolution?: string | undefined;
    maxResolution?: string | undefined;
    renditionOrder?: string | undefined;
    customDomain?: string | undefined;
    tokens: { drm?: string | undefined };
    /**
     * Whether the receiver skips Mux Data. A Mux Media only knows its source, so it sends `true`; the Mux Data
     * extension sends `false` with its own settings when it is registered, so the receiver reports only when the sender
     * does.
     */
    disableTracking: boolean;
  };
}

/**
 * Build the Mux Cast receiver payload a source describes. Returns `undefined` without a playback ID: a plain URL has
 * nothing for a Mux receiver to read.
 *
 * @internal
 */
export function createMuxCastCustomData(source?: MuxSourceBase | null): MuxCastCustomData | undefined {
  if (!source?.playbackId) return undefined;

  const { playbackId, customDomain, playback, drm } = source;

  return {
    mux: {
      playbackId,
      minResolution: playback?.minResolution,
      maxResolution: playback?.maxResolution,
      renditionOrder: playback?.renditionOrder,
      customDomain,
      tokens: { drm: drm?.token },
      disableTracking: true,
    },
  };
}
