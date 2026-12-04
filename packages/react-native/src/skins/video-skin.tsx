import { translateText } from '@videojs/core/i18n';
import { settingsText } from '@videojs/core/i18n/text/menu';
import { FullscreenEnterIcon, GearIcon } from '@videojs/icons/react-native';
import type { ComponentType, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Pressable, type PressableStateCallbackType, StyleSheet, View } from 'react-native';

import { Container, type ContainerProps, useContainerQuery } from '../player/container';
import { usePlayer } from '../player/context';
import { selectControls } from '../store/selectors';
import { BufferingIndicator } from '../ui/buffering-indicator';
import { Controls } from '../ui/controls';
import { InlineError } from '../ui/inline-error';
import { PlayButton } from '../ui/play-button';
import { Poster } from '../ui/poster';
import { SeekButton } from '../ui/seek-button';
import { BottomSheet } from '../ui/settings/bottom-sheet';
import { SettingsSheetContent } from '../ui/settings/settings-sheet-content';
import { ThemeScope, useTheme } from '../ui/theme/theme';
import { Time } from '../ui/time';
import { TimeSlider } from '../ui/time-slider';
import { Title } from '../ui/title';
import { ControlsBackdrop } from './controls-backdrop';

// The web Default's sizes, in points. Seek: an 18 icon in a 36 control. Play: a 27 icon with 16 padding, shrinking
// below the 360 breakpoint to an 18 icon with 12 padding. Bar controls: an 18 icon in a 36 control.
const SEEK_ICON_SIZE = 18;
const PLAY_ICON_SIZE = 27;
const PLAY_ICON_SIZE_SMALL = 18;
const BAR_ICON_SIZE = 18;
const BAR_CONTROL_SIZE = 36;

export interface VideoSkinProps extends ContainerProps {
  /** The media surface, rendered beneath the skin's controls. */
  children?: ReactNode | undefined;
}

/**
 * Chrome for a video player: a container holding the media surface and the controls as siblings.
 *
 * Matches the web's Default skin: full controls on a translucent surface, with a settings sheet for quality, audio
 * track, and speed.
 *
 * `children` renders first so the media sits beneath the chrome. Overlays that only display state (poster, buffering,
 * error) ignore touches. The poster and spinner sit below the controls; the error renders last, above them, so ignoring
 * touches keeps the controls beneath it usable.
 *
 * The controls hide after a moment of playback without touches; a tap on the video toggles them.
 *
 * ```tsx
 * <VideoSkin>
 *   <Video src="…" />
 * </VideoSkin>;
 * ```
 */
export function VideoSkin({ children, ...props }: VideoSkinProps): ReactNode {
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

/** Rendered inside `Container` so it reads the theme that `Container` provides. */
function SkinControls(): ReactNode {
  const theme = useTheme();
  // Below the web's lg breakpoint the bar floats as a frosted surface. React-native has no backdrop blur, so a slightly
  // darker fill, the hairline, and the inner highlight carry the look over the backdrop gradient.
  const surface = { backgroundColor: theme.surface, boxShadow: theme.surfaceShadow };
  // Like the web Default skin on touch, the center play and seek buttons share one solid primary fill.
  const fill = ({ pressed }: PressableStateCallbackType) => ({
    backgroundColor: pressed ? theme.primaryPressed : theme.primary,
  });
  const atLeast = useContainerQuery();
  // Wait for the first layout rather than flash the narrowest layout.
  if (!atLeast) return null;

  // The web Default's breakpoint rules for the parts react-native has; the slider and play/pause go last. The rules
  // for parts it lacks (the top-right button group, captions, the merged desktop bar at lg) have nothing to act on.
  const narrow = !atLeast('4xs'); // < 200: no slider; the bar shrinks to its content.
  const showTitle = atLeast('3xs'); // < 240: no title.
  const showSettings = atLeast('3xs'); // < 240: no settings; the time group ends the bar.
  const showTopControls = !narrow; // < 200: no top-right group.
  const merged = atLeast('lg'); // ≥ 512: the top-right group joins the end of the bar.
  const showSeek = atLeast('2xs'); // < 280: no center seek buttons.
  const showCurrentTime = narrow || atLeast('2xs'); // 200–280: the slider takes the current time's room.
  const showRemaining = atLeast('sm'); // < 384: the slider is not starved.
  const smallPlay = !atLeast('360');
  const inset = atLeast('2xl') ? 12 : 8;

  const seek = (state: PressableStateCallbackType) => [styles.centerButton, styles.seekButton, fill(state)];
  const play = (state: PressableStateCallbackType) => [
    styles.centerButton,
    smallPlay ? styles.playButtonSmall : styles.playButton,
    fill(state),
  ];

  return (
    <Controls>
      <ControlsBackdrop />
      {showTitle && (
        <Title
          style={[
            styles.title,
            atLeast('md') ? styles.titleMd : null,
            atLeast('2xs') ? null : styles.titleSmall,
            showTopControls && !merged ? styles.titleBesideTopControls : null,
          ]}
        />
      )}
      <View style={styles.buttonContainer}>
        <View style={styles.buttons}>
          <ThemeScope color={theme.primaryForeground} iconSize={SEEK_ICON_SIZE}>
            {showSeek && <SeekButton seconds={-10} style={seek} />}
            <ThemeScope iconSize={smallPlay ? PLAY_ICON_SIZE_SMALL : PLAY_ICON_SIZE}>
              <PlayButton style={play} />
            </ThemeScope>
            {showSeek && <SeekButton seconds={10} style={seek} />}
          </ThemeScope>
        </View>
      </View>
      {!narrow && (
        <View
          pointerEvents="box-none"
          style={[styles.bottom, surface, { bottom: inset, left: inset }, narrow ? null : { right: inset }]}
        >
          <ThemeScope iconSize={BAR_ICON_SIZE}>
            <PlayButton style={styles.barButton} />
            <View
              pointerEvents="box-none"
              style={[
                styles.timeSliderGroup,
                narrow && styles.timeSliderGroupNarrow,
                atLeast('lg') && styles.timeSliderGroupLg,
                !showSettings && styles.timeSliderGroupEnd,
              ]}
            >
              {showCurrentTime && <Time.Value type="current" />}
              {!narrow && <TimeSlider style={styles.slider} />}
              {/* Tapping flips between the remaining time and the duration, as on web. */}
              {showRemaining && <Time.Value type="remaining" toggle />}
            </View>
            {showSettings && <SettingsButton />}
            {merged && <PlaceholderButton Icon={FullscreenEnterIcon} />}
          </ThemeScope>
        </View>
      )}

      {/* Below lg the web Default floats these in a second frosted pill at the top right. */}
      {showTopControls && !merged && (
        <View pointerEvents="box-none" style={[styles.topControls, surface]}>
          <ThemeScope iconSize={BAR_ICON_SIZE}>
            <PlaceholderButton Icon={FullscreenEnterIcon} />
          </ThemeScope>
        </View>
      )}
    </Controls>
  );
}

/**
 * Opens the settings sheet: the touch counterpart of the web's settings menu trigger. The controls stay up while the
 * sheet is open, so closing it returns to the bar the user left.
 */
function SettingsButton(): ReactNode {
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
        style={({ pressed }) => [styles.barButton, pressed && { backgroundColor: theme.accent }]}
      >
        {({ pressed }) => (
          <GearIcon
            color={pressed ? theme.accentForeground : theme.foreground}
            width={theme.iconSize}
            height={theme.iconSize}
          />
        )}
      </Pressable>
      <BottomSheet open={open} onClose={() => setOpen(false)}>
        <SettingsSheetContent />
      </BottomSheet>
    </>
  );
}

