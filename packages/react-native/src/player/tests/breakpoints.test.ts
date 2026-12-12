import { describe, expect, it } from 'vite-plus/test';

import { type BreakpointSheet, isAtLeast, isNarrow, matchBreakpoint } from '../breakpoints';

// The web skins' sizes; `defaultBreakpoints` lives beside `Container`, which imports `react-native`.
const WEB: BreakpointSheet = {
  '5xs': { minWidth: 160 },
  '4xs': { minWidth: 200 },
  '3xs': { minWidth: 240 },
  '2xs': { minWidth: 280 },
  xs: { minWidth: 320 },
  '360': { minWidth: 360 },
  sm: { minWidth: 384 },
  md: { minWidth: 448 },
  lg: { minWidth: 512 },
  xl: { minWidth: 576 },
  '2xl': { minWidth: 672 },
};

describe('matchBreakpoint', () => {
  it('picks the largest category the width reaches, inclusive of its minimum', () => {
    expect(matchBreakpoint(239.5, WEB)).toBe('4xs');
    expect(matchBreakpoint(240, WEB)).toBe('3xs');
    expect(matchBreakpoint(370, WEB)).toBe('360');
    expect(matchBreakpoint(511, WEB)).toBe('md');
    expect(matchBreakpoint(2000, WEB)).toBe('2xl');
  });

  it('gives null below the smallest category', () => {
    expect(matchBreakpoint(100, WEB)).toBeNull();
  });

  it('measures against a skin’s own sheet', () => {
    const sheet = { ...WEB, xs: { minWidth: 340 } } satisfies BreakpointSheet;

    expect(matchBreakpoint(330, WEB)).toBe('xs');
    expect(matchBreakpoint(330, sheet)).toBe('2xs');
  });
});

describe('isAtLeast', () => {
  it('includes the category itself and those below it', () => {
    expect(isAtLeast('md', 'md')).toBe(true);
    expect(isAtLeast('md', '2xs')).toBe(true);
    expect(isAtLeast('md', 'lg')).toBe(false);
    expect(isAtLeast('360', 'xs')).toBe(true);
    expect(isAtLeast('xs', '360')).toBe(false);
  });

  it('is false for every category when narrower than all of them', () => {
    expect(isAtLeast(null, '5xs')).toBe(false);
  });
});

describe('isNarrow', () => {
  it('holds below 4xs', () => {
    expect(isNarrow(null)).toBe(true);
    expect(isNarrow('5xs')).toBe(true);
    expect(isNarrow('4xs')).toBe(false);
  });
});
