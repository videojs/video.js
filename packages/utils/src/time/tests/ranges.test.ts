import { describe, expect, it } from 'vite-plus/test';

import { getBufferAhead, serializeTimeRanges, type TimeRangesLike } from '../ranges';

describe('serializeTimeRanges', () => {
  it('returns empty array for empty ranges', () => {
    const ranges = createTimeRanges([]);

    expect(serializeTimeRanges(ranges)).toEqual([]);
  });

  it('serializes single range', () => {
    const ranges = createTimeRanges([[0, 10]]);

    expect(serializeTimeRanges(ranges)).toEqual([[0, 10]]);
  });

  it('serializes multiple ranges', () => {
    const ranges = createTimeRanges([
      [0, 5],
      [10, 20],
      [30, 45],
    ]);

    expect(serializeTimeRanges(ranges)).toEqual([
      [0, 5],
      [10, 20],
      [30, 45],
    ]);
  });
});

function createTimeRanges(ranges: Array<[number, number]>): TimeRangesLike {
  return {
    length: ranges.length,
    start(index: number): number {
      const range = ranges[index];
      if (index < 0 || index >= ranges.length || !range) throw new RangeError('Index out of range');

      return range[0];
    },
    end(index: number): number {
      const range = ranges[index];
      if (index < 0 || index >= ranges.length || !range) throw new RangeError('Index out of range');

      return range[1];
    },
  };
}

describe('getBufferAhead', () => {
  const ranges = (...spans: [number, number][]): TimeRangesLike => ({
    length: spans.length,
    start: (i) => spans[i]![0],
    end: (i) => spans[i]![1],
  });

  it('measures the range that holds the time', () => {
    expect(getBufferAhead(ranges([0, 4], [10, 30]), 12)).toBe(18);
  });

  it('is zero when no range holds the time', () => {
    expect(getBufferAhead(ranges([0, 4]), 6)).toBe(0);
    expect(getBufferAhead(ranges(), 0)).toBe(0);
  });
});
