import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { SkinPicker } from './skin-picker';
import { SourcePicker } from './source-picker';
import { ThemeOptions } from './theme-options';

/**
 * Every player option, read from and written to the `PlayerOptionsProvider`. Skin and theme come first so they stay in
 * reach above the long source list.
 */
export function PlayerOptionsForm(): ReactNode {
  return (
    <View style={styles.form}>
      <SkinPicker />
      <ThemeOptions />
      <SourcePicker />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 24,
  },
});
