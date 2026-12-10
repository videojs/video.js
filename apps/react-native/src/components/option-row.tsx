import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../app-theme';
import { SelectionMark } from './selection-mark';
import { Touchable } from './touchable';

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

/** One choice in a single-select list: a radio button before the label on Android, a checkmark after it on iOS. */
export function OptionRow({ title, subtitle, badge, selected, onPress, divider = true }: OptionRowProps): ReactNode {
  const { colors, type, selectionPlacement } = useAppTheme();
  const mark = <SelectionMark selected={selected} />;

  return (
    <Touchable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[styles.row, divider && { borderTopColor: colors.divider, borderTopWidth: StyleSheet.hairlineWidth }]}
    >
      {selectionPlacement === 'leading' ? mark : null}
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={[type.rowTitle, { color: colors.onSurface }]}>{title}</Text>
          {badge ? (
            <Text style={[styles.badge, { color: colors.error, borderColor: colors.error }]}>{badge}</Text>
          ) : null}
        </View>
        {subtitle ? (
          <Text style={[type.rowSubtitle, { color: colors.onSurfaceVariant }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {selectionPlacement === 'trailing' ? mark : null}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 56,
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
  badge: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
});
