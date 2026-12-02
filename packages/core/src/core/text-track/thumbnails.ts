import { isNumber, isPlainObject, isString } from '@videojs/utils/predicate';

import type { ThumbnailCoords } from '../ui/thumbnail/types';
import type { TextCueInit } from './app';

/**
 * One frame of a thumbnails track, carried as a cue's `value` in place of a `url#xywh=x,y,w,h` media fragment in its
 * `text`. `width`, `height`, and `coords` crop the frame out of a sprite sheet.
 */
export interface ThumbnailCueValue {
  url: string;
  width?: number | undefined;
  height?: number | undefined;
  coords?: ThumbnailCoords | undefined;
}

/**
 * Thumbnails from a Mux storyboard JSON file, `https://image.mux.com/{playbackId}/storyboard.json`, given its text or
 * its parsed JSON, so it also reads a track's `src` as its `format`. Each tile becomes a cue that runs to the next
 * tile's start, and the last to the storyboard's `duration`.
 *
 * ```ts
 * player.store.addTextTrack({ kind: 'metadata', label: 'thumbnails', src: storyboardUrl, format: muxStoryboard });
 * ```
 */
export function muxStoryboard(file: unknown): TextCueInit<ThumbnailCueValue>[] {
  const json: unknown = isString(file) ? JSON.parse(file) : file;
  if (!isPlainObject(json) || !isString(json.url) || !Array.isArray(json.tiles)) return [];

  const { url, tile_width: width, tile_height: height, duration } = json;
  const tiles = json.tiles
    .flatMap((tile) => {
      if (!isPlainObject(tile)) return [];

      const { start, x, y } = tile;
      if (!isNumber(start) || !isNumber(x) || !isNumber(y)) return [];

      return Number.isFinite(start) && Number.isFinite(x) && Number.isFinite(y) ? [{ start, x, y }] : [];
    })
    .sort((a, b) => a.start - b.start);

  return tiles.map(({ start, x, y }, index) => {
    const value: ThumbnailCueValue = { url, coords: { x, y } };

    if (isNumber(width) && Number.isFinite(width) && width > 0) value.width = width;

    if (isNumber(height) && Number.isFinite(height) && height > 0) value.height = height;

    const end = tiles[index + 1]?.start ?? duration;

    return { startTime: start, endTime: isNumber(end) && Number.isFinite(end) ? end : undefined, value };
  });
}
