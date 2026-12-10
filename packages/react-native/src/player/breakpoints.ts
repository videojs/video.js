/**
 * Player width categories, smallest to largest. Mirrors the web skin's `--container-media-*` sizes, measured against
 * the `Container` like the web's `media-root` container queries.
 *
 * @internal
 */
export type Breakpoint = '5xs' | '4xs' | '3xs' | '2xs' | 'xs' | '360' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

/** @internal */
export const BREAKPOINT_ORDER: readonly Breakpoint[] = [
  '5xs',
  '4xs',
  '3xs',
  '2xs',
  'xs',
  '360',
  'sm',
  'md',
  'lg',
  'xl',
  '2xl',
];

/**
 * Each category's minimum width, in points, as a style sheet entry so a skin can declare its own beside its styles.
 *
 * @internal
 */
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
  return size !== null && BREAKPOINT_ORDER.indexOf(size) >= BREAKPOINT_ORDER.indexOf(breakpoint);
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
