import { isUndefined } from '@videojs/utils/predicate';
import type { ReactNode } from 'react';
import { createContext, useContext, useMemo, useState } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import type { PlayerTheme } from '../ui/theme/resolve-theme';
import { ThemeProvider } from '../ui/theme/theme';
import { type Breakpoint, type BreakpointSheet, isAtLeast, isNarrow, matchBreakpoint } from './breakpoints';

export interface ContainerProps extends ViewProps {
  children?: ReactNode | undefined;
  /** Colors and type for the controls inside, such as `accentColor`. */
  theme?: PlayerTheme | undefined;
}

/**
 * The web skins' container breakpoints: their rem values at a 16px root font size.
 *
 * @internal
 */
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

/** @internal */
export interface ContainerRootProps extends ContainerProps {
  /** Width categories for `useContainerSize`. Skins may set their own; defaults to the web skins' breakpoints. */
  breakpoints?: BreakpointSheet | undefined;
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
export function Container(props: ContainerProps): ReactNode {
  return <ContainerRoot {...props} />;
}

/**
 * `Container` with the skin-only options, such as its own breakpoints.
 *
 * @internal
 */
export function ContainerRoot({
  children,
  style,
  theme,
  breakpoints = defaultBreakpoints,
  onLayout,
  ...props
}: ContainerRootProps): ReactNode {
  const [width, setWidth] = useState<number>();
  const size = isUndefined(width) ? undefined : matchBreakpoint(width, breakpoints);
  const value = useMemo<ContainerSize | undefined>(
    () =>
      isUndefined(size)
        ? undefined
        : { size, atLeast: (breakpoint) => isAtLeast(size, breakpoint), narrow: isNarrow(size) },
    [size]
  );

  return (
    <ThemeProvider theme={theme}>
      <ContainerSizeContext.Provider value={value}>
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
      </ContainerSizeContext.Provider>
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
