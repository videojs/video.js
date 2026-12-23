import { FullscreenEnterIcon } from '@videojs/icons/react-native';
import type { ReactNode } from 'react';
import { type PressableStateCallbackType, StyleSheet, View } from 'react-native';

import { Container, type ContainerProps, useContainerSize } from '../../player/container';
import { usePlayer } from '../../player/context';
import { selectMetadata, selectPlayback } from '../../store/selectors';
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
import { Scrim, type ScrimFalloff } from '../../ui/utils/scrim';
import { neutralLayout } from './layout';

// The web Neutral's sizes, in points. Bar controls: an 18 icon in a 36 control. Center play: a 28 icon in a 58 circle,
// shrinking below the 360 breakpoint to a 20 icon in a 40 circle.
const BAR_ICON_SIZE = 18;
const BAR_CONTROL_SIZE = 36;
const PLAY_ICON_SIZE = 28;
const PLAY_ICON_SIZE_SMALL = 20;
const THUMB_SIZE = 12;
// The slider's visual height, `--media-slider-height`; its 44-point touch area overhangs it above and below.
const SLIDER_HEIGHT = 20;
const SLIDER_HEIGHT_ROW = 32;
const SLIDER_TOUCH_HEIGHT = 44;
// The bar's inset from the player's sides below 2xl, and its padding.
const BAR_INSET = 2;
const BAR_PADDING = 4;

// The web Neutral's `--media-controls-gradient` and `--media-controls-top-gradient`: one smoothstep falloff for both.
const FALLOFF: ScrimFalloff = [0.5, 0.422, 0.25, 0.078, 0];

export interface NeutralVideoSkinProps extends ContainerProps {
  /** The media surface, rendered beneath the skin's controls. */
  children?: ReactNode | undefined;
}

/**
 * Chrome for a video player: a container holding the media surface and the controls as siblings.
 *
 * This skin matches the web's 'Neutral' skin: a compact bar of plain controls over a gradient, with the slider on its
 * own row until the player is wide enough to fit everything on one.
 *
 * The controls hide after a moment of playback without touches; a tap on the video toggles them.
 *
 * ```tsx
 * <NeutralVideoSkin>
 *   <Video src="…" />
 * </NeutralVideoSkin>;
 * ```
 */
export function NeutralVideoSkin({ children, ...props }: NeutralVideoSkinProps): ReactNode {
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
  const metadata = usePlayer(selectMetadata);
  const buffering = useBufferingVisible();
  const container = useContainerSize();
  // Wait for the first layout rather than flash the narrowest layout.
  if (!container) return null;

  const layout = neutralLayout(container.size);
  const { narrow, singleRow, compact } = layout;
  const started = playback?.started ?? false;
  // Before playback starts, the title and the center play button stand alone unless the theme keeps the controls.
  const showBar = (started || theme.controlsBeforeStart) && !narrow;
  // Once playback starts the bar takes over from the center play button, unless the player is too narrow for one. Either
  // way it clears out while the buffering spinner shows in its place.
  const showCenterPlay = !buffering && (!started || narrow);
  // The title paints its own top scrim, so a player without a title has none.
  const titled = layout.showTitle && (metadata?.title.length ?? 0) > 0;
  const inset = singleRow ? 8 : BAR_INSET;

  const centerPlay = ({ pressed }: PressableStateCallbackType) => [
    layout.smallPlay ? styles.centerPlaySmall : styles.centerPlay,
    { backgroundColor: theme.backdrop(pressed ? 0.6 : 0.4) },
  ];

  const sliderGroup = (
    <View pointerEvents="box-none" style={[styles.sliderGroup, singleRow ? styles.fill : styles.fullRow]}>
      <TimeSlider
        style={[styles.slider, singleRow ? styles.sliderRow : styles.sliderWrapped]}
        thumbStyle={styles.thumb}
        thumbDraggingStyle={styles.thumbDragging}
      />
    </View>
  );

  return (
    <Controls>
      {showBar && <Scrim edge="bottom" falloff={FALLOFF} style={styles.bottomScrim} />}
      {titled && <Scrim edge="top" falloff={FALLOFF} style={styles.topScrim} />}
      {layout.showTitle && <Title style={[styles.title, layout.roomyTitle && styles.titleRoomy]} />}
      {showCenterPlay && (
        <View pointerEvents="box-none" style={styles.center}>
          {/* The center button keeps the controls' foreground color while pressed. */}
          <ThemeScope color={theme.foreground} iconSize={layout.smallPlay ? PLAY_ICON_SIZE_SMALL : PLAY_ICON_SIZE}>
            <PlayButton style={centerPlay} />
          </ThemeScope>
        </View>
      )}
      {showBar && (
        <View
          pointerEvents="box-none"
          style={[
            styles.bar,
            singleRow && styles.barRow,
            { left: inset, right: inset, bottom: inset, columnGap: compact ? 4 : 8 },
          ]}
        >
          <ThemeScope iconSize={BAR_ICON_SIZE}>
            {!singleRow && sliderGroup}
            <View pointerEvents="box-none" style={[styles.group, singleRow ? styles.fixed : styles.fill]}>
              <PlayButton style={styles.barButton} />
              <Time.Group style={{ marginLeft: compact ? 6 : 12 }}>
                {/* Tapping flips between the current and remaining time, as on web. */}
                <Time.Value type="current" toggle />
                {layout.showDuration && <Time.Separator style={styles.secondary} />}
                {layout.showDuration && <Time.Value type="duration" style={styles.secondary} />}
              </Time.Group>
            </View>
            {singleRow && sliderGroup}
            <View pointerEvents="box-none" style={[styles.group, styles.end, singleRow ? styles.fixed : styles.fill]}>
              {layout.showSettings && <SettingsButton style={styles.barButton} />}
              <PlaceholderButton Icon={FullscreenEnterIcon} style={styles.barButton} />
            </View>
          </ThemeScope>
        </View>
      )}
    </Controls>
  );
}

