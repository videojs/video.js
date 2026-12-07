'use client';

import {
  ControlsButtonCore,
  ControlsButtonDataAttrs,
  type ControlsButtonProps as CoreControlsButtonProps,
  type ControlsButtonState,
} from '@videojs/core';
import { selectControlsButton } from '@videojs/core/dom';

import type { UIComponentProps } from '../../utils/types';
import { createMediaButton } from '../create-media-button';

export interface ControlsButtonProps extends UIComponentProps<'button', ControlsButtonState>, CoreControlsButtonProps {}

/**
 * A button that turns the player controls on and off, like a native player's Show controls menu item. Before playback
 * starts, controls the skin hides read as `mixed`, and activating the button shows them.
 */
export const ControlsButton = createMediaButton<ControlsButtonCore, ControlsButtonProps>({
  displayName: 'ControlsButton',
  core: ControlsButtonCore,
  stateAttrMap: ControlsButtonDataAttrs,
  selector: selectControlsButton,
  action: (core, state) => core.toggle(state),
  checkedState: 'controls',
  isSupported: (state) => !state.hidden,
});

export namespace ControlsButton {
  export type Props = ControlsButtonProps;
  export type State = ControlsButtonState;
}
