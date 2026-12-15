import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '../app-theme';
import { AppButton } from '../components/app-button';
import { PlayerOptionsForm } from '../components/player-options-form';
import type { RootStackScreenProps } from '../navigation';
import { usePlayerOptions, useSetPlayerOptions } from '../player-options/context';
import { isPlayableUrl } from '../player-options/sources';

/** The first screen: pick a source, skin, and theme, then play. */
export function SetupScreen({ navigation }: RootStackScreenProps<'Setup'>): ReactNode {
  const { colors, type } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { source, sourceLabel, sourceUrl, customUrlDraft, skin } = usePlayerOptions();
  const { selectCustomUrl } = useSetPlayerOptions();

  // Play loads the typed custom URL, standing in for the sheet's Load button.
  const isCustom = source.kind === 'custom';
  const canPlay = isCustom ? isPlayableUrl(customUrlDraft) : !!sourceUrl;
  const play = () => {
    if (isCustom) selectCustomUrl(customUrlDraft);

    navigation.navigate('Player');
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <PlayerOptionsForm loadButton={false} />
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.surfaceRaised,
            borderTopColor: colors.divider,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <Text style={[type.rowSubtitle, styles.summary, { color: colors.onSurfaceVariant }]} numberOfLines={1}>
          {sourceLabel} · {skin.label}
        </Text>
        <AppButton label="Play" onPress={play} disabled={!canPlay} style={styles.play} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  footer: {
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  summary: {
    textAlign: 'center',
  },
  play: {
    minHeight: 48,
  },
});
