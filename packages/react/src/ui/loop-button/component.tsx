'use client';

import {
  LoopButtonCore,
  LoopButtonDataAttrs,
  type LoopButtonProps as CoreLoopButtonProps,
  type LoopButtonState,
} from '@videojs/core';
import { selectPlayback } from '@videojs/core/dom';

import type { UIComponentProps } from '../../utils/types';
import { createMediaButton } from '../create-media-button';

export interface LoopButtonProps extends UIComponentProps<'button', LoopButtonState>, CoreLoopButtonProps {}

/** A button that turns looping on and off, so the media restarts from the beginning when it ends. */
export const LoopButton = createMediaButton<LoopButtonCore, LoopButtonProps>({
  displayName: 'LoopButton',
  core: LoopButtonCore,
  stateAttrMap: LoopButtonDataAttrs,
  selector: selectPlayback,
  action: (core, state) => core.toggle(state),
  checkedState: 'loop',
});

export namespace LoopButton {
  export type Props = LoopButtonProps;
  export type State = LoopButtonState;
}
