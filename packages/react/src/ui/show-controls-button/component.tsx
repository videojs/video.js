'use client';

import {
  ShowControlsButtonCore,
  ShowControlsButtonDataAttrs,
  type ShowControlsButtonProps as CoreShowControlsButtonProps,
  type ShowControlsButtonState,
} from '@videojs/core';
import { selectShowControlsButton } from '@videojs/core/dom';

import type { UIComponentProps } from '../../utils/types';
import { createMediaButton } from '../create-media-button';

export interface ShowControlsButtonProps
  extends UIComponentProps<'button', ShowControlsButtonState>, CoreShowControlsButtonProps {}

/**
 * A button that turns the player controls on and off, like a native player's Show controls menu item. Before playback
 * starts, controls the skin hides read as `mixed`, and activating the button shows them.
 */
export const ShowControlsButton = createMediaButton<ShowControlsButtonCore, ShowControlsButtonProps>({
  displayName: 'ShowControlsButton',
  core: ShowControlsButtonCore,
  stateAttrMap: ShowControlsButtonDataAttrs,
  selector: selectShowControlsButton,
  action: (core, state) => core.toggle(state),
  checkedState: 'controls',
  isSupported: (state) => !state.hidden,
});

export namespace ShowControlsButton {
  export type Props = ShowControlsButtonProps;
  export type State = ShowControlsButtonState;
}
