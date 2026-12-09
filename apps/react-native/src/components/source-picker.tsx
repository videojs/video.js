import { useTheme } from '@react-navigation/native';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { usePlayerOptions, useSetPlayerOptions } from '../player-options/context';
import { isPlayableUrl, PLATFORM_SOURCES } from '../player-options/sources';
import { PLACEHOLDER_COLOR } from './colors';
import { OptionRow } from './option-row';
import { Section } from './section';

/**
 * A custom URL entry above the preset sources. The presets are folded away, showing only the selected one, so the long
 * list doesn't push the skin and theme options out of reach.
 */
export function SourcePicker(): ReactNode {
  const { colors } = useTheme();
  const { source, customUrl } = usePlayerOptions();
  const { selectPreset, selectCustom } = useSetPlayerOptions();
  const [expanded, setExpanded] = useState(false);

  const isSelected = (id: string) => source.kind === 'preset' && source.id === id;
  const presets = expanded ? PLATFORM_SOURCES : PLATFORM_SOURCES.filter(({ id }) => isSelected(id));
  const foldLabel = expanded ? 'Hide preset sources' : `Show all ${PLATFORM_SOURCES.length} preset sources`;

  return (
    <Section title="Source">
      <CustomUrlEntry />
      {customUrl ? (
        <OptionRow title="Custom URL" subtitle={customUrl} selected={source.kind === 'custom'} onPress={selectCustom} />
      ) : null}
      {presets.map((preset) => (
        <OptionRow
          key={preset.id}
          title={preset.label}
          badge={preset.live ? 'Live' : undefined}
          selected={isSelected(preset.id)}
          onPress={() => {
            selectPreset(preset.id);
            setExpanded(false);
          }}
        />
      ))}
      <Pressable
        onPress={() => setExpanded((value) => !value)}
        accessibilityRole="button"
        accessibilityLabel={foldLabel}
        accessibilityState={{ expanded }}
        style={({ pressed }) => [
          styles.foldToggle,
          { borderTopColor: colors.border },
          pressed && { backgroundColor: colors.border },
        ]}
      >
        <Text style={[styles.foldToggleText, { color: colors.primary }]}>{foldLabel}</Text>
        <Text style={[styles.foldToggleText, { color: colors.primary }]}>{expanded ? '▴' : '▾'}</Text>
      </Pressable>
    </Section>
  );
}

function CustomUrlEntry(): ReactNode {
  const { colors } = useTheme();
  const { selectCustomUrl } = useSetPlayerOptions();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);

  const submit = () => {
    if (!isPlayableUrl(draft)) {
      setError(true);
      return;
    }

    selectCustomUrl(draft);
    setDraft('');
    setError(false);
  };

  return (
    <View style={styles.entry}>
      <View style={styles.inputRow}>
        <TextInput
          value={draft}
          onChangeText={(text) => {
            setDraft(text);
            setError(false);
          }}
          onSubmitEditing={submit}
          placeholder="https://example.com/video.m3u8"
          placeholderTextColor={PLACEHOLDER_COLOR}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          clearButtonMode="while-editing"
          accessibilityLabel="Custom source URL"
          style={[styles.input, { color: colors.text, borderColor: error ? colors.notification : colors.border }]}
        />
        <Pressable
          onPress={submit}
          disabled={!draft.trim()}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.useButton,
            { backgroundColor: colors.primary, opacity: !draft.trim() ? 0.4 : pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={styles.useButtonText}>Use</Text>
        </Pressable>
      </View>
      {error ? (
        <Text style={[styles.error, { color: colors.notification }]}>Enter an http:// or https:// URL.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  foldToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  foldToggleText: {
    fontSize: 15,
  },
  entry: {
    padding: 12,
    gap: 6,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
  },
  useButton: {
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  useButtonText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '600',
  },
  error: {
    fontSize: 13,
  },
});
