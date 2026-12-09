import { useTheme } from '@react-navigation/native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export interface OptionRowProps {
  title: string;
  subtitle?: string | undefined;
  /** Short label shown after the title, such as "Live". */
  badge?: string | undefined;
  selected: boolean;
  onPress: () => void;
  /** Draws the divider above the row; off for the first row in a card. */
  divider?: boolean | undefined;
}

/** One choice in a single-select list, with a checkmark on the selected row. */
export function OptionRow({ title, subtitle, badge, selected, onPress, divider = true }: OptionRowProps): ReactNode {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        styles.row,
        divider && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
        pressed && { backgroundColor: colors.border },
      ]}
    >
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {badge ? (
            <Text style={[styles.badge, { color: colors.notification, borderColor: colors.notification }]}>
              {badge}
            </Text>
          ) : null}
        </View>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.text }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.check, { color: colors.primary }]}>{selected ? '✓' : ''}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 16,
  },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  subtitle: {
    fontSize: 13,
    opacity: 0.6,
  },
  check: {
    width: 20,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
});
