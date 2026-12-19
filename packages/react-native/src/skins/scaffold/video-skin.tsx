import { FullscreenEnterIcon } from '@videojs/icons/react-native';
import type { ReactNode } from 'react';
import { type PressableStateCallbackType, StyleSheet, View } from 'react-native';

import { Container, type ContainerProps, useContainerSize } from '../../player/container';
import { usePlayer } from '../../player/context';
import { selectPlayback } from '../../store/selectors';
import { BufferingIndicator, useBufferingVisible } from '../../ui/buffering-indicator';
import { Controls } from '../../ui/controls';
import { InlineError } from '../../ui/inline-error';
import { PlayButton } from '../../ui/play-button';
import { Poster } from '../../ui/poster';
import { SettingsButton } from '../../ui/settings/settings-button';
import { ThemeScope, useTheme } from '../../ui/theme/theme';
import { Time } from '../../ui/time';
import { TimeSlider } from '../../ui/time-slider';
import { Title } from '../../ui/title';
import { EDGE_SWIPE_CLEARANCE } from '../../ui/utils/edge-swipe';
import { PlaceholderButton } from '../../ui/utils/placeholder-button';
import { ControlsBackdrop } from './controls-backdrop';
import { scaffoldLayout } from './layout';

// The web Scaffold's sizes, in points. Bar buttons: an 18 icon in a 32 square, with the touch area grown to 44. Center
// play: a 28 icon in a 58 square, shrinking below the 360 breakpoint to a 22 icon in a 44 square.
const BAR_ICON_SIZE = 18;
const BAR_BUTTON_SIZE = 32;
const BAR_HIT_SLOP = (44 - BAR_BUTTON_SIZE) / 2;
const PLAY_ICON_SIZE = 28;
const PLAY_ICON_SIZE_SMALL = 22;
const THUMB_SIZE = 12;
/** The bottom bar's padding, `p-3`. */
const BAR_PADDING = 12;

/** The web Scaffold's `--media-button-highlight`, whatever the accent. */
const BUTTON_HIGHLIGHT = 'rgba(255, 255, 255, 0.2)';

export interface ScaffoldVideoSkinProps extends ContainerProps {
  /** The media surface, rendered beneath the skin's controls. */
  children?: ReactNode | undefined;
}

/**
 * Chrome for a video player: a container holding the media surface and the controls as siblings.
 *
 * The starting point for a custom skin, like the web's Scaffold skin: the controls with only the styling they need to
 * stay legible, so a copy can restyle them freely.
 *
 * `children` renders first so the media sits beneath the chrome. Overlays that only display state (poster, buffering,
 * error) ignore touches so the controls beneath them stay usable. The error renders last so it sits above the
 * controls.
 *
 * The controls hide after a moment of playback without touches; a tap on the video toggles them.
 *
 * ```tsx
 * <ScaffoldVideoSkin>
 *   <Video src="…" />
 * </ScaffoldVideoSkin>;
 * ```
 */
export function ScaffoldVideoSkin({ children, ...props }: ScaffoldVideoSkinProps): ReactNode {
  return (
    <Container {...props}>
      {children}
      <Poster />
      <BufferingIndicator />
      <SkinControls />
      {/* Above the controls so its message is not dimmed or crossed by them; it ignores touches. */}
      <InlineError />
    </Container>
  );
}

