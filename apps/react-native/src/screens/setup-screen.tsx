import { useTheme } from '@react-navigation/native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PlayerOptionsForm } from '../components/player-options-form';
import type { RootStackScreenProps } from '../navigation';
import { usePlayerOptions } from '../player-options/context';

/** The first screen: pick a source, skin, and theme, then play. */
export function SetupScreen({ navigation }: RootStackScreenProps<'Setup'>): ReactNode {
  const { colors } = useTheme();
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
          { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <Text style={[styles.summary, { color: colors.text }]} numberOfLines={1}>
          {sourceLabel} · {skin.label}
        </Text>
        <Pressable
          onPress={() => navigation.navigate('Player')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.play, { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={styles.playText}>Play</Text>
        </Pressable>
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
    fontSize: 13,
    opacity: 0.6,
    textAlign: 'center',
  },
  play: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
  },
  playText: {
    color: 'white',
    fontSize: 17,
    fontWeight: '600',
  },
});
