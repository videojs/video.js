import { FullscreenEnterIcon } from '@videojs/icons/react-native';
import type { ReactNode } from 'react';
import { Platform, type PressableStateCallbackType, StyleSheet, View } from 'react-native';

import BgBlurViewNativeComponent from '../../BgBlurViewNativeComponent';
import { Container, type ContainerProps, useContainerSize } from '../../player/container';
import { usePlayer } from '../../player/context';
import { selectPlayback } from '../../store/selectors';
import { BufferingIndicator, useBufferingVisible } from '../../ui/buffering-indicator';
import { Controls } from '../../ui/controls';
import { InlineError } from '../../ui/inline-error';
import { PlayButton } from '../../ui/play-button';
import { Poster } from '../../ui/poster';
import { SeekButton } from '../../ui/seek-button';
import { SettingsButton } from '../../ui/settings/settings-button';
import { ThemeScope, useTheme } from '../../ui/theme/theme';
import { Time } from '../../ui/time';
import { TimeSlider } from '../../ui/time-slider';
import { Title } from '../../ui/title';
import { PlaceholderButton } from '../../ui/utils/placeholder-button';
import { ControlsBackdrop } from './controls-backdrop';
import { defaultLayout } from './layout';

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
 * This skin matches the web's 'Default' skin, with full controls and transparent frosted-glass look.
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
  // Below the web's lg breakpoint the bar and the top controls float as frosted pills. The outer shadow stays on the
  // pill; `SurfaceLayers` stacks the blur and the inner highlight above it, under the controls.
  const surfaceShadow = { boxShadow: theme.surfaceShadow };
  // Like the web Default skin on touch, the center play and seek buttons share one solid primary fill.
  const fill = ({ pressed }: PressableStateCallbackType) => ({
    backgroundColor: pressed ? theme.primaryPressed : theme.primary,
  });
  const playback = usePlayer(selectPlayback);
  const buffering = useBufferingVisible();
  const container = useContainerSize();
  // Wait for the first layout rather than flash the narrowest layout.
  if (!container) return null;

  const layout = defaultLayout(container.size);
  const { narrow, merged, smallPlay, inset } = layout;
  const started = playback?.started ?? false;
  // Before playback starts, the title and the center play button stand alone unless the theme keeps the controls.
  const showControls = started || theme.controlsBeforeStart;
  // A touch affordance once playback is under way.
  const showSeek = layout.showSeek && started;

  const seek = (state: PressableStateCallbackType) => [styles.centerButton, styles.seekButton, fill(state)];
  const play = (state: PressableStateCallbackType) => [
    styles.centerButton,
    smallPlay ? styles.playButtonSmall : styles.playButton,
    fill(state),
  ];

  return (
    <Controls>
      {showControls && <ControlsBackdrop />}
      {layout.showTitle && (
        <Title
          style={[
            styles.title,
            layout.roomyTitle ? styles.titleMd : null,
            layout.smallTitle ? styles.titleSmall : null,
            showControls && layout.showTopControls ? styles.titleBesideTopControls : null,
          ]}
        />
      )}
      {/* Cleared while the buffering spinner shows in its place. */}
      {!buffering && (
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
      )}
      {showControls && !narrow && (
        <View
          pointerEvents="box-none"
          style={[styles.bottom, surfaceShadow, { bottom: inset, left: inset, right: inset }]}
        >
          <SurfaceLayers />
          <ThemeScope iconSize={BAR_ICON_SIZE}>
            <PlayButton style={styles.barButton} />
            <View
              pointerEvents="box-none"
              style={[
                styles.timeSliderGroup,
                merged && styles.timeSliderGroupLg,
                !layout.showSettings && styles.timeSliderGroupEnd,
              ]}
            >
              {layout.showCurrentTime && <Time.Value type="current" />}
              <TimeSlider style={styles.slider} />
              {/* Tapping flips between the remaining time and the duration, as on web. */}
              {layout.showRemaining && <Time.Value type="remaining" toggle />}
            </View>
            {layout.showSettings && <SettingsButton style={styles.barButton} />}
            {merged && <PlaceholderButton Icon={FullscreenEnterIcon} style={styles.barButton} />}
          </ThemeScope>
        </View>
      )}

      {/* Below lg the web Default floats these in a second frosted pill at the top right. */}
      {showControls && layout.showTopControls && (
        <View pointerEvents="box-none" style={[styles.topControls, surfaceShadow]}>
          <SurfaceLayers />
          <ThemeScope iconSize={BAR_ICON_SIZE}>
            <PlaceholderButton Icon={FullscreenEnterIcon} style={styles.barButton} />
          </ThemeScope>
        </View>
      )}
    </Controls>
  );
}

/** The blur and inner highlight of a frosted pill, filling it beneath its controls. */
function SurfaceLayers(): ReactNode {
  const theme = useTheme();
  // BgBlurView only blurs on iOS so far and draws nothing elsewhere, so other platforms fill the pill instead.
  const fill = Platform.OS === 'ios' ? undefined : { backgroundColor: theme.surface };

  return (
    <>
      <BgBlurViewNativeComponent pointerEvents="none" glass={true} style={styles.surfaceLayer} />
      <View pointerEvents="none" style={[styles.surfaceLayer, fill, { boxShadow: theme.surfaceHighlight }]} />
    </>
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
  // Fills a pill exactly: the blur clips to its rounded ends and the highlight follows them.
  surfaceLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 9999,
    overflow: 'hidden',
  },
});
