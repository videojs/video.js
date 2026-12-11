/**
 * The read side of DOM `TimeRanges`, which browser ranges and DOM-free range implementations both satisfy.
 *
 * @internal
 */
export interface TimeRangesLike {
  readonly length: number;
  start(index: number): number;
  end(index: number): number;
}

/**
 * Converts a time ranges object to an array of [start, end] tuples.
 *
 * @internal
 */
export function serializeTimeRanges(ranges: TimeRangesLike): Array<[number, number]> {
  const result: Array<[number, number]> = [];

  for (let i = 0; i < ranges.length; i++) {
    result.push([ranges.start(i), ranges.end(i)]);
  }

  return result;
}

/**
 * Seconds buffered past `time` in the range that holds it; `0` when no range holds it.
 *
 * @internal
 */
export function getBufferAhead(ranges: TimeRangesLike, time: number): number {
  for (let i = 0; i < ranges.length; i++) {
    if (time >= ranges.start(i) && time <= ranges.end(i)) return ranges.end(i) - time;
  }

  return 0;
}