export namespace NeutralVideoSkin {
  export type Props = NeutralVideoSkinProps;
}

const styles = StyleSheet.create({
  // `--media-controls-bottom-gradient-height: max(40%, 176px)`.
  bottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '40%',
    minHeight: 176,
  },
  // The title's own scrim, `--media-controls-gradient-height: 40%`.
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '40%',
  },
  // The web Neutral title: `px-4 pt-3.5`, 16px regular with slight negative tracking.
  title: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 14,
    fontWeight: '400',
    letterSpacing: -0.2,
  },
  // `media-md:pt-5`.
  titleRoomy: {
    paddingTop: 20,
  },
  center: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // `size-14.5`, a circle like the compat skin's center play button.
  centerPlay: {
    width: 58,
    height: 58,
    padding: 0,
    borderRadius: 9999,
  },
  // `media-max-360:size-10`.
  centerPlaySmall: {
    width: 40,
    height: 40,
    padding: 0,
    borderRadius: 9999,
  },
  // The web Neutral bar: `inset-x-0.5 bottom-0.5 p-1 gap-x-2`, transparent over the gradient, wrapping its groups. The
  // skin sets the inset and gap per breakpoint.
  bar: {
    position: 'absolute',
    padding: BAR_PADDING,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  // `media-2xl:flex-nowrap`.
  barRow: {
    flexWrap: 'nowrap',
  },
  // The start and end groups: `gap-px`.
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  end: {
    justifyContent: 'flex-end',
  },
  // `flex-1`: on the wrapped row, the start and end groups split the width.
  fill: {
    flex: 1,
    minWidth: 0,
  },
  // `media-2xl:flex-none`.
  fixed: {
    flex: 0,
  },
  // `basis-full`: the slider takes its own row, first. Its ends stay clear of the edge back swipe, further in than the
  // web's `px-1.5`.
  fullRow: {
    width: '100%',
    paddingHorizontal: EDGE_SWIPE_CLEARANCE - BAR_INSET - BAR_PADDING,
  },
  // The web's `video-time-slider-group`: `px-1.5`.
  sliderGroup: {
    paddingHorizontal: 6,
  },
  // `min-w-20`.
  slider: {
    minWidth: 80,
  },
  sliderWrapped: {
    marginVertical: -(SLIDER_TOUCH_HEIGHT - SLIDER_HEIGHT) / 2,
  },
  sliderRow: {
    marginVertical: -(SLIDER_TOUCH_HEIGHT - SLIDER_HEIGHT_ROW) / 2,
  },
  // `size-3`, at 70% until touched, with the Neutral theme's lighter `--media-shadow-thumb`.
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    marginLeft: -THUMB_SIZE / 2,
    borderRadius: THUMB_SIZE / 2,
    boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.15), 0 1px 3px 0 rgba(0, 0, 0, 0.15), 0 1px 2px -1px rgba(0, 0, 0, 0.15)',
    transform: [{ scale: 0.7 }],
  },
  // `data-interactive:scale-100`.
  thumbDragging: {
    transform: [{ scale: 1 }],
  },
  // `text-media-controls-foreground/60` on the separator and duration.
  secondary: {
    opacity: 0.6,
  },
  barButton: {
    width: BAR_CONTROL_SIZE,
    height: BAR_CONTROL_SIZE,
    padding: 0,
    borderRadius: 8,
  },
});
