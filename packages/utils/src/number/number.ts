/**
 * Clamp a value between min and max (inclusive).
 *
 * @internal
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Convert a value within a range to a clamped percentage (0–100).
 *
 * @param value - Value to convert.
 * @param min - Start of the range.
 * @param max - End of the range.
 * @internal
 */
export function toPercent(value: number, min: number, max: number): number {
  const range = max - min;
  if (!Number.isFinite(range) || range <= 0) return 0;

  return clamp(((value - min) / range) * 100, 0, 100);
}

/**
 * Snap a value to the nearest step, offset from min.
 *
 * @internal
 */
export function roundToStep(value: number, step: number, min: number): number {
  const nearest = Math.round((value - min) / step) * step + min;
  const dot = `${step}`.indexOf('.');

  return dot === -1 ? nearest : Number(nearest.toFixed(`${step}`.length - dot - 1));
}

/**
 * Format a number with at most `digits` decimals and no trailing zeros, such as `2.5` rather than `2.50`.
 *
 * @internal
 */
export function formatDecimal(value: number, digits: number): string {
  return String(Number(value.toFixed(digits)));
}

/**
 * Format bits per second in megabits, or in kilobits below one megabit, such as `2.5 Mbps` or `800 kbps`.
 *
 * @param digits - Most decimals to show in megabits.
 * @internal
 */
export function formatBitrate(bitsPerSecond: number, digits = 1): string {
  if (bitsPerSecond >= 1e6) return `${formatDecimal(bitsPerSecond / 1e6, digits)} Mbps`;

  return `${Math.round(bitsPerSecond / 1e3)} kbps`;
}

/**
 * Format a byte count in the largest unit that keeps it at one or more, up to gigabytes, such as `12.3 MB`.
 *
 * @internal
 */
export function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${formatDecimal(bytes / 1e9, 2)} GB`;

  if (bytes >= 1e6) return `${formatDecimal(bytes / 1e6, 1)} MB`;

  return `${Math.round(bytes / 1e3)} KB`;
}
