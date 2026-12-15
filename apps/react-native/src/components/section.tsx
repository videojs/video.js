import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../app-theme';

export interface SectionProps {
  title: string;
  /** Rendered at the end of the title row, such as a reset button. */
  action?: ReactNode;
  children: ReactNode;
}

/** A titled group of options on a card. */
export function Section({ title, action, children }: SectionProps): ReactNode {
  const { colors, radii, type } = useAppTheme();

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={[type.sectionTitle, { color: colors.sectionTitle }]} accessibilityRole="header">
          {title}
        </Text>
        {action}
      </View>
      <View style={[styles.card, { backgroundColor: colors.surface, borderRadius: radii.card }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // Fits a text-button action, so headers with and without one line up.
    minHeight: 40,
    paddingHorizontal: 16,
  },
  card: {
    overflow: 'hidden',
  },
});
