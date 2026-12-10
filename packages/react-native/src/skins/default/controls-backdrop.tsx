import type { ReactNode } from 'react';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../../ui/theme/theme';

/** Backdrop alpha at 0%, 25%, 50%, 75%, and 100% of a scrim's height, from its outer edge inward. */
type Falloff = readonly [number, number, number, number, number];

// The web Default's `--media-controls-gradient` and `--media-controls-top-gradient`: a smoothstep falloff to
// transparent, so the scrims have no hard edge where they end.
const BOTTOM_FALLOFF: Falloff = [0.6, 0.507, 0.3, 0.093, 0];
const TOP_FALLOFF: Falloff = [0.55, 0.4648, 0.275, 0.0853, 0];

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

interface ScrimProps {
  edge: 'top' | 'bottom';
  falloff: Falloff;
  style: object;
}

function Scrim({ edge, falloff, style }: ScrimProps): ReactNode {
  const theme = useTheme();
  // The base color at full strength; each stop's opacity applies the falloff. Under reduced transparency this is
  // already the opaque background, which the stop opacities still fade.
  const color = theme.backdrop(1);
  const toTop = edge === 'bottom';
  // Unique per instance, so the top and bottom scrims and several players never resolve each other's gradient.
  const id = `scrim-${edge}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <View style={style}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1={toTop ? '1' : '0'} x2="0" y2={toTop ? '0' : '1'}>
            {falloff.map((opacity, index) => (
              <Stop key={index} offset={index / (falloff.length - 1)} stopColor={color} stopOpacity={opacity} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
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
