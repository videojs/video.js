import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { type HostInstance, ScrollView, type ScrollViewImperativeMethods, StyleSheet } from 'react-native';

import { PlayerOptionsForm } from '../components/player-options-form';
import type { PlayerFlowScreenProps } from '../navigation';

/** The sheet opened from the player. Changes apply to the player beneath it as they are made. */
export function OptionsScreen({ navigation }: PlayerFlowScreenProps<'Options'>): ReactNode {
  const scrollRef = useRef<HostInstance & ScrollViewImperativeMethods>(null);

  // TrueSheet wires nested scrolling and keyboard insets to the scrollable it is given.
  useLayoutEffect(() => {
    navigation.setOptions({ scrollableRef: scrollRef });
  }, [navigation]);

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
