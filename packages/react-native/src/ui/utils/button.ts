import { StyleSheet } from 'react-native';

import { DEFAULT_ICON_SIZE } from '../theme/resolve-theme';

/** Size of the icons in the default controls, in points. Controls inside a `ThemeScope` read `iconSize` instead. */
export const ICON_SIZE = DEFAULT_ICON_SIZE;

export const buttonStyles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    borderRadius: 4,
  },
  disabled: {
    opacity: 0.4,
  },
});
