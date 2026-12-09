import type { ReactNode } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { useAppTheme } from '../app-theme';

export interface AppTextFieldProps extends Omit<TextInputProps, 'placeholderTextColor'> {
  /** Draws the outline in the error color. */
  error?: boolean;
}

/** An outlined text field: Material's 4dp outlined field on Android, a rounded bordered field on iOS. */
export function AppTextField({ error = false, style, ...props }: AppTextFieldProps): ReactNode {
  const { colors, radii, type } = useAppTheme();

  return (
    <TextInput
      placeholderTextColor={colors.onSurfaceVariant}
      cursorColor={colors.primary}
      selectionColor={colors.primary}
      style={[
        styles.field,
        type.body,
        { color: colors.onSurface, borderColor: error ? colors.error : colors.outline, borderRadius: radii.field },
        style,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  field: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 44,
  },
});
