/**
 * Sub-part in React Native with a prop the React part does not have.
 */

export interface LabelProps {
  /** Text read by the screen reader instead of the value. */
  accessibilityLabel?: string | undefined;
}

/** A label for the gauge value. */
export function Label(_props: LabelProps) {
  return null;
}
