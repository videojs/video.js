import {
  ControlsButtonCore,
  ControlsButtonDataAttrs,
  type ControlsButtonMediaState,
  type ControlsButtonState,
} from '@videojs/core';
import { selectControlsButton } from '@videojs/core/dom';

import { playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { MediaButtonElement } from '../media-button-element';

/**
 * A button that turns the player controls on and off, like a native player's Show controls menu item. Before playback
 * starts, controls the skin hides read as `mixed`, and activating the button shows them.
 */
export class ControlsButtonElement extends MediaButtonElement<ControlsButtonState, ControlsButtonMediaState> {
  static readonly tagName = 'media-controls-button';

  protected readonly core = new ControlsButtonCore();
  protected readonly stateAttrMap = ControlsButtonDataAttrs;
  protected readonly mediaState = new PlayerController(this, playerContext, selectControlsButton);
  protected override readonly checkedState = 'controls' as const;

  protected activate(state: ControlsButtonMediaState): void {
    this.core.toggle(state);
  }
}
