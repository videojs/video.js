'use client';

import { ControlsCore, ControlsDataAttrs, type ControlsProps, type ControlsState } from '@videojs/core';
import { logMissingFeature, selectControls, selectPlayback } from '@videojs/core/dom';
import type { MediaControlsState } from '@videojs/media';
import type { ReactNode } from 'react';
import { useState } from 'react';

import { usePlayer } from '../../player/context';
import { ControlsContextProvider } from './context';

export interface ControlsRootProps extends ControlsProps {
  children?: ReactNode | undefined;
}

/** Manages controls state and provides it to the compound parts. Does not render an element. */
export function ControlsRoot({
  children,
  visibility = ControlsCore.defaultProps.visibility,
}: ControlsRootProps): ReactNode {
  const controls = usePlayer(selectControls);
  const playback = usePlayer(selectPlayback);
  const [core] = useState(() => new ControlsCore());
  const state = syncControlsState(core, visibility, controls ?? null, playback ?? null);

  if (!state) {
    if (__DEV__) logMissingFeature('Controls.Root', 'controls');

    return null;
  }

  return (
    <ControlsContextProvider value={{ state, stateAttrMap: ControlsDataAttrs }}>{children}</ControlsContextProvider>
  );
}

/** Syncs every core input in one plain call so React Compiler caches the state on those inputs, not the core. */
function syncControlsState(
  core: ControlsCore,
  visibility: ControlsProps['visibility'],
  controls: MediaControlsState | null,
  playback: ControlsCore.PlaybackState | null
): ControlsState | null {
  core.setProps({ visibility });
  core.setMedia(controls);
  core.setPlayback(playback);

  return core.getState();
}

export namespace ControlsRoot {
  export type Props = ControlsRootProps;
  export type State = ControlsState;
}
