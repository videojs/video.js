import type { ReactNode } from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { useAppTheme } from '../app-theme';

export interface TouchableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Feedback while pressed on iOS. Android shows a ripple instead. */
  pressedStyle?: 'highlight' | 'fade';
  /** Lets the Android ripple spread past the bounds, as for icon and text buttons in a toolbar. */
  borderlessRipple?: boolean;
}

/** A `Pressable` with each platform's touch feedback: a ripple on Android, a highlight or fade on iOS. */
export function Touchable({
  style,
  pressedStyle = 'highlight',
  borderlessRipple = false,
  ...props
}: TouchableProps): ReactNode {
  const { colors } = useAppTheme();

  if (Platform.OS === 'android') {
    return (
      <Pressable android_ripple={{ color: colors.pressed, borderless: borderlessRipple }} style={style} {...props} />
    );
  }

  const pressedOverlay = pressedStyle === 'fade' ? { opacity: 0.6 } : { backgroundColor: colors.pressed };

  return <Pressable style={({ pressed }) => [style, pressed && pressedOverlay]} {...props} />;
}
