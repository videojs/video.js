import { isFunction } from '@videojs/utils/predicate';
import type { ComponentType, ReactNode } from 'react';
import { Pressable, type PressableProps } from 'react-native';

import { useTheme } from '../theme/theme';
import { buttonStyles } from './button';

export interface PlaceholderButtonProps {
  Icon: ComponentType<{ color: string; width: number; height: number }>;
  /** The button's style, or a function of its press state. Applied over the pressed highlight. */
  style?: PressableProps['style'] | undefined;
  /** Extends the touch area past the button's bounds, for buttons smaller than the 44-point minimum. */
  hitSlop?: PressableProps['hitSlop'] | undefined;
}

/**
 * Stand-in for a control react-native does not have yet, such as fullscreen, so a skin's layout is right. It does
 * nothing, so it is hidden from assistive technology rather than announced as a button.
 *
 * @internal
 */
export function PlaceholderButton({ Icon, style, hitSlop }: PlaceholderButtonProps): ReactNode {
  const theme = useTheme();

  return (
    <Pressable
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      hitSlop={hitSlop}
      style={(state) => [
        buttonStyles.button,
        state.pressed && { backgroundColor: theme.accent },
        isFunction(style) ? style(state) : style,
      ]}
    >
      {({ pressed }) => (
        <Icon
          color={pressed ? theme.accentForeground : theme.foreground}
          width={theme.iconSize}
          height={theme.iconSize}
        />
      )}
    </Pressable>
  );
}
