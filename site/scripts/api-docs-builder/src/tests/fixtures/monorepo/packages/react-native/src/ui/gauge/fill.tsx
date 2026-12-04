/**
 * Sub-part in React Native whose props overlap the React part's.
 *
 * Exercises: a sub-part prop is shared only when both declare the same type. `color` matches; `children` is a function
 * here and `unknown` on the web, so the web definition stays web-only.
 */

export interface FillProps {
  /** The color of the fill bar. */
  color: string;
  /** Content derived from the fill level. */
  children: (level: number) => unknown;
}

/** The filled portion of the gauge. */
export function Fill(_props: FillProps) {
  return null;
}
