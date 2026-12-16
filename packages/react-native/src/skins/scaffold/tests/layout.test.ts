import { describe, expect, it } from 'vite-plus/test';

import { scaffoldLayout } from '../layout';

describe('scaffoldLayout', () => {
  it('keeps only the small center play button below the smallest bar width', () => {
    expect(scaffoldLayout(null)).toMatchObject({ narrow: true, showTitle: false, smallPlay: true });
  });

  it('brings back the title and settings from 3xs', () => {
    expect(scaffoldLayout('4xs')).toMatchObject({ narrow: false, showTitle: false, showSettings: false });
    expect(scaffoldLayout('3xs')).toMatchObject({ showTitle: true, showSettings: true });
  });

  it('splits the time into current and duration from xs', () => {
    expect(scaffoldLayout('2xs').splitTime).toBe(false);
    expect(scaffoldLayout('xs').splitTime).toBe(true);
  });

  it('grows the center play button from 360', () => {
    expect(scaffoldLayout('xs').smallPlay).toBe(true);
    expect(scaffoldLayout('360').smallPlay).toBe(false);
  });
});
