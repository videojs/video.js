import { isNumber, isUndefined } from '@videojs/utils/predicate';
import type { ReactNode } from 'react';
import { createContext, useContext, useMemo } from 'react';
import { processColor } from 'react-native';

import { useReduceTransparency } from '../utils/use-reduce-transparency';
import { type PlayerTheme, type ResolvedTheme, resolveTheme } from './resolve-theme';

/** `processColor` yields `0xAARRGGBB` (signed on Android), or an object for platform colors. */
function parseColor(color: string): number | undefined {
  const processed = processColor(color);

  return isNumber(processed) ? processed : undefined;
}

// The default is the resolved default theme, so controls rendered outside a `ThemeProvider` keep the default look.
const ThemeContext = createContext<ResolvedTheme>(resolveTheme({}, { reduceTransparency: false, parseColor }));

export interface ThemeProviderProps {
  theme?: PlayerTheme | undefined;
  children?: ReactNode | undefined;
}

/** Resolves `theme` against the system accessibility settings and provides it to the controls beneath. */
export function ThemeProvider({ theme, children }: ThemeProviderProps): ReactNode {
  const reduceTransparency = useReduceTransparency();
  const { accentColor, accentTextColor, fontFamily, controlsBeforeStart } = theme ?? {};

  // Keyed on the fields rather than the object, so an inline `theme={{ … }}` does not re-render every control.
  const value = useMemo(
    () =>
      resolveTheme(
        { accentColor, accentTextColor, fontFamily, controlsBeforeStart },
        { reduceTransparency, parseColor }
      ),
    [accentColor, accentTextColor, fontFamily, controlsBeforeStart, reduceTransparency]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export interface ThemeScopeProps {
  /** Icon and text color for the controls beneath, at rest and pressed. */
  color?: string | undefined;
  /** Icon size for the controls beneath, in points. */
  iconSize?: number | undefined;
  children?: ReactNode | undefined;
}

/**
 * Restyles the controls beneath, like setting `color` or `--media-icon-size` on a web container whose controls inherit
 * them. Skins use it for controls that differ from the rest, such as the center buttons on a `primary` fill.
 *
 * @internal
 */
export function ThemeScope({ color, iconSize, children }: ThemeScopeProps): ReactNode {
  const parent = useTheme();
  const value = useMemo(() => {
    const scoped = { ...parent, iconSize: iconSize ?? parent.iconSize };

    if (isUndefined(color)) return scoped;

    return { ...scoped, foreground: color, accentForeground: color, text: { ...parent.text, color } };
  }, [parent, color, iconSize]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * The resolved theme tokens for the nearest `ThemeProvider`.
 *
 * @internal
 */
export function useTheme(): ResolvedTheme {
  return useContext(ThemeContext);
}
