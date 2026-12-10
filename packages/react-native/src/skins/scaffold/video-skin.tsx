import type { ReactNode } from 'react';
import { type PressableStateCallbackType, StyleSheet, View } from 'react-native';

import { ContainerRoot, type ContainerProps, useContainerSize } from '../../player/container';
import { BufferingIndicator } from '../../ui/buffering-indicator';
import { Controls } from '../../ui/controls';
import { InlineError } from '../../ui/inline-error';
import { PlayButton } from '../../ui/play-button';
import { Poster } from '../../ui/poster';
import { SeekButton } from '../../ui/seek-button';
import { useTheme } from '../../ui/theme/theme';
import { Time } from '../../ui/time';
import { TimeSlider } from '../../ui/time-slider';
import { Title } from '../../ui/title';

/** Inset between a center button's icon and the edge of its scrim. */
const SCRIM_INSET = 10;

export interface ScaffoldVideoSkinProps extends ContainerProps {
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
    <ContainerRoot {...props}>
      {children}
      <Poster />
      <BufferingIndicator />
      <SkinControls />
      {/* Above the controls so its message is not dimmed or crossed by them; it ignores touches. */}
      <InlineError />
    </ContainerRoot>
  );
}

/** Rendered inside `Container` so it reads the theme that `Container` provides. */
function SkinControls(): ReactNode {
  const theme = useTheme();
  const container = useContainerSize();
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
      {/* Hidden when narrow, leaving the center buttons, and until the first layout gives the width. */}
      {container && !container.narrow && (
        <View pointerEvents="box-none" style={[styles.bottom, bar]}>
          <Time.Value type="current" />
          <TimeSlider style={styles.slider} />
        </View>
      )}
    </Controls>
  );
}

export namespace ScaffoldVideoSkin {
  export type Props = ScaffoldVideoSkinProps;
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
    borderRadius: 9999,
  },
});
