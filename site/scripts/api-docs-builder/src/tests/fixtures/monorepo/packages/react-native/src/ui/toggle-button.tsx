/**
 * React Native component in the flat layout: one file named after the core component.
 *
 * Exercises: discovery by kebab name, and which core props React Native accepts. The props interface declares its own
 * `disabled` and `onPressedChange`, so those two are shared; `label` is not declared, so it stays with the web
 * frameworks. `hitSlop` is documented here alone, so only React Native lists it. Props inherited from `react-native`
 * itself are outside the project and are left out.
 *
 * The namespace exports `State`, which is how a native component declares that it hands its state to consumers.
 */

import type { PressableProps } from 'react-native';

export interface ToggleButtonProps extends Omit<PressableProps, 'onPress' | 'children'> {
  disabled?: boolean | undefined;
  onPressedChange?: ((pressed: boolean) => void) | undefined;
  /** Extra touch area around the button, in points. */
  hitSlop?: number | undefined;
  /** Delay before a press registers, in milliseconds. Named to sort ahead of the core props. */
  aaaDelay?: number | undefined;
}

/**
 * Toggles a pressed state.
 *
 * Later paragraphs are implementation notes and stay out of the reference.
 */
export function ToggleButton(_props: ToggleButtonProps) {
  return null;
}

export namespace ToggleButton {
  export type Props = ToggleButtonProps;
  export type State = { pressed: boolean; disabled: boolean };
}
