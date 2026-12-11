import { clamp } from '@videojs/utils/number';
import { isUndefined } from '@videojs/utils/predicate';

/**
 * Colors and type a consumer can customize, mirroring the web skin's public CSS variables.
 *
 * Every field is optional; unset fields keep the default look.
 */
export interface PlayerTheme {
  /** Highlight behind pressed controls, and the time slider fill. Mirrors `--media-accent-color`. */
  accentColor?: string | undefined;
  /**
   * Icons and text drawn on the accent. Mirrors `--media-accent-text-color`. Defaults to black or white, whichever
   * contrasts more with `accentColor`.
   */
  accentTextColor?: string | undefined;
  /** Font family of the player's text. Mirrors `--media-font-family`. */
  fontFamily?: string | undefined;
  /**
   * Whether the video skins show their controls before playback starts. Mirrors `--media-controls-before-start`.
   * Defaults to `hidden`, leaving only the center play button; set `visible` to show the controls from the start.
   */
  controlsBeforeStart?: 'hidden' | 'visible' | undefined;
}

/** Color and font for the player's text and icons, ready to spread into a text style. */
export interface ThemeTextStyle {
  color: string;
  fontFamily?: string;
}

/**
 * Tokens the controls read, resolved from a `PlayerTheme` and the system accessibility settings.
 *
 * @internal Like the web skin's internal CSS variables, these may change without notice.
 */
export interface ResolvedTheme {
  /** Whether the skins show their controls before playback starts. */
  controlsBeforeStart: boolean;
  /** Icons and text at rest. */
  foreground: string;
  /** `foreground` plus the font family, for text at rest. */
  text: ThemeTextStyle;
  /** Icon size of the controls, in points. Mirrors `--media-icon-size`. */
  iconSize: number;
  /** Opaque surface color. Mirrors `--media-background`. */
  background: string;
  /**
   * The backdrop color at `alpha`, for translucent surfaces such as bars and scrims; `backdrop(0.35)` is the web's
   * `bg-media-backdrop/35`. Returns the opaque `background` under reduced transparency, as the web's
   * `media-high-contrast:bg-media-background` does.
   */
  backdrop: (alpha: number) => string;
  /** Translucent fill of floating control surfaces. Mirrors `--media-popover`. */
  popover: string;
  /**
   * `popover` composited over the backdrop at 40%. The web blurs what is behind a surface; react-native cannot, so the
   * extra darkening keeps the bar legible over busy video instead.
   */
  surface: string;
  /**
   * Hairline and drop shadow outside floating control surfaces, as a `boxShadow` value. The web's `surface-media`,
   * strengthened: the surface's edge needs the contrast of a darker outline against the inner highlight to stand out
   * from the video.
   */
  surfaceShadow: string;
  /**
   * Inner highlight of floating control surfaces, as a `boxShadow` value: the web's `surface-media-inset`. Separate
   * from `surfaceShadow` so it can be drawn over a blur that sits inside the surface.
   */
  surfaceHighlight: string;
  /** Background of a pressed control. */
  accent: string;
  /** Icons and text of a pressed control. */
  accentForeground: string;
  /** Solid background of a primary action, such as the center play button. Mirrors `--media-primary`. */
  primary: string;
  /** Icons and text on `primary`. Mirrors `--media-primary-foreground`. */
  primaryForeground: string;
  /** `primary` while pressed: 85% `primary` and 15% `primaryForeground` in Oklab, as the web mixes it on hover. */
  primaryPressed: string;
  /** Slider track. Mirrors the web's `bg-current/20`. */
  track: string;
  /** Buffered range, drawn over the track like the web's second `bg-current/20` layer. */
  trackBuffer: string;
  trackFill: string;
  /** Slider thumb, always white like the web's `bg-white`, whatever the accent. */
  thumb: string;
  /** Mirrors `--media-shadow-thumb`, as a `boxShadow` value. */
  thumbShadow: string;
}

/** @internal */
export interface ThemeEnvironment {
  /** The system "Reduce Transparency" setting (iOS); swaps translucent surfaces for opaque ones. */
  reduceTransparency: boolean;
  /** Parses a color string to a `0xAARRGGBB` integer, or `undefined` when it has no fixed value. */
  parseColor: (color: string) => number | undefined;
}

/** Default icon size, in points. Twice the 18-point icon grid, so strokes stay crisp. */
export const DEFAULT_ICON_SIZE = 24;

const FOREGROUND = 'white';
const BACKGROUND = 'black';
/** Mirrors `--media-default-accent-color` and `--media-default-accent-text-color`. */
const DEFAULT_PRIMARY = 'white';
const DEFAULT_PRIMARY_FOREGROUND = 'black';
/** Mirrors `--media-backdrop`: the opaque base every translucent surface mixes with transparency. */
const BACKDROP = 'black';

/**
 * Resolves a consumer theme into the tokens the controls read. The react-native counterpart of the web skin's
 * `theme.css` plus `preferences.css`.
 *
 * @internal
 */
