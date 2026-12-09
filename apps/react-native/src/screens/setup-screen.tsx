import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '../app-theme';
import { AppButton } from '../components/app-button';
import { PlayerOptionsForm } from '../components/player-options-form';
import type { RootStackScreenProps } from '../navigation';
import { usePlayerOptions } from '../player-options/context';

/** The first screen: pick a source, skin, and theme, then play. */
export function SetupScreen({ navigation }: RootStackScreenProps<'Setup'>): ReactNode {
  const { colors, type } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { sourceLabel, skin } = usePlayerOptions();

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <PlayerOptionsForm />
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
        <AppButton label="Play" onPress={() => navigation.navigate('Player')} style={styles.play} />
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
