import { describe, expect, it } from 'vite-plus/test';

import { defaultLayout } from '../layout';

describe('defaultLayout', () => {
  it('keeps only the center play button below the smallest bar width', () => {
    expect(defaultLayout(null)).toMatchObject({ narrow: true, showTitle: false, showSeek: false, smallPlay: true });
    expect(defaultLayout('5xs').narrow).toBe(true);
  });

  it('brings back the bar, then the title and settings, then the seek buttons as the player widens', () => {
    expect(defaultLayout('4xs')).toMatchObject({ narrow: false, showTitle: false, showSettings: false });
    expect(defaultLayout('3xs')).toMatchObject({ showTitle: true, showSettings: true, showSeek: false });
    expect(defaultLayout('2xs')).toMatchObject({ showSeek: true, showCurrentTime: true, showRemaining: false });
    expect(defaultLayout('sm').showRemaining).toBe(true);
  });

  it('gives the slider the current time’s room between 4xs and 2xs', () => {
    expect(defaultLayout('4xs').showCurrentTime).toBe(false);
    expect(defaultLayout('3xs').showCurrentTime).toBe(false);
  });

  it('moves the top-right group into the bar from lg', () => {
    expect(defaultLayout('md')).toMatchObject({ merged: false, showTopControls: true });
    expect(defaultLayout('lg')).toMatchObject({ merged: true, showTopControls: false });
  });

  it('widens the bar inset from 2xl', () => {
    expect(defaultLayout('xl').inset).toBe(8);
    expect(defaultLayout('2xl').inset).toBe(12);
  });
});
