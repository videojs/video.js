import type { ReactNode } from 'react';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../../ui/theme/theme';

// The web Scaffold's backdrop, bottom to top: 50% at the bottom edge, clear from 40% to 60% of the height, and 40% at
// the top edge.
const STOPS = [
  { offset: 0, opacity: 0.5 },
  { offset: 0.4, opacity: 0 },
  { offset: 0.6, opacity: 0 },
  { offset: 1, opacity: 0.4 },
] as const;

/**
 * Darkens the top and bottom of the video so the transparent bars stay legible, like the web Scaffold's
 * `Controls.Backdrop`. Render it first inside `Controls` so it fades with them and sits beneath them.
 *
 * @internal
 */
export function ControlsBackdrop(): ReactNode {
  const theme = useTheme();
  // Under reduced transparency this is already the opaque background, which the stop opacities still fade.
  const color = theme.backdrop(1);
  // Unique per instance, so several players never resolve each other's gradient.
  const id = `scaffold-backdrop-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
            {STOPS.map(({ offset, opacity }) => (
              <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