interface PlaceholderButtonProps {
  Icon: ComponentType<{ color: string; width: number; height: number }>;
}

/**
 * Stand-in for a control react-native does not have yet, such as fullscreen, so the bar's layout is right. It does
 * nothing, so it is hidden from assistive technology rather than announced as a button.
 */
function PlaceholderButton({ Icon }: PlaceholderButtonProps): ReactNode {
  const theme = useTheme();

  return (
    <Pressable
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={({ pressed }) => [styles.barButton, pressed && { backgroundColor: theme.accent }]}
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

export namespace VideoSkin {
  export type Props = VideoSkinProps;
}

const styles = StyleSheet.create({
  // The web Default title: `px-6 pt-2.5`, 16px medium with slight negative tracking, on a control-height line.
  title: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingTop: 10,
    lineHeight: 34,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  // `media-md:pt-4` with the line of the control size less `--spacing(2)`.
  titleMd: {
    paddingTop: 16,
    lineHeight: 28,
  },
  // `media-max-lg:pr-36` clears the web's four-button top-right group; react-native's holds one button, so the title
  // clears that pill and its inset instead.
  titleBesideTopControls: {
    paddingRight: 8 + BAR_CONTROL_SIZE + 4 + 8,
  },
  // `media-max-2xs:text-media`.
  titleSmall: {
    fontSize: 13,
  },
  // The web Default's compact primary bar: `inset-x-2 bottom-2 p-0.5` (`inset-x-3 bottom-3` from 2xl), a pill, over the
  // controls gradient. The skin sets the inset per breakpoint.
  bottom: {
    position: 'absolute',
    padding: 2,
    borderRadius: 9999,
    flexDirection: 'row',
    alignItems: 'center',
  },
  // The web Default's compact secondary group: `top-2 right-2 p-0.5 gap-px`, a pill like the bar.
  topControls: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: 2,
    gap: 1,
    borderRadius: 9999,
    flexDirection: 'row',
    alignItems: 'center',
  },
  barButton: {
    width: BAR_CONTROL_SIZE,
    height: BAR_CONTROL_SIZE,
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9999,
  },
  // The web's `video-time-slider-group`: `flex-1 gap-2.5 px-2`.
  timeSliderGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
  },
  // `media-max-4xs:flex-none`: without the slider, the group sizes to the time.
  timeSliderGroupNarrow: {
    flex: 0,
  },
  // `media-lg:px-3`.
  timeSliderGroupLg: {
    paddingHorizontal: 12,
  },
  // `media-max-3xs:pr-3.5`: with settings hidden the group ends the bar and needs room before its rounded edge.
  timeSliderGroupEnd: {
    paddingRight: 14,
  },
  // `min-w-0`: the slider shrinks with the player rather than pushing the times out.
  slider: {
    flex: 1,
    minWidth: 0,
  },
  buttonContainer: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'center',
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  // The center buttons float over the video on a solid fill, so they stay legible over any frame.
  centerButton: {
    borderRadius: 9999,
  },
  seekButton: {
    padding: (36 - SEEK_ICON_SIZE) / 2,
  },
  playButton: {
    padding: 16,
  },
  // `media-max-360:p-3`.
  playButtonSmall: {
    padding: 12,
  },
});
