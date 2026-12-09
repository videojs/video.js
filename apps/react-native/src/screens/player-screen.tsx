import { useTheme } from '@react-navigation/native';
import { Video, VideoPlayer } from '@videojs/react-native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { usePlayerOptions } from '../player-options/context';

export function PlayerScreen(): ReactNode {
  const { colors } = useTheme();
  const { sourceUrl, sourceLabel, isLive, skin, theme } = usePlayerOptions();
  const Skin = skin.Component;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <VideoPlayer title={sourceLabel}>
        <Skin style={styles.video} theme={theme}>
          <Video src={sourceUrl} style={styles.surface} />
        </Skin>
      </VideoPlayer>

      <View style={styles.details}>
        <Text style={[styles.label, { color: colors.text }]}>
          {sourceLabel}
          {isLive ? ' · Live' : ''}
        </Text>
        <Text style={[styles.meta, { color: colors.text }]} numberOfLines={3} selectable>
          {sourceUrl}
        </Text>
        <Text style={[styles.meta, { color: colors.text }]}>Skin: {skin.label}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
  },
  video: {
    width: '100%',
    flexDirection: 'row',
    aspectRatio: 16 / 9,
    backgroundColor: 'black',
  },
  surface: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  details: {
    gap: 6,
    padding: 16,
  },
  label: {
    fontSize: 17,
    fontWeight: '600',
  },
  meta: {
    fontSize: 13,
    opacity: 0.6,
  },
});
