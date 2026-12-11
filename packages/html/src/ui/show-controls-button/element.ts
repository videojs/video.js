import {
  ShowControlsButtonCore,
  ShowControlsButtonDataAttrs,
  type ShowControlsButtonMediaState,
  type ShowControlsButtonState,
} from '@videojs/core';
import { selectShowControlsButton } from '@videojs/core/dom';

import { playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { MediaButtonElement } from '../media-button-element';

/**
 * A button that turns the player controls on and off, like a native player's Show controls menu item. Before playback
 * starts, controls the skin hides read as `mixed`, and activating the button shows them.
 */
export class ShowControlsButtonElement extends MediaButtonElement<
  ShowControlsButtonState,
  ShowControlsButtonMediaState
> {
  static readonly tagName = 'media-show-controls-button';

  protected readonly core = new ShowControlsButtonCore();
  protected readonly stateAttrMap = ShowControlsButtonDataAttrs;
  protected readonly mediaState = new PlayerController(this, playerContext, selectShowControlsButton);
  protected override readonly checkedState = 'controls' as const;

  protected activate(state: ShowControlsButtonMediaState): void {
    this.core.toggle(state);
  }
}
