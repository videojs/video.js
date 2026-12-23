import type { ReactNode } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { useAppTheme } from '../app-theme';
import { usePlayerOptions, useSetPlayerOptions } from '../player-options/context';
import { FONTS } from '../player-options/fonts';
import { AppButton } from './app-button';
import { ColorPicker } from './color-picker';
import { Section } from './section';
import { Touchable } from './touchable';

export function ThemeOptions(): ReactNode {
  const { colors, radii, type, segmentedCheckmark } = useAppTheme();
  const { accentColor, accentTextColor, fontId, controlsBeforeStart } = usePlayerOptions();
  const { setAccentColor, setAccentTextColor, setFont, setControlsBeforeStart, resetTheme } = useSetPlayerOptions();

  return (
    <Section title="Theme" action={<AppButton label="Reset" variant="text" onPress={resetTheme} />}>
      <View style={styles.body}>
        <ColorPicker label="Accent color" value={accentColor} onChange={setAccentColor} unsetLabel="Default" />
        <ColorPicker
          label="Accent text color"
          value={accentTextColor}
          onChange={setAccentTextColor}
          unsetLabel="Auto"
        />

        <View style={styles.fontGroup}>
          <Text style={[type.body, { color: colors.onSurface }]}>Font</Text>
          <View
            style={[styles.segments, { borderColor: colors.outline, borderRadius: radii.segmented }]}
            accessibilityRole="radiogroup"
            accessibilityLabel="Font"
          >
            {FONTS.map((font, index) => {
              const selected = font.id === fontId;

              return (
                <Touchable
                  key={font.id}
                  onPress={() => setFont(font.id)}
                  accessibilityRole="radio"
                  accessibilityLabel={font.label}
                  accessibilityState={{ checked: selected }}
                  style={[
                    styles.segment,
                    index > 0 && { borderLeftColor: colors.outline, borderLeftWidth: 1 },
                    selected && { backgroundColor: colors.selectedContainer },
                  ]}
                >
                  <Text
                    style={[
                      type.button,
                      { color: selected ? colors.onSelectedContainer : colors.onSurface },
                      font.fontFamily ? { fontFamily: font.fontFamily } : null,
                    ]}
                  >
                    {/* Material 3 segmented buttons mark the selected segment with a leading check. */}
                    {selected && segmentedCheckmark ? `✓ ${font.label}` : font.label}
                  </Text>
                </Touchable>
              );
            })}
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={[type.body, styles.switchLabel, { color: colors.onSurface }]}>Controls before start</Text>
          <Switch
            value={controlsBeforeStart}
            onValueChange={setControlsBeforeStart}
            trackColor={{ true: colors.primary }}
            accessibilityLabel="Controls before start"
          />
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
  fontGroup: {
    gap: 10,
  },
  segments: {
    flexDirection: 'row',
    borderWidth: 1,
    overflow: 'hidden',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  switchLabel: {
    flex: 1,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
  },
});
