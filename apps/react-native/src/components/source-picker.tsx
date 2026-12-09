import { type ReactNode, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../app-theme';
import { usePlayerOptions, useSetPlayerOptions } from '../player-options/context';
import { isPlayableUrl, PLATFORM_SOURCES } from '../player-options/sources';
import { AppButton } from './app-button';
import { AppTextField } from './app-text-field';
import { OptionRow } from './option-row';
import { Section } from './section';
import { Touchable } from './touchable';

export interface SourcePickerProps {
  /** Shows a button that loads the typed custom URL. Omit it where another control, like Play, loads it instead. */
  loadButton?: boolean;
}

/**
 * The custom URL choice, always first, followed by the preset sources. Selecting the custom choice shows the URL field
 * above it. The presets are folded away, showing only the selected one, so the long list doesn't push the skin and
 * theme options out of reach.
 */
export function SourcePicker({ loadButton = true }: SourcePickerProps): ReactNode {
  const { colors, type } = useAppTheme();
  const { source, customUrl } = usePlayerOptions();
  const { selectPreset, selectCustom } = useSetPlayerOptions();
  const [expanded, setExpanded] = useState(false);

  const isCustom = source.kind === 'custom';
  const isSelected = (id: string) => source.kind === 'preset' && source.id === id;
  const presets = expanded ? PLATFORM_SOURCES : PLATFORM_SOURCES.filter(({ id }) => isSelected(id));
  const foldLabel = expanded ? 'Hide preset sources' : `Show all ${PLATFORM_SOURCES.length} preset sources`;

  return (
    <Section title="Source">
      {isCustom ? <CustomUrlEntry loadButton={loadButton} /> : null}
      <OptionRow
        title="Custom URL"
        // The field above shows the URL while this row is selected.
        subtitle={isCustom ? undefined : (customUrl ?? 'Enter any video URL')}
        selected={isCustom}
        onPress={selectCustom}
        // First row, or grouped with the field above it.
        divider={false}
      />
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

function CustomUrlEntry({ loadButton }: { loadButton: boolean }): ReactNode {
  const { colors, type } = useAppTheme();
  const { customUrl, customUrlDraft: draft } = usePlayerOptions();
  const { selectCustomUrl, setCustomUrlDraft: setDraft } = useSetPlayerOptions();
  const [error, setError] = useState(false);

  const submit = () => {
    if (!isPlayableUrl(draft)) {
      setError(true);
      return;
    }

    selectCustomUrl(draft);
    // Pressing Load leaves the field focused, unlike the Return key.
    Keyboard.dismiss();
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
          onClear={() => {
            setDraft('');
            setError(false);
          }}
          accessibilityLabel="Custom source URL"
          // Straight to typing when the custom source is chosen before any URL is entered.
          autoFocus={!customUrl}
          error={error}
        />
        {loadButton ? (
          <AppButton label="Load" onPress={submit} disabled={!draft.trim() || draft.trim() === customUrl} />
        ) : null}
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
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    gap: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
