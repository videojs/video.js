import type { ReactNode } from 'react';
import { useId } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../theme/theme';

/**
 * Backdrop alpha at 0%, 25%, 50%, 75%, and 100% of a scrim's height, from its outer edge inward.
 *
 * @internal
 */
export type ScrimFalloff = readonly [number, number, number, number, number];

/** @internal */
export interface ScrimProps {
  /** The edge the scrim is darkest at. */
  edge: 'top' | 'bottom';
  falloff: ScrimFalloff;
  /** Position and size; the gradient fills it. */
  style?: StyleProp<ViewStyle> | undefined;
}

/**
 * A backdrop-colored gradient that fades from one edge, so controls over the video stay legible without a hard edge
 * where the darkening ends. Ignores touches.
 *
 * @internal
 */
export function Scrim({ edge, falloff, style }: ScrimProps): ReactNode {
  const theme = useTheme();
  // The base color at full strength; each stop's opacity applies the falloff. Under reduced transparency this is
  // already the opaque background, which the stop opacities still fade.
  const color = theme.backdrop(1);
  const toTop = edge === 'bottom';
  // Unique per instance, so several scrims and players never resolve each other's gradient.
  const id = `scrim-${edge}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <View pointerEvents="none" style={style}>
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
