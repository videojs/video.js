import { type ComponentRef, type ReactNode, useRef } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { useAppTheme } from '../app-theme';
import { Touchable } from './touchable';

export interface AppTextFieldProps extends Omit<TextInputProps, 'placeholderTextColor'> {
  /** Draws the outline in the error color. */
  error?: boolean;
  /** Shows a clear button while the field has a value, then refocuses the field once pressed. */
  onClear?: () => void;
}

/** An outlined text field: Material's 4dp outlined field on Android, a rounded bordered field on iOS. */
export function AppTextField({ error = false, onClear, style, ...props }: AppTextFieldProps): ReactNode {
  const { colors, radii, type } = useAppTheme();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  return (
    <View style={[styles.field, { borderColor: error ? colors.error : colors.outline, borderRadius: radii.field }]}>
      <TextInput
        ref={inputRef}
        placeholderTextColor={colors.onSurfaceVariant}
        cursorColor={colors.primary}
        selectionColor={colors.primary}
        style={[styles.input, type.body, { color: colors.onSurface }, style]}
        {...props}
      />
      {onClear && props.value ? (
        <Touchable
          onPress={() => {
            onClear();
            inputRef.current?.focus();
          }}
          borderlessRipple
          accessibilityRole="button"
          accessibilityLabel="Clear"
          hitSlop={8}
          style={styles.clear}
        >
          <Text style={[styles.clearIcon, { color: colors.onSurfaceVariant }]}>✕</Text>
        </Touchable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    minHeight: 44,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clear: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    marginRight: 6,
    borderRadius: 16,
  },
  clearIcon: {
    fontSize: 16,
  },
});
