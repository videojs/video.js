import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { SkinPicker } from './skin-picker';
import { SourcePicker, type SourcePickerProps } from './source-picker';
import { ThemeOptions } from './theme-options';

export type PlayerOptionsFormProps = SourcePickerProps;

/** Every player option, read from and written to the `PlayerOptionsProvider`. */
export function PlayerOptionsForm(props: PlayerOptionsFormProps): ReactNode {
  return (
    <View style={styles.form}>
      <SourcePicker {...props} />
      <SkinPicker />
      <ThemeOptions />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 24,
  },
});
