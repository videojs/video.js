/**
 * Data attributes set on the slider thumb by a DOM layer.
 *
 * Exercises: a part-scoped attrs file on a base component follows the part into domain variants that re-export it
 * (volume-slider's Thumb).
 *
 * @parts thumb
 */
export const SliderThumbDataAttrs = {
  /** Present while the thumb has keyboard focus. */
  focused: 'data-focused',
} as const;
