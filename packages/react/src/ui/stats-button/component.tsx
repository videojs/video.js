'use client';

import {
  StatsButtonCore,
  StatsButtonDataAttrs,
  type StatsButtonProps as CoreStatsButtonProps,
  type StatsButtonState,
} from '@videojs/core';
import { selectStats } from '@videojs/core/dom';

import type { UIComponentProps } from '../../utils/types';
import { createMediaButton } from '../create-media-button';

/** @experimental */
export interface StatsButtonProps extends UIComponentProps<'button', StatsButtonState>, CoreStatsButtonProps {}

/**
 * A button that opens and closes the stats panel, like a "Stats for nerds" menu item. Inside the panel, it closes it.
 *
 * @experimental
 */
export const StatsButton = createMediaButton<StatsButtonCore, StatsButtonProps>({
  displayName: 'StatsButton',
  core: StatsButtonCore,
  stateAttrMap: StatsButtonDataAttrs,
  selector: selectStats,
  action: (core, state) => core.toggle(state),
  checkedState: 'open',
});

/** @experimental */
export namespace StatsButton {
  export type Props = StatsButtonProps;
  export type State = StatsButtonState;
}
