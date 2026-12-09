import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { PlayerOptionsForm } from '../components/player-options-form';

/** The sheet opened from the player. Changes apply to the player beneath it as they are made. */
export function OptionsScreen(): ReactNode {
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
      <PlayerOptionsForm />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 48,
  },
});
