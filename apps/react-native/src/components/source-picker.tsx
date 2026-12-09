import { type ReactNode, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../app-theme';
import { usePlayerOptions, useSetPlayerOptions } from '../player-options/context';
import { isPlayableUrl, PLATFORM_SOURCES } from '../player-options/sources';
import { AppButton } from './app-button';
import { AppTextField } from './app-text-field';
import { OptionRow } from './option-row';
import { Section } from './section';
import { Touchable } from './touchable';

/**
 * A custom URL entry above the preset sources. The presets are folded away, showing only the selected one, so the long
 * list doesn't push the skin and theme options out of reach.
 */
export function SourcePicker(): ReactNode {
  const { colors, type } = useAppTheme();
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
      <Touchable
        onPress={() => setExpanded((value) => !value)}
        accessibilityRole="button"
        accessibilityLabel={foldLabel}
        accessibilityState={{ expanded }}
        style={[styles.foldToggle, { borderTopColor: colors.divider }]}
      >
        <Text style={[type.body, { color: colors.primary }]}>{foldLabel}</Text>
        <Text style={[styles.foldArrow, { color: colors.primary }]}>{expanded ? '▴' : '▾'}</Text>
      </Touchable>
    </Section>
  );
}

function CustomUrlEntry(): ReactNode {
  const { colors, type } = useAppTheme();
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
        <AppTextField
          value={draft}
          onChangeText={(text) => {
            setDraft(text);
            setError(false);
          }}
          onSubmitEditing={submit}
          placeholder="Video URL (https://…)"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          clearButtonMode="while-editing"
          accessibilityLabel="Custom source URL"
          error={error}
        />
        <AppButton label="Use" onPress={submit} disabled={!draft.trim()} />
      </View>
      {error ? (
        <Text style={[type.rowSubtitle, { color: colors.error }]}>Enter an http:// or https:// URL.</Text>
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
  foldArrow: {
    fontSize: 18,
  },
  entry: {
    padding: 16,
    gap: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
