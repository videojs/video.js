import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useAppTheme } from '../app-theme';

/** The iOS selection mark: a checkmark after the label, blank when unselected. Android has a radio button instead. */
export function SelectionMark({ selected }: { selected: boolean }): ReactNode {
  const { colors } = useAppTheme();

  return <Text style={[styles.check, { color: colors.primary }]}>{selected ? '✓' : ''}</Text>;
}

const styles = StyleSheet.create({
  check: {
    width: 20,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
});
