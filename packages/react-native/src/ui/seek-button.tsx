import { SeekButtonCore, type SeekButtonProps as CoreSeekButtonProps, type SeekButtonState } from '@videojs/core';
import { SeekIcon } from '@videojs/icons/react-native';
import { StyleSheet, Text, View } from 'react-native';

import { selectTime } from '../store/selectors';
import { createMediaButton, type MediaButtonProps } from './create-media-button';

export interface SeekButtonProps extends MediaButtonProps<SeekButtonState>, CoreSeekButtonProps {}

/**
 * Seeks forward or backward by a fixed number of seconds.
 *
 * The sign of `seconds` picks the direction, as on web; a backward button mirrors the icon. The seconds value sits over
 * the icon the way the web skin draws it.
 *
 * @example
 *   ```tsx
 *   <SeekButton seconds={-10} />
 *   ```;
 */
export const SeekButton = createMediaButton<SeekButtonCore, SeekButtonProps>({
  displayName: 'SeekButton',
  core: SeekButtonCore,
  selector: selectTime,
  action: (core, time) => core.seek(time),
  renderContent: (state, { seconds }, { text, iconSize }) => {
    const backward = state.direction === 'backward';

    return (
      <View>
        <SeekIcon
          color={text.color}
          width={iconSize}
          height={iconSize}
          style={backward ? styles.backwardIcon : undefined}
        />
        <Text style={[styles.label, text, labelPosition(iconSize, backward)]}>{Math.abs(seconds)}</Text>
      </View>
    );
  },
});

/**
 * Pins the seconds to the icon's lower corner on the side the arrow opens toward, as the web skin does: `bottom: -3px`
 * and 1px outward at its 18px icon, a ~9px label at line height 1.5, and `tracking-tighter`. Offsets scale with the
 * icon; the label scales more gently so it stays readable at small sizes without crowding large icons.
 */
function labelPosition(iconSize: number, backward: boolean) {
  const scale = iconSize / 18;
  const fontSize = Math.max(9, Math.round((iconSize * 11) / 36));
  const side = -1 * scale;

  return {
    fontSize,
    lineHeight: Math.round(fontSize * 1.5),
    letterSpacing: -0.05 * fontSize,
    bottom: -3 * scale,
    ...(backward ? { left: side } : { right: side }),
  };
}

export namespace SeekButton {
  export type Props = SeekButtonProps;
  export type State = SeekButtonState;
}

const styles = StyleSheet.create({
  backwardIcon: {
    transform: [{ scaleX: -1 }],
  },
  label: {
    position: 'absolute',
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
