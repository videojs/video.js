import { describe, expect, it } from 'vite-plus/test';

import { neutralLayout } from '../layout';

describe('neutralLayout', () => {
  it('drops the bar below the smallest bar width', () => {
    expect(neutralLayout(null)).toMatchObject({ narrow: true, showTitle: false, smallPlay: true, compact: true });
    expect(neutralLayout('4xs').narrow).toBe(false);
  });

  it('brings back the title and settings from 3xs', () => {
    expect(neutralLayout('4xs')).toMatchObject({ showTitle: false, showSettings: false });
    expect(neutralLayout('3xs')).toMatchObject({ showTitle: true, showSettings: true });
  });

  it('loosens the bar from 2xs and grows the center play button from 360', () => {
    expect(neutralLayout('3xs').compact).toBe(true);
    expect(neutralLayout('2xs').compact).toBe(false);
    expect(neutralLayout('xs').smallPlay).toBe(true);
    expect(neutralLayout('360').smallPlay).toBe(false);
  });

  it('wraps the slider onto its own row until 2xl, where the duration joins the time', () => {
    expect(neutralLayout('xl')).toMatchObject({ singleRow: false, showDuration: false });
    expect(neutralLayout('2xl')).toMatchObject({ singleRow: true, showDuration: true });
  });

  it('lowers the title from md', () => {
    expect(neutralLayout('sm').roomyTitle).toBe(false);
    expect(neutralLayout('md').roomyTitle).toBe(true);
  });
});
