import type { HyperFramesTimeline } from '@videojs/react/media/hyperframes-video';

/**
 * Entrance motions an element opts into with `data-enter`. `data-at` delays it (seconds from its clip's start) and
 * `data-dur` sets its length.
 */
const ENTRANCES = {
  fade: [{ opacity: 0 }, { opacity: 1 }],
  rise: [
    { opacity: 0, transform: 'translateY(80px)' },
    { opacity: 1, transform: 'none' },
  ],
  drop: [
    { opacity: 0, transform: 'translateY(-80px)' },
    { opacity: 1, transform: 'none' },
  ],
  pop: [
    { opacity: 0, transform: 'scale(0.4)' },
    { opacity: 1, transform: 'scale(1.06)', offset: 0.7 },
    { opacity: 1, transform: 'scale(1)' },
  ],
  slide: [
    { opacity: 0, transform: 'translateX(160px)' },
    { opacity: 1, transform: 'none' },
  ],
  'grow-x': [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
  'grow-y': [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
  spin: [
    { opacity: 0, transform: 'rotate(-90deg) scale(0.5)' },
    { opacity: 1, transform: 'none' },
  ],
  // Slow motion across a whole clip, for backgrounds that should never sit still.
  drift: [{ transform: 'translate(-3%, 2%) rotate(-4deg)' }, { transform: 'translate(3%, -2%) rotate(4deg)' }],
} satisfies Record<string, Keyframe[]>;

/** An entrance motion `data-enter` can name. */
export type Entrance = keyof typeof ENTRANCES;

function isEntrance(kind: string | undefined): kind is Entrance {
  return kind !== undefined && Object.hasOwn(ENTRANCES, kind);
}

const DEFAULT_DURATION = 0.7;
const EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

function readSeconds(element: HTMLElement, name: string, fallback: number): number {
  const value = Number(element.dataset[name]);

  return Number.isFinite(value) ? value : fallback;
}

/** When an element's motion starts: its clip's `data-start` plus its own `data-at`. */
function startOf(element: HTMLElement): number {
  const clip = element.closest<HTMLElement>('[data-start]');

  return readSeconds(clip ?? element, 'start', 0) + readSeconds(element, 'at', 0);
}

function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

interface CountRange {
  start: number;
  duration: number;
  from: number;
  to: number;
  decimals: number;
}

interface Counter extends CountRange {
  element: HTMLElement;
}

// Building a formatter is far slower than using one, and the runtime seeks every counter on every frame.
const formatters = new Map<number, Intl.NumberFormat>();

function formatterFor(decimals: number): Intl.NumberFormat {
  let formatter = formatters.get(decimals);

  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    formatters.set(decimals, formatter);
  }

  return formatter;
}

/**
 * The number a counter shows at `time`, formatted with grouping. Counters ease out from `data-count-from` (default 0)
 * to `data-count-to`.
 */
export function formatCount(counter: CountRange, time: number): string {
  const progress = counter.duration > 0 ? Math.min(1, Math.max(0, (time - counter.start) / counter.duration)) : 1;
  const value = counter.from + (counter.to - counter.from) * easeOut(progress);

  return formatterFor(counter.decimals).format(value);
}

/**
 * Copy the page's `@font-face` rules into the composition's document, which doesn't inherit the page's styles. URLs are
 * resolved against each stylesheet so they keep working from inside the frame.
 */
export function adoptFonts(from: Document, to: Document): void {
  const rules: string[] = [];

  for (const sheet of from.styleSheets) {
    let cssRules: CSSRuleList;

    try {
      cssRules = sheet.cssRules;
    } catch {
      continue; // A cross-origin stylesheet can't be read.
    }

    const base = sheet.href ?? from.baseURI;

    for (const rule of cssRules) {
      if (!(rule instanceof CSSFontFaceRule)) continue;

      rules.push(
        rule.cssText.replace(/url\((['"]?)([^'")]+)\1\)/g, (match, quote: string, url: string) =>
          url.startsWith('data:') ? match : `url(${quote}${new URL(url, base).href}${quote})`
        )
      );
    }
  }

  if (rules.length === 0) return;

  const style = to.createElement('style');

  style.textContent = rules.join('\n');
  to.head.append(style);
}

/**
 * A seekable timeline for the composition, built from the markup: Web Animations for every `data-enter` element and a
 * counter for every `data-count-to` element. The HyperFrames runtime pauses it and seeks it to the playhead each frame,
 * so it never runs on its own clock.
 */
export function createWrappedTimeline(root: HTMLElement, duration: number): HyperFramesTimeline {
  const animations: Animation[] = [];
  const counters: Counter[] = [];

  for (const element of root.querySelectorAll<HTMLElement>('[data-enter]')) {
    const kind = element.dataset.enter;
    if (!isEntrance(kind)) continue;

    const drifting = kind === 'drift';
    const clip = element.closest<HTMLElement>('[data-start]');
    const length = drifting
      ? readSeconds(clip ?? element, 'duration', duration)
      : readSeconds(element, 'dur', DEFAULT_DURATION);
    const animation = element.animate(ENTRANCES[kind], {
      delay: startOf(element) * 1000,
      duration: length * 1000,
      easing: drifting ? 'ease-in-out' : EASING,
      fill: 'both',
    });

    animation.pause();
    animations.push(animation);
  }

  for (const element of root.querySelectorAll<HTMLElement>('[data-count-to]')) {
    counters.push({
      element,
      start: startOf(element),
      duration: readSeconds(element, 'dur', 1.4),
      from: readSeconds(element, 'countFrom', 0),
      to: readSeconds(element, 'countTo', 0),
      decimals: readSeconds(element, 'decimals', 0),
    });
  }

  let current = 0;

  // Called with no time, it returns the playhead, as GSAP's does: the runtime reads it that way when the composition has
  // audio or video clips.
  const seek = (time?: number) => {
    if (time === undefined) return current;

    current = time;

    for (const animation of animations) animation.currentTime = time * 1000;

    for (const counter of counters) {
      const text = formatCount(counter, time);

      // Most counters sit at their start or end value; skip the DOM write when the text hasn't changed.
      if (counter.element.textContent !== text) counter.element.textContent = text;
    }

    return current;
  };

  seek(0);

  return {
    duration: () => duration,
    seek,
    pause: () => {
      for (const animation of animations) animation.pause();
    },
  };
}
