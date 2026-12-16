import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Scrim, type ScrimFalloff } from '../../ui/utils/scrim';

// The web Default's `--media-controls-gradient` and `--media-controls-top-gradient`: a smoothstep falloff to
// transparent, so the scrims have no hard edge where they end.
const BOTTOM_FALLOFF: ScrimFalloff = [0.6, 0.507, 0.3, 0.093, 0];
const TOP_FALLOFF: ScrimFalloff = [0.55, 0.4648, 0.275, 0.0853, 0];

/**
 * Darkens the top and bottom of the video behind the controls so they stay legible over bright frames, like the web
 * Default skin's `Controls.Backdrop`. Render it first inside `Controls` so it fades with them and sits beneath them.
 *
 * @internal
 */
export function ControlsBackdrop(): ReactNode {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Scrim edge="top" falloff={TOP_FALLOFF} style={styles.top} />
      <Scrim edge="bottom" falloff={BOTTOM_FALLOFF} style={styles.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  // `--media-controls-gradient-height: max(40%, 160px)`.
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '40%',
    minHeight: 160,
  },
  // `--media-controls-bottom-gradient-height: max(50%, 240px)`.
  bottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '50%',
    minHeight: 240,
  },
});
