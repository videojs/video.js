import { isUndefined } from '@videojs/utils/predicate';
import type { ReactNode } from 'react';
import { createContext, useContext, useState } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import type { Breakpoint, PlayerTheme } from '../ui/theme/resolve-theme';
import { ThemeProvider, useTheme } from '../ui/theme/theme';

export interface ContainerProps extends ViewProps {
  /** The media surface and the components drawn over it. */
  children?: ReactNode | undefined;
  /** Colors and type for the controls inside, such as `accentColor`. */
  theme?: PlayerTheme | undefined;
}

const ContainerWidthContext = createContext<number | undefined>(undefined);

/**
 * The laid-out width of the nearest `Container`, in points, or `undefined` before its first layout. The react-native
 * stand-in for the web skin's `media-root` container queries.
 *
 * @internal
 */
export function useContainerWidth(): number | undefined {
  return useContext(ContainerWidthContext);
}

/** Whether the player is at least as wide as a breakpoint, like the web's `media-<breakpoint>:` variants. */
export type ContainerQuery = (breakpoint: Breakpoint) => boolean;

/**
 * Tests the nearest `Container`'s width against the theme's breakpoints, or `undefined` before its first layout, so
 * callers can wait rather than flash the narrowest layout. `!atLeast('sm')` is the web's `media-max-sm:`.
 *
 * @internal
 */
export function useContainerQuery(): ContainerQuery | undefined {
  const width = useContainerWidth();
  const { breakpoints } = useTheme();

  if (isUndefined(width)) return undefined;

  return (breakpoint) => width >= breakpoints[breakpoint];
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
export function Container({ children, style, theme, onLayout, ...props }: ContainerProps): ReactNode {
  const [width, setWidth] = useState<number>();

  return (
    <ThemeProvider theme={theme}>
      <ContainerWidthContext.Provider value={width}>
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
      </ContainerWidthContext.Provider>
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
