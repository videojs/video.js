import {
  StatsButtonCore,
  StatsButtonDataAttrs,
  type StatsButtonMediaState,
  type StatsButtonState,
  type StatsButtonAction,
} from '@videojs/core';
import { selectStats } from '@videojs/core/dom';
import type { PropertyDeclarationMap } from '@videojs/element';

import { playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { MediaButtonElement } from '../media-button-element';

/**
 * A button that opens and closes the stats panel, like a "Stats for nerds" menu item. Inside the panel, it closes it.
 *
 * @experimental
 */
export class StatsButtonElement extends MediaButtonElement<StatsButtonState, StatsButtonMediaState> {
  static readonly tagName = 'media-stats-button';

  static override properties: PropertyDeclarationMap = {
    ...MediaButtonElement.properties,
    action: { type: String },
  };

  /** What activating the button does: `toggle` (the default), `open`, or `close`. */
  action: StatsButtonAction = StatsButtonCore.defaultProps.action;

  protected readonly core = new StatsButtonCore();
  protected readonly stateAttrMap = StatsButtonDataAttrs;
  protected readonly mediaState = new PlayerController(this, playerContext, selectStats);
  protected override readonly checkedState = 'open' as const;

  protected activate(state: StatsButtonMediaState): void {
    this.core.toggle(state);
  }
}
