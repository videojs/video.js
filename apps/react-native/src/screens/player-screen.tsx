import { Video, VideoPlayer } from '@videojs/react-native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../app-theme';
import { usePlayerOptions } from '../player-options/context';

export function PlayerScreen(): ReactNode {
  const { colors, type } = useAppTheme();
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
        <Text style={[type.rowTitle, styles.label, { color: colors.onSurface }]}>
          {sourceLabel}
          {isLive ? ' · Live' : ''}
        </Text>
        <Text style={[type.rowSubtitle, { color: colors.onSurfaceVariant }]} numberOfLines={3} selectable>
          {sourceUrl}
        </Text>
        <Text style={[type.rowSubtitle, { color: colors.onSurfaceVariant }]}>Skin: {skin.label}</Text>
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
    objectFit: 'contain',
  },
  details: {
    gap: 6,
    padding: 16,
  },
  label: {
    fontWeight: '600',
  },
});
