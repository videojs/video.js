import { useTheme } from '@react-navigation/native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePlayerOptions, useSetPlayerOptions } from '../player-options/context';
import { FONTS } from '../player-options/fonts';
import { ColorPicker } from './color-picker';
import { Section } from './section';

export function ThemeOptions(): ReactNode {
  const { colors } = useTheme();
  const { accentColor, accentTextColor, fontId } = usePlayerOptions();
  const { setAccentColor, setAccentTextColor, setFont, resetTheme } = useSetPlayerOptions();

  const reset = (
    <Pressable onPress={resetTheme} accessibilityRole="button" hitSlop={8}>
      <Text style={[styles.reset, { color: colors.primary }]}>Reset</Text>
    </Pressable>
  );

  return (
    <Section title="Theme" action={reset}>
      <View style={styles.body}>
        <ColorPicker label="Accent color" value={accentColor} onChange={setAccentColor} unsetLabel="Default" />
        <ColorPicker
          label="Accent text color"
          value={accentTextColor}
          onChange={setAccentTextColor}
          unsetLabel="Auto"
        />

        <View style={styles.fontGroup}>
          <Text style={[styles.label, { color: colors.text }]}>Font</Text>
          <View
            style={[styles.segments, { borderColor: colors.border }]}
            accessibilityRole="radiogroup"
            accessibilityLabel="Font"
          >
            {FONTS.map((font, index) => {
              const selected = font.id === fontId;

              return (
                <Pressable
                  key={font.id}
                  onPress={() => setFont(font.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={[
                    styles.segment,
                    index > 0 && { borderLeftColor: colors.border, borderLeftWidth: StyleSheet.hairlineWidth },
                    selected && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: selected ? 'white' : colors.text },
                      font.fontFamily ? { fontFamily: font.fontFamily } : null,
                    ]}
                  >
                    {font.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: 16,
    gap: 20,
  },
  reset: {
    fontSize: 15,
  },
  fontGroup: {
    gap: 10,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
  segments: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  segmentText: {
    fontSize: 15,
  },
});
