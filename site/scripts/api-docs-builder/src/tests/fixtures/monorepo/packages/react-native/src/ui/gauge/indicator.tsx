/**
 * Primary part in React Native.
 *
 * Exercises: accepting every core prop by extending the core props type, next to a project-local interface whose
 * documented member only React Native has.
 */

import type { ViewProps } from 'react-native';

import type { GaugeProps, GaugeState } from '../../../../core/src/core/ui/gauge/core';

interface StateChildrenProps<State> extends Omit<ViewProps, 'children'> {
  /** Replaces the default content with content derived from the state. */
  children?: ((state: State) => unknown) | undefined;
}

export interface IndicatorProps extends StateChildrenProps<GaugeState>, GaugeProps {}

/** A visual indicator for the current value. */
export function Indicator(_props: IndicatorProps) {
  return null;
}
