import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';

import { useAppTheme } from '../app-theme';
import { Touchable } from './touchable';

export interface AppButtonProps {
  label: string;
  onPress: () => void;
  /** `filled` for a primary action, `text` for a low-emphasis one. */
  variant?: 'filled' | 'text';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A button in each platform's style: a pill on Material, a rounded rectangle on iOS. */
export function AppButton({ label, onPress, variant = 'filled', disabled = false, style }: AppButtonProps): ReactNode {
  const { colors, radii, type } = useAppTheme();
  const filled = variant === 'filled';

  return (
    <Touchable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      pressedStyle="fade"
      borderlessRipple={!filled}
      style={[
        styles.button,
        filled ? { backgroundColor: colors.primary, borderRadius: radii.button } : styles.text,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={[type.button, { color: filled ? colors.onPrimary : colors.primary }]}>{label}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 24,
    overflow: 'hidden',
  },
  text: {
    paddingHorizontal: 12,
  },
  disabled: {
    opacity: 0.38,
  },
});
