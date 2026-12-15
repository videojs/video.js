import type { ImageStyle } from 'react-native';

/** CSS `object-fit`. */
export type ObjectFit = 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';

/** React Native's `resizeMode`, minus `repeat`, which has no `object-fit` equivalent. */
export type ResizeMode = Exclude<NonNullable<ImageStyle['resizeMode']>, 'repeat'>;

const resizeModeToObjectFit = {
  contain: 'contain',
  cover: 'cover',
  stretch: 'fill',
  center: 'scale-down',
  none: 'none',
} as const satisfies Record<ResizeMode, ObjectFit>;

/**
 * Resolve the fit from a style's `objectFit` and `resizeMode`. `objectFit` wins when both are set, as it does for React
 * Native's `<Image>`. `undefined` means neither was set.
 */
export function resolveObjectFit(objectFit?: ObjectFit, resizeMode?: ResizeMode): ObjectFit | undefined {
  return objectFit ?? (resizeMode && resizeModeToObjectFit[resizeMode]);
}
