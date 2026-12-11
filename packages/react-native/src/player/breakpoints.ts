/**
 * Each player width category's rank, smallest to largest. The single source for `Breakpoint` and `BREAKPOINT_ORDER`.
 *
 * @internal
 */
export const BREAKPOINT_RANK = {
  '5xs': 0,
  '4xs': 1,
  '3xs': 2,
  '2xs': 3,
  xs: 4,
  '360': 5,
  sm: 6,
  md: 7,
  lg: 8,
  xl: 9,
  '2xl': 10,
} as const;

/**
 * Player width categories, smallest to largest. Mirrors the web skin's `--container-media-*` sizes, measured against
 * the `Container` like the web's `media-root` container queries.
 */
export type Breakpoint = keyof typeof BREAKPOINT_RANK;

/**
 * Sorted by rank rather than read from key order: `Object.keys` lists integer-like keys such as `'360'` first.
 *
 * @internal
 */
// SAFETY: `BREAKPOINT_RANK` is a const object, so its keys are the only valid `Breakpoint`s.
export const BREAKPOINT_ORDER: readonly Breakpoint[] = (Object.keys(BREAKPOINT_RANK) as Breakpoint[]).sort(
  (a, b) => BREAKPOINT_RANK[a] - BREAKPOINT_RANK[b]
);

/** Each category's minimum width, in points, as a style sheet so it can be created and composed like other styles. */
export type BreakpointSheet = Readonly<Record<Breakpoint, { readonly minWidth: number }>>;

/**
 * The largest category `width` reaches, or `null` when it is narrower than every category.
 *
 * @internal
 */
export function matchBreakpoint(width: number, sheet: BreakpointSheet): Breakpoint | null {
  let match: Breakpoint | null = null;

  for (const breakpoint of BREAKPOINT_ORDER) {
    if (width >= sheet[breakpoint].minWidth) match = breakpoint;
  }

  return match;
}

/**
 * Whether `size` is `breakpoint` or larger: the web's `media-<breakpoint>:` variant. `!isAtLeast(size, 'sm')` is the
 * web's `media-max-sm:`.
 *
 * @internal
 */
export function isAtLeast(size: Breakpoint | null, breakpoint: Breakpoint): boolean {
  return size !== null && BREAKPOINT_RANK[size] >= BREAKPOINT_RANK[breakpoint];
}

/**
 * Whether `size` is too narrow for a bottom control bar: below `4xs`. Every skin hides its bar there, leaving the
 * center buttons.
 *
 * @internal
 */
export function isNarrow(size: Breakpoint | null): boolean {
  return !isAtLeast(size, '4xs');
}
