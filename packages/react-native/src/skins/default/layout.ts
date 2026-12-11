import { type Breakpoint, isAtLeast, isNarrow } from '../../player/breakpoints';

/** Which parts the Default skin shows, and which size variant each takes, at one player size. */
export interface DefaultLayout {
  /** Too narrow for the bar: it is hidden, leaving the center buttons. */
  narrow: boolean;
  showTitle: boolean;
  /** The title drops to the media text size. */
  smallTitle: boolean;
  /** The title sits lower, with a shorter line. */
  roomyTitle: boolean;
  showSettings: boolean;
  /** The top-right group of secondary controls, as its own pill. */
  showTopControls: boolean;
  /** The top-right group joins the end of the bar, the web's desktop layout. */
  merged: boolean;
  showSeek: boolean;
  showCurrentTime: boolean;
  showRemaining: boolean;
  smallPlay: boolean;
  /** The bar's distance from the player's bottom and sides, in points. */
  inset: number;
}

/**
 * The web Default skin's breakpoint rules for the parts react-native has; the slider and play/pause go last. The rules
 * for parts it lacks (most of the top-right group, captions) have nothing to act on.
 */
export function defaultLayout(size: Breakpoint | null): DefaultLayout {
  const atLeast = (breakpoint: Breakpoint) => isAtLeast(size, breakpoint);
  const narrow = isNarrow(size);
  const merged = atLeast('lg'); // ≥ 512

  return {
    narrow,
    showTitle: atLeast('3xs'), // < 240: no title.
    smallTitle: !atLeast('2xs'), // `media-max-2xs:text-media`.
    roomyTitle: atLeast('md'), // `media-md:pt-4`.
    showSettings: atLeast('3xs'), // < 240: no settings; the time group ends the bar.
    showTopControls: !narrow && !merged,
    merged,
    showSeek: atLeast('2xs'), // < 280: no center seek buttons.
    showCurrentTime: atLeast('2xs'), // 200–280: the slider takes the current time's room.
    showRemaining: atLeast('sm'), // < 384: the slider is not starved.
    smallPlay: !atLeast('360'), // `media-max-360:p-3`.
    inset: atLeast('2xl') ? 12 : 8,
  };
}
