/**
 * React Native component in the flat layout, beside a web component that is multi-part.
 *
 * Exercises: one native component standing for the primary part. It takes that part's core props and state, and
 * records its own export name because the part is called `Root` on the web. Its namespace exports `Props` alone, so it
 * exposes no state. It documents `step` in its own words, so React Native reads that description on the shared row.
 */

import type { ViewProps } from 'react-native';

export interface VolumeSliderProps extends Omit<ViewProps, 'children'> {
  /** Volume change for one accessibility action. */
  step?: number | undefined;
}

/** Sets the volume by dragging. */
export function VolumeSlider(_props: VolumeSliderProps) {
  return null;
}

export namespace VolumeSlider {
  export type Props = VolumeSliderProps;
}
