import { isUndefined } from '@videojs/utils/predicate';
import type { ReactNode } from 'react';
import { createContext, useContext, useMemo, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewProps } from 'react-native';

import type { PlayerTheme } from '../ui/theme/resolve-theme';
import { ThemeProvider } from '../ui/theme/theme';
import { type Breakpoint, type BreakpointSheet, isAtLeast, isNarrow, matchBreakpoint } from './breakpoints';

export interface ContainerProps extends ViewProps {
  children?: ReactNode | undefined;
  /** Colors and type for the controls inside, such as `accentColor`. */
  theme?: PlayerTheme | undefined;
  /**
   * The minimum width of each size category, in points. Skins show, hide, and resize controls by category, like the
   * web's `media-<breakpoint>:` container queries. A style prop: it is flattened over `defaultBreakpoints` like `style`
   * over a component's own styles, so it may set only some categories, or be an array of sheets.
   *
   * ```tsx
   * <VideoSkin breakpoints={{ sm: { minWidth: 400 } }}>
   * ```
   */
  breakpoints?: StyleProp<Partial<BreakpointSheet>> | undefined;
}

/** The web skins' container breakpoints: their rem values at a 16px root font size. */
export const defaultBreakpoints: BreakpointSheet = StyleSheet.create({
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
});

/** `breakpoints` over `defaultBreakpoints`, as `StyleSheet.flatten` layers styles. */
function flattenBreakpoints(breakpoints: ContainerProps['breakpoints']): BreakpointSheet {
  // `flatten`'s types only admit view, text, and image styles; it merges any object's keys.
  return StyleSheet.flatten([defaultBreakpoints, breakpoints] as StyleProp<object>) as BreakpointSheet;
}

/** @internal */
export interface ContainerSize {
  /** The largest category the player's width reaches, or `null` when it is narrower than every category. */
  size: Breakpoint | null;
  /** Whether the player is at least as wide as `breakpoint`, like the web's `media-<breakpoint>:` variants. */
  atLeast: (breakpoint: Breakpoint) => boolean;
  /** Too narrow for a bottom control bar, which every skin hides here. */
  narrow: boolean;
}

const ContainerSizeContext = createContext<ContainerSize | undefined>(undefined);

/**
 * The nearest `Container`'s size category, or `undefined` before its first layout, so callers can wait rather than
 * flash the narrowest layout. Consumers re-render only when the category changes, not on every width change.
 *
 * @internal
 */
export function useContainerSize(): ContainerSize | undefined {
  return useContext(ContainerSizeContext);
}

interface ContainerSizeProviderProps {
  /** The container's laid-out width, or `undefined` before its first layout. */
  width: number | undefined;
  breakpoints: ContainerProps['breakpoints'];
  children?: ReactNode | undefined;
}

function ContainerSizeProvider({ width, breakpoints, children }: ContainerSizeProviderProps): ReactNode {
  const size = isUndefined(width) ? undefined : matchBreakpoint(width, flattenBreakpoints(breakpoints));

  // Keyed on the category rather than the width, so consumers re-render only when it changes.
  const value = useMemo<ContainerSize | undefined>(
    () =>
      isUndefined(size)
        ? undefined
        : { size, atLeast: (breakpoint) => isAtLeast(size, breakpoint), narrow: isNarrow(size) },
    [size]
  );

  return <ContainerSizeContext.Provider value={value}>{children}</ContainerSizeContext.Provider>;
}

/**
 * The player's layout and stacking root. Holds the media surface and the chrome as siblings.
 *
 * It has to be a plain `<View>` rather than the native surface: Android registers `VideoJSPlayerView` through
 * `SimpleViewManager`, a leaf base that cannot host React children, and iOS assigns the `AVPlayerLayer`-backed view as
 * its `contentView`. `<Video>` declares `children?: never` for the same reason.
 *
 * Thinner than its web counterpart, which additionally registers itself as the store's `container` via
 * `useContainerAttach`, owns a `ContainerCore` for activity state, and provides a popup group. None of that is
 * reachable yet — `PlayerTarget.container` is `HTMLElement`-typed, so nothing can be registered. See
 * `NativePlayerTarget` for what de-DOMing it would unlock. Controls activity is reported by `Controls` instead.
 */
export function Container({ children, style, theme, breakpoints, onLayout, ...props }: ContainerProps): ReactNode {
  const [width, setWidth] = useState<number>();

  return (
    <ThemeProvider theme={theme}>
      <ContainerSizeProvider width={width} breakpoints={breakpoints}>
        <View
          style={[styles.container, style]}
          onLayout={(event) => {
            setWidth(event.nativeEvent.layout.width);
            onLayout?.(event);
          }}
          {...props}
        >
          {children}
        </View>
      </ContainerSizeProvider>
    </ThemeProvider>
  );
}

export namespace Container {
  export type Props = ContainerProps;
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
  },
});
