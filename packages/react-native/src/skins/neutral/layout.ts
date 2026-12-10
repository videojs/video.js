import { type Breakpoint, isAtLeast, isNarrow } from '../../player/breakpoints';

/** Which parts the Neutral skin shows, and which size variant each takes, at one player size. */
export interface NeutralLayout {
  /** Too narrow for the bar: it and the backdrop are hidden, and the center play button stays after playback starts. */
  narrow: boolean;
  showTitle: boolean;
  /** The title sits lower. */
  roomyTitle: boolean;
  showSettings: boolean;
  /**
   * The bar fits on one row, the slider between the start and end groups. Narrower players wrap it, the slider taking a
   * full row above them.
   */
  singleRow: boolean;
  /** The time adds the duration after the current time. */
  showDuration: boolean;
  /** The bar's gaps and the time's leading space tighten. */
  compact: boolean;
  smallPlay: boolean;
}

/**
 * The web Neutral skin's breakpoint rules for the parts react-native has. The rules for parts it lacks (volume,
 * captions, cast, AirPlay, picture-in-picture) have nothing to act on.
 */
export function neutralLayout(size: Breakpoint | null): NeutralLayout {
  const atLeast = (breakpoint: Breakpoint) => isAtLeast(size, breakpoint);

  return {
    narrow: isNarrow(size),
    showTitle: atLeast('3xs'), // `media-max-3xs:hidden`.
    roomyTitle: atLeast('md'), // `media-md:pt-5`.
    showSettings: atLeast('3xs'), // `media-max-3xs:hidden`.
    singleRow: atLeast('2xl'), // `media-2xl:flex-nowrap` and `media-2xl:order-none`.
    showDuration: atLeast('2xl'), // The shared time styles' `hidden media-2xl:inline`.
    compact: !atLeast('2xs'), // `media-max-2xs:gap-x-1` and `media-max-2xs:ml-1.5`.
    smallPlay: !atLeast('360'), // `media-max-360:size-10!`.
  };
}