/** Rendered inside `Container` so it reads the theme and size that `Container` provides. */
function SkinControls(): ReactNode {
  const theme = useTheme();
  const playback = usePlayer(selectPlayback);
  const buffering = useBufferingVisible();
  const container = useContainerSize();
  // Wait for the first layout rather than flash the narrowest layout.
  if (!container) return null;

  const layout = scaffoldLayout(container.size);
  // Before playback starts, only the center play button shows unless the theme keeps the controls.
  const showControls = (playback?.started ?? false) || theme.controlsBeforeStart;

  const barButton = ({ pressed }: PressableStateCallbackType) => [
    styles.barButton,
    pressed && { backgroundColor: BUTTON_HIGHLIGHT },
  ];
  const centerPlay = ({ pressed }: PressableStateCallbackType) => [
    layout.smallPlay ? styles.centerPlaySmall : styles.centerPlay,
    { backgroundColor: theme.backdrop(pressed ? 0.6 : 0.4) },
  ];

  return (
    // The highlight is white whatever the accent, so pressed icons keep the foreground color.
    <ThemeScope color={theme.foreground}>
      <Controls>
        {showControls && <ControlsBackdrop />}
        {showControls && (
          <View pointerEvents="box-none" style={styles.top}>
            {layout.showTitle && <Title style={styles.title} />}
            <ThemeScope iconSize={BAR_ICON_SIZE}>
              <PlaceholderButton Icon={FullscreenEnterIcon} style={barButton} hitSlop={BAR_HIT_SLOP} />
            </ThemeScope>
          </View>
        )}
        {/* The web Scaffold's center seek buttons are for fine pointers only, so touch players have none. */}
        {/* Cleared while the buffering spinner shows in its place. */}
        {!buffering && (
          <View pointerEvents="box-none" style={styles.center}>
            <ThemeScope iconSize={layout.smallPlay ? PLAY_ICON_SIZE_SMALL : PLAY_ICON_SIZE}>
              <PlayButton style={centerPlay} />
            </ThemeScope>
          </View>
        )}
        {showControls && !layout.narrow && (
          <View pointerEvents="box-none" style={styles.bottom}>
            <TimeSlider
              style={styles.slider}
              trackStyle={styles.track}
              bufferStyle={styles.buffer}
              thumbStyle={[styles.thumb, { borderColor: theme.foreground }]}
            />
            <View pointerEvents="box-none" style={styles.row}>
              <ThemeScope iconSize={BAR_ICON_SIZE}>
                <View pointerEvents="box-none" style={[styles.group, styles.start]}>
                  <PlayButton style={barButton} hitSlop={BAR_HIT_SLOP} />
                  {layout.splitTime ? (
                    <Time.Group style={styles.time}>
                      <Time.Value type="current" />
                      <Time.Separator style={styles.secondary} />
                      <Time.Value type="duration" style={styles.secondary} />
                    </Time.Group>
                  ) : (
                    <Time.Group style={styles.time}>
                      {/* Tapping flips between the current and remaining time, as on web. */}
                      <Time.Value type="current" toggle />
                    </Time.Group>
                  )}
                </View>
                <View pointerEvents="box-none" style={styles.group}>
                  {layout.showSettings && <SettingsButton style={barButton} hitSlop={BAR_HIT_SLOP} />}
                </View>
              </ThemeScope>
            </View>
          </View>
        )}
      </Controls>
    </ThemeScope>
  );
}

export namespace ScaffoldVideoSkin {
  export type Props = ScaffoldVideoSkinProps;
}

const styles = StyleSheet.create({
  // The web Scaffold's top group: `p-3 gap-2`, ending at the right edge.
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  // `flex-1 px-2 truncate`, at 16 points and the regular weight.
  title: {
    flex: 1,
    paddingHorizontal: 8,
    fontSize: 16,
    fontWeight: '400',
  },
  center: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // `size-14.5`, square like every Scaffold control.
  centerPlay: {
    width: 58,
    height: 58,
    padding: 0,
    borderRadius: 0,
  },
  // `media-max-360:size-11`.
  centerPlaySmall: {
    width: 44,
    height: 44,
    padding: 0,
    borderRadius: 0,
  },
  // The web Scaffold's bottom bar: `p-3 gap-2`, the slider over a row of controls.
  bottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: BAR_PADDING,
    gap: 8,
  },
  // The web slider is `h-4`; the 44-point touch area overhangs that by 14 above and below. Its ends stay clear of the
  // edge back swipe, further in than the bar's padding.
  slider: {
    marginVertical: -14,
    marginHorizontal: EDGE_SWIPE_CLEARANCE - BAR_PADDING,
  },
  // `h-1.5`, square, at white 10% for both the track and the buffered range.
  track: {
    height: 6,
    borderRadius: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  buffer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  // `size-3`, a square with a foreground border and no shadow.
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    marginLeft: -THUMB_SIZE / 2,
    borderRadius: 0,
    borderWidth: 1,
    boxShadow: [],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  // `min-w-0`: the start group gives way before the end group.
  start: {
    flexShrink: 1,
    minWidth: 0,
  },
  // The web Scaffold's time group: `gap-1 px-1`.
  time: {
    gap: 4,
    paddingHorizontal: 4,
  },
  // `opacity-70` on the separator and duration.
  secondary: {
    opacity: 0.7,
  },
  barButton: {
    width: BAR_BUTTON_SIZE,
    height: BAR_BUTTON_SIZE,
    padding: 0,
    borderRadius: 0,
  },
});
