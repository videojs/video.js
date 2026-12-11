import type { MediaTextCue } from '@videojs/media';
import { isNumber, isPlainObject, isString } from '@videojs/utils/predicate';

import type { ThumbnailCueValue } from '../../text-track/thumbnails';
import type { ThumbnailImage } from './types';

/**
 * Parse `url#xywh=x,y,w,h` into a URL and optional sprite coordinates.
 *
 * @internal
 */
export function parseMediaFragment(text: string, baseURL?: string): ThumbnailCueValue {
  const parts = text.trim().split('#');
  const rawURL = parts[0] ?? '';
  const hash = parts[1];

  const url = baseURL ? new URL(rawURL, baseURL).href : rawURL;

  if (!hash) return { url };

  const eqIndex = hash.indexOf('=');
  if (eqIndex === -1) return { url };

  const keys = hash.slice(0, eqIndex);
  const values = hash
    .slice(eqIndex + 1)
    .split(',')
    .map(Number);

  const data: Record<string, number> = {};

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const value = values[i];

    if (key && isNumber(value) && !Number.isNaN(value)) {
      data[key] = value;
    }
  }

  const result: ThumbnailCueValue = { url };

  if (isNumber(data.w)) result.width = data.w;

  if (isNumber(data.h)) result.height = data.h;

  if (isNumber(data.x) && isNumber(data.y)) result.coords = { x: data.x, y: data.y };

  return result;
}

type ThumbnailCue = Pick<MediaTextCue, 'startTime' | 'endTime' | 'text'> & { value?: unknown };

/** The frame a cue's `value` describes, which an app track can carry in place of a media fragment. */
function readThumbnailValue(cue: ThumbnailCue, baseURL?: string): ThumbnailCueValue | undefined {
  const { value } = cue;
  if (!isPlainObject(value) || !isString(value.url)) return undefined;

  const { url, width, height, coords } = value;
  const result: ThumbnailCueValue = { url: baseURL ? new URL(url, baseURL).href : url };

  if (isNumber(width) && isPositive(width)) result.width = width;

  if (isNumber(height) && isPositive(height)) result.height = height;

  if (isPlainObject(coords) && isNumber(coords.x) && isNumber(coords.y)) {
    if (Number.isFinite(coords.x) && Number.isFinite(coords.y)) result.coords = { x: coords.x, y: coords.y };
  }

  return result;
}

function isPositive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/**
 * Convert an array of text cues (e.g. `VTTCue` from a `<track>` element) into {@link ThumbnailImage} entries. A cue
 * whose `value` is an object with an image `url`, and optionally `width`, `height`, and `coords`, is read from that
 * `value`; any other cue's text is parsed as a media fragment.
 *
 * @internal
 */
export function mapCuesToThumbnails(cues: readonly ThumbnailCue[], baseURL?: string): ThumbnailImage[] {
  const images: ThumbnailImage[] = [];

  for (const cue of cues) {
    const frame = readThumbnailValue(cue, baseURL) ?? parseMediaFragment(cue.text, baseURL);
    const image: ThumbnailImage = { url: frame.url, startTime: cue.startTime, endTime: cue.endTime };

    if (frame.width) image.width = frame.width;

    if (frame.height) image.height = frame.height;

    if (frame.coords) image.coords = frame.coords;

    images.push(image);
  }

  return images;
}
