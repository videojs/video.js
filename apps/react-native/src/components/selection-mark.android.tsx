import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAppTheme } from '../app-theme';

/** The Material selection mark: a radio button before the label. */
export function SelectionMark({ selected }: { selected: boolean }): ReactNode {
  const { colors } = useAppTheme();
  const color = selected ? colors.primary : colors.onSurfaceVariant;

  return (
    <View style={[styles.ring, { borderColor: color }]}>
      {selected ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
    </View>
  );
}

// Material radio button: a 20dp ring with a 2dp stroke and a 10dp dot.
const styles = StyleSheet.create({
  ring: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
