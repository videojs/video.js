import { describe, expect, it } from 'vite-plus/test';

import { resolveTheme, type ThemeEnvironment } from '../resolve-theme';

/** Parses `#rrggbb` to `0xAARRGGBB` the way `processColor` does on iOS; anything else has no fixed value. */
function parseHex(color: string): number | undefined {
  const match = /^#([0-9a-f]{6})$/i.exec(color);

  return match ? (0xff000000 | Number.parseInt(match[1]!, 16)) >>> 0 : undefined;
}

const env: ThemeEnvironment = { reduceTransparency: false, parseColor: parseHex };

describe('resolveTheme', () => {
  it('keeps white content and a faint highlight without an accent', () => {
    const theme = resolveTheme({}, env);

    expect(theme.accent).toBe('rgba(255, 255, 255, 0.1)');
    expect(theme.accentForeground).toBe(theme.foreground);
    expect(theme.trackFill).toBe(theme.foreground);
  });

  it('keeps the slider thumb white whatever the accent', () => {
    expect(resolveTheme({ accentColor: '#2563eb' }, env).thumb).toBe('white');
  });

  it('uses the accent for the pressed highlight and slider fill', () => {
    const theme = resolveTheme({ accentColor: '#2563eb' }, env);

    expect(theme.accent).toBe('#2563eb');
    expect(theme.trackFill).toBe('#2563eb');
  });

  it('picks the higher-contrast text color for the accent', () => {
    expect(resolveTheme({ accentColor: '#2563eb' }, env).accentForeground).toBe('white');
    expect(resolveTheme({ accentColor: '#facc15' }, env).accentForeground).toBe('black');
  });

  it('reads Android signed colors the same as unsigned ones', () => {
    const signed: ThemeEnvironment = { ...env, parseColor: (color) => (parseHex(color) ?? 0) | 0 };

    expect(resolveTheme({ accentColor: '#facc15' }, signed).accentForeground).toBe('black');
  });

  it('prefers an explicit accent text color', () => {
    expect(resolveTheme({ accentColor: '#facc15', accentTextColor: 'navy' }, env).accentForeground).toBe('navy');
  });

  it('falls back to the foreground for an accent without a fixed value', () => {
    const theme = resolveTheme({ accentColor: 'PlatformColor(systemBlue)' }, env);

    expect(theme.accentForeground).toBe(theme.foreground);
  });

  it('adds the font family to the text style only when set', () => {
    expect(resolveTheme({}, env).text).toEqual({ color: 'white' });
    expect(resolveTheme({ fontFamily: 'Inter' }, env).text).toEqual({ color: 'white', fontFamily: 'Inter' });
  });

  it('keeps the controls before playback starts only when set to visible', () => {
    expect(resolveTheme({}, env).controlsBeforeStart).toBe(false);
    expect(resolveTheme({ controlsBeforeStart: 'hidden' }, env).controlsBeforeStart).toBe(false);
    expect(resolveTheme({ controlsBeforeStart: 'visible' }, env).controlsBeforeStart).toBe(true);
  });

  it('defaults the primary action to white with black content', () => {
    const theme = resolveTheme({}, env);

    expect(theme.primary).toBe('white');
    expect(theme.primaryForeground).toBe('black');
  });

  it('uses the accent for the primary action with contrasting content', () => {
    const theme = resolveTheme({ accentColor: '#2563eb' }, env);

    expect(theme.primary).toBe('#2563eb');
    expect(theme.primaryForeground).toBe('white');
  });

  it('mixes 15% of the primary foreground into the pressed primary in Oklab', () => {
    // Oklab lightness 0.85 is linear 0.85³ ≈ 0.614, sRGB ≈ 206; mixing in sRGB space would give 217.
    expect(resolveTheme({ accentColor: '#ffffff', accentTextColor: '#000000' }, env).primaryPressed).toBe(
      'rgb(206, 206, 206)'
    );
  });

  it('leaves the pressed primary unmixed when a color has no fixed value', () => {
    expect(resolveTheme({ accentColor: 'PlatformColor(systemBlue)' }, env).primaryPressed).toBe(
      'PlatformColor(systemBlue)'
    );
  });

  it('mixes the backdrop with transparency', () => {
    const theme = resolveTheme({}, { ...env, parseColor: (color) => (color === 'black' ? 0xff000000 : undefined) });

    expect(theme.backdrop(0.35)).toBe('rgba(0, 0, 0, 0.35)');
  });

  it('makes translucent surfaces opaque under reduced transparency', () => {
    const theme = resolveTheme({}, { ...env, reduceTransparency: true });

    expect(theme.backdrop(0.35)).toBe(theme.background);
    expect(theme.popover).toBe(theme.background);
    expect(theme.surface).toBe(theme.background);
    expect(theme.surfaceHighlight).toContain('inset 0 1px 0 0 rgba(255, 255, 255, 0.25)');
    expect(theme.track).not.toMatch(/rgba/);
    expect(theme.trackBuffer).not.toMatch(/rgba/);
  });
});
