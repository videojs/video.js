import { useTheme } from '@react-navigation/native';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PLACEHOLDER_COLOR } from './colors';

const SWATCHES = ['#ffffff', '#fa50b5', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ef4444', '#000000'];

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export interface ColorPickerProps {
  label: string;
  /** `undefined` means the player picks the color. */
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  /** Label of the swatch that clears the color, such as "Default" or "Auto". */
  unsetLabel: string;
}

/** Preset swatches plus a hex field for any other color. */
export function ColorPicker({ label, value, onChange, unsetLabel }: ColorPickerProps): ReactNode {
  const { colors } = useTheme();
  const [draft, setDraft] = useState(value ?? '');
  const [error, setError] = useState(false);
  const [shownValue, setShownValue] = useState(value);

  // Follow changes made elsewhere, such as a swatch press or a theme reset, by resetting the field during render.
  if (value !== shownValue) {
    setShownValue(value);
    setDraft(value ?? '');
    setError(false);
  }

  const commit = () => {
    const trimmed = draft.trim();
    if (!trimmed) return onChange(undefined);

    if (!HEX_PATTERN.test(trimmed)) {
      setError(true);
      return;
    }

    onChange(`#${trimmed.replace('#', '').toLowerCase()}`);
  };

  const preview = HEX_PATTERN.test(draft.trim()) ? `#${draft.trim().replace('#', '')}` : undefined;

  return (
    <View style={styles.picker}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>

      <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel={label}>
        <Pressable
          onPress={() => onChange(undefined)}
          accessibilityRole="radio"
          accessibilityLabel={unsetLabel}
          accessibilityState={{ checked: value === undefined }}
          style={[
            styles.swatch,
            styles.unsetSwatch,
            { borderColor: value === undefined ? colors.primary : colors.border },
          ]}
        >
          <Text style={[styles.unsetText, { color: colors.text }]}>{unsetLabel}</Text>
        </Pressable>
        {SWATCHES.map((swatch) => {
          const selected = value?.toLowerCase() === swatch;

          return (
            <Pressable
              key={swatch}
              onPress={() => onChange(swatch)}
              accessibilityRole="radio"
              accessibilityLabel={swatch}
              accessibilityState={{ checked: selected }}
              style={[styles.swatchRing, { borderColor: selected ? colors.primary : 'transparent' }]}
            >
              <View style={[styles.swatch, { backgroundColor: swatch, borderColor: colors.border }]} />
            </Pressable>
          );
        })}
      </View>

      <View style={styles.hexRow}>
        <View
          style={[styles.preview, { borderColor: colors.border, backgroundColor: preview ?? 'transparent' }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        <TextInput
          value={draft}
          onChangeText={(text) => {
            setDraft(text);
            setError(false);
          }}
          onSubmitEditing={commit}
          onEndEditing={commit}
          placeholder={`${unsetLabel} — or type a hex color`}
          placeholderTextColor={PLACEHOLDER_COLOR}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={9}
          returnKeyType="done"
          accessibilityLabel={`${label} hex value`}
          style={[styles.input, { color: colors.text, borderColor: error ? colors.notification : colors.border }]}
        />
      </View>
      {error ? <Text style={[styles.error, { color: colors.notification }]}>Use a hex color like #fa50b5.</Text> : null}
    </View>
  );
}

const SWATCH_SIZE = 28;

const styles = StyleSheet.create({
  picker: {
    gap: 10,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  swatchRing: {
    borderWidth: 2,
    borderRadius: SWATCH_SIZE,
    padding: 2,
  },
  swatch: {
    width: SWATCH_SIZE,
    height: SWATCH_SIZE,
    borderRadius: SWATCH_SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  unsetSwatch: {
    width: undefined,
    height: SWATCH_SIZE + 8,
    paddingHorizontal: 12,
    borderWidth: 2,
    justifyContent: 'center',
  },
  unsetText: {
    fontSize: 13,
    fontWeight: '500',
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  preview: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  error: {
    fontSize: 13,
  },
});
