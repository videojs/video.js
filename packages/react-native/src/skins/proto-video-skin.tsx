import type { ReactNode } from 'react';
import { type PressableStateCallbackType, StyleSheet, View } from 'react-native';

import { Container, type ContainerProps } from '../player/container';
import { BufferingIndicator } from '../ui/buffering-indicator';
import { Controls } from '../ui/controls';
import { InlineError } from '../ui/inline-error';
import { PlayButton } from '../ui/play-button';
import { Poster } from '../ui/poster';
import { SeekButton } from '../ui/seek-button';
import { useTheme } from '../ui/theme/theme';
import { Time } from '../ui/time';
import { TimeSlider } from '../ui/time-slider';
import { Title } from '../ui/title';
import { ICON_SIZE } from '../ui/utils/button';

/** Inset between a center button's icon and the edge of its scrim. */
const SCRIM_INSET = 10;
const SCRIM_SIZE = ICON_SIZE + SCRIM_INSET * 2;

/** @internal */
export interface ProtoVideoSkinProps extends ContainerProps {
  children?: ReactNode | undefined;
}

/**
 * Chrome for a video player: a container holding the media surface and the controls as siblings.
 *
 * This skin is just a prototype, and doesn't match any of the skins from the web package. It is intended to be a
 * starting point for building a custom skin, and may be removed in the future. It kind of resembles the 'Minimal'
 * skin.
 *
 * `children` renders first so the media sits beneath the chrome, matching the generated web skin. Overlays that only
 * display state (poster, buffering, error) ignore touches so the controls beneath them stay usable. The error renders
 * last so it sits above the controls.
 *
 * The controls hide after a moment of playback without touches; a tap on the video toggles them.
 *
 * ```tsx
 * <ProtoVideoSkin>
 *   <Video src="…" />
 * </ProtoVideoSkin>;
 * ```
 *
 * @internal
 */
export function ProtoVideoSkin({ children, ...props }: ProtoVideoSkinProps): ReactNode {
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
  const bar = { backgroundColor: theme.backdrop(0.4) };
  // The scrim yields to the pressed highlight beneath it.
  const scrim = ({ pressed }: PressableStateCallbackType) => [
    styles.scrim,
    !pressed && { backgroundColor: theme.backdrop(0.5) },
  ];

  return (
    <Controls>
      {/* The bar is the title's own padding and background, so a player without a title shows no empty strip. */}
      <Title style={[styles.title, bar]} />
      <View style={styles.buttonContainer}>
        <View style={styles.buttons}>
          <SeekButton seconds={-10} style={scrim} />
          <PlayButton style={scrim} />
          <SeekButton seconds={10} style={scrim} />
        </View>
      </View>
      <View pointerEvents="box-none" style={[styles.bottom, bar]}>
        <Time.Value type="current" />
        <TimeSlider style={styles.slider} />
      </View>
    </Controls>
  );
}

export namespace ProtoVideoSkinProps {
  export type Props = ProtoVideoSkinProps;
}

const styles = StyleSheet.create({
  title: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: 12,
  },
  bottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  slider: {
    flex: 1,
    marginHorizontal: 4,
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
  // The center buttons float over the video, so each gets its own scrim to stay legible over bright frames.
  scrim: {
    padding: SCRIM_INSET,
    borderRadius: SCRIM_SIZE / 2,
  },
});
