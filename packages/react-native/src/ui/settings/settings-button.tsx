import { translateText } from '@videojs/core/i18n';
import { settingsText } from '@videojs/core/i18n/text/menu';
import { GearIcon } from '@videojs/icons/react-native';
import { isFunction } from '@videojs/utils/predicate';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { usePlayer } from '../../player/context';
import { selectControls } from '../../store/selectors';
import { useTheme } from '../theme/theme';
import { buttonStyles } from '../utils/button';
import { BottomSheet } from './bottom-sheet';
import { SettingsSheetContent } from './settings-sheet-content';

export interface SettingsButtonProps {
  /** The button's style, or a function of its press state. Applied over the pressed highlight. */
  style?: PressableProps['style'] | undefined;
  /** Extends the touch area past the button's bounds, for buttons smaller than the 44-point minimum. */
  hitSlop?: PressableProps['hitSlop'] | undefined;
  /** Style of the sheet the button opens. */
  sheetStyle?: StyleProp<ViewStyle> | undefined;
}

/**
 * Opens the settings sheet: the touch counterpart of the web's settings menu trigger. The controls stay up while the
 * sheet is open, so closing it returns to the bar the user left.
 *
 * @internal
 */
export function SettingsButton({ style, hitSlop, sheetStyle }: SettingsButtonProps): ReactNode {
  const theme = useTheme();
  const controls = usePlayer(selectControls);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    return controls?.requestControlsLock();
  }, [open, controls]);

  return (
    <>
      <Pressable
        role="button"
        aria-label={translateText(settingsText)}
        aria-expanded={open}
        onPress={() => setOpen(true)}
        hitSlop={hitSlop}
        style={(state) => [
          buttonStyles.button,
          state.pressed && { backgroundColor: theme.accent },
          isFunction(style) ? style(state) : style,
        ]}
      >
        {({ pressed }) => (
          <GearIcon
            color={pressed ? theme.accentForeground : theme.foreground}
            width={theme.iconSize}
            height={theme.iconSize}
          />
        )}
      </Pressable>
      <BottomSheet open={open} onClose={() => setOpen(false)} style={sheetStyle}>
        <SettingsSheetContent />
      </BottomSheet>
    </>
  );
}