export function resolveTheme(theme: PlayerTheme, env: ThemeEnvironment): ResolvedTheme {
  const { accentColor, accentTextColor, fontFamily, controlsBeforeStart } = theme;
  const opaque = env.reduceTransparency;
  const primary = accentColor ?? DEFAULT_PRIMARY;
  const primaryForeground = accentTextColor ?? contrastColor(primary, env, DEFAULT_PRIMARY_FOREGROUND);

  return {
    controlsBeforeStart: controlsBeforeStart === 'visible',
    foreground: FOREGROUND,
    text: isUndefined(fontFamily) ? { color: FOREGROUND } : { color: FOREGROUND, fontFamily },
    iconSize: DEFAULT_ICON_SIZE,
    background: BACKGROUND,
    backdrop: opaque ? () => BACKGROUND : withAlpha(BACKDROP, env),
    popover: opaque ? BACKGROUND : 'rgba(255, 255, 255, 0.1)',
    // White 10% over black 40%: alpha 1 − 0.9 × 0.6 = 0.46, carrying the white's 25.5 of light as 55.4 / 255.
    surface: opaque ? BACKGROUND : 'rgba(55, 55, 55, 0.46)',
    surfaceShadow: [
      '0 0 0 1px rgba(0, 0, 0, 0.25)',
      '0 2px 8px 0 rgba(0, 0, 0, 0.3)',
      '0 1px 3px 0 rgba(0, 0, 0, 0.3)',
    ].join(', '),
    surfaceHighlight: [
      // Reduced transparency strengthens the inner highlight further to make up for the opaque fill, as
      // `preferences.css` does.
      opaque ? 'inset 0 1px 0 0 rgba(255, 255, 255, 0.25)' : 'inset 0 1px 0 0 rgba(255, 255, 255, 0.2)',
      opaque ? 'inset 0 0 0 1px rgba(255, 255, 255, 0.125)' : 'inset 0 0 0 1px rgba(255, 255, 255, 0.1)',
    ].join(', '),
    accent: accentColor ?? 'rgba(255, 255, 255, 0.1)',
    accentForeground:
      accentTextColor ?? (isUndefined(accentColor) ? FOREGROUND : contrastColor(accentColor, env, FOREGROUND)),
    primary,
    primaryForeground,
    primaryPressed: mixOklab(primary, primaryForeground, 0.15, env),
    // Opaque, the track is white 20% over the black bar, and the buffer the 36% that two 20% layers make.
    track: opaque ? 'rgb(51, 51, 51)' : 'rgba(255, 255, 255, 0.2)',
    trackBuffer: opaque ? 'rgb(92, 92, 92)' : 'rgba(255, 255, 255, 0.2)',
    trackFill: accentColor ?? FOREGROUND,
    thumb: 'white',
    thumbShadow: '0 0 0 1px rgba(0, 0, 0, 0.1), 0 1px 3px 0 rgba(0, 0, 0, 0.35), 0 1px 2px -1px rgba(0, 0, 0, 0.35)',
  };
}

/** A function giving `color` at an alpha, or `color` itself when it has no fixed value to mix. */
function withAlpha(color: string, env: ThemeEnvironment): (alpha: number) => string {
  const argb = env.parseColor(color);
  if (isUndefined(argb)) return () => color;

  const rgb = `${(argb >>> 16) & 0xff}, ${(argb >>> 8) & 0xff}, ${argb & 0xff}`;

  return (alpha) => `rgba(${rgb}, ${alpha})`;
}

/**
 * Black or white, whichever has the higher WCAG contrast against `color`, like CSS `contrast-color()`. Alpha is
 * ignored. Colors without a fixed value, such as `PlatformColor()`, get `fallback`.
 */
function contrastColor(color: string, env: ThemeEnvironment, fallback: string): string {
  const argb = env.parseColor(color);
  if (isUndefined(argb)) return fallback;

  const [r, g, b] = toLinearRgb(argb);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  // Contrast against white is 1.05 / (L + 0.05) and against black (L + 0.05) / 0.05; they cross near L = 0.179.
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.05 ? 'white' : 'black';
}

/** `color-mix(in oklab, from, to <amount>)`, ignoring alpha. Colors without a fixed value give `from` unmixed. */
function mixOklab(from: string, to: string, amount: number, env: ThemeEnvironment): string {
  const fromArgb = env.parseColor(from);
  const toArgb = env.parseColor(to);
  if (isUndefined(fromArgb) || isUndefined(toArgb)) return from;

  const a = toOklab(toLinearRgb(fromArgb));
  const b = toOklab(toLinearRgb(toArgb));
  const mixed = fromOklab([0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * amount) as Vec3);

  return `rgb(${mixed.map((c) => Math.round(fromLinear(c) * 255)).join(', ')})`;
}

type Vec3 = [number, number, number];

function toLinearRgb(argb: number): Vec3 {
  return [(argb >>> 16) & 0xff, (argb >>> 8) & 0xff, argb & 0xff].map((channel) => {
    const c = channel / 255;

    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Vec3;
}

function fromLinear(c: number): number {
  const clamped = clamp(c, 0, 1);

  return clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055;
}

// Björn Ottosson's Oklab matrices, as CSS Color 4 uses them.
function toOklab([r, g, b]: Vec3): Vec3 {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, a, b]: Vec3): Vec3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
