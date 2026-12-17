/**
 * Stand-in for the `react-native` package, which the site does not install. The builder treats it as it treats the
 * real one: a module outside the project, whose props it does not read.
 */
declare module 'react-native' {
  export interface ViewProps {
    children?: unknown;
    style?: unknown;
  }

  export interface PressableProps extends ViewProps {
    disabled?: boolean | null | undefined;
    onPress?: (() => void) | null | undefined;
  }
}
