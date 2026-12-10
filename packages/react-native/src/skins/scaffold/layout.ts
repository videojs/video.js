import { type Breakpoint, isAtLeast, isNarrow } from '../../player/breakpoints';

/** Which parts the Scaffold skin shows, and which size variant each takes, at one player size. */
export interface ScaffoldLayout {
  /** Too narrow for the bar: it is hidden, leaving the center play button. */
  narrow: boolean;
  showTitle: boolean;
  showSettings: boolean;
  /** Current time and duration side by side, rather than one value that toggles to the remaining time. */
  splitTime: boolean;
  smallPlay: boolean;
}

/**
 * The web Scaffold skin's breakpoint rules for the parts react-native has. Its center seek buttons are for fine
 * pointers only, so a touch player never shows them.
 */
export function scaffoldLayout(size: Breakpoint | null): ScaffoldLayout {
  return {
    narrow: isNarrow(size),
    showTitle: isAtLeast(size, '3xs'), // `media-max-3xs:hidden`.
    showSettings: isAtLeast(size, '3xs'), // `media-max-3xs:hidden`.
    splitTime: isAtLeast(size, 'xs'), // `media-xs:inline` and the toggle's `media-xs:hidden`.
    smallPlay: !isAtLeast(size, '360'), // `media-max-360:size-11!`.
  };
}
