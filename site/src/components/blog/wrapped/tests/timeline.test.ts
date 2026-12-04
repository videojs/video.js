import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createWrappedTimeline, formatCount } from '../timeline';

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate');
});

function stubAnimate() {
  const animations: {
    keyframes: Keyframe[];
    options: KeyframeAnimationOptions;
    animation: Pick<Animation, 'currentTime' | 'pause'>;
  }[] = [];

  // jsdom has no Web Animations; a paused stand-in records how each entrance was scheduled.
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value(keyframes: Keyframe[], options: KeyframeAnimationOptions) {
      const animation: Pick<Animation, 'currentTime' | 'pause'> = { currentTime: null, pause: vi.fn() };

      animations.push({ keyframes, options, animation });
      return animation;
    },
  });

  return animations;
}

describe('formatCount', () => {
  const counter = { start: 10, duration: 2, from: 0, to: 1701, decimals: 0 };

  it('holds the start value before the counter begins and the end value after it finishes', () => {
    expect(formatCount(counter, 0)).toBe('0');
    expect(formatCount(counter, 12)).toBe('1,701');
    expect(formatCount(counter, 90)).toBe('1,701');
  });

  it('keeps the requested decimals while counting', () => {
    expect(formatCount({ ...counter, to: 4.9, decimals: 1 }, 30)).toBe('4.9');
  });
});

describe('createWrappedTimeline', () => {
  it('schedules entrances from their clip start and seeks every animation and counter together', () => {
    const animations = stubAnimate();
    const root = document.createElement('div');

    root.innerHTML = `
      <section data-start="6" data-duration="7">
        <p data-enter="rise" data-at="0.5" data-dur="1">Title</p>
        <p data-count-to="1701" data-at="1" data-dur="2">0</p>
      </section>`;

    const timeline = createWrappedTimeline(root, 13);
    const counter = root.querySelector('[data-count-to]')!;

    expect(timeline.duration()).toBe(13);
    expect(animations).toHaveLength(1);
    expect(animations[0]!.options).toMatchObject({ delay: 6500, duration: 1000, fill: 'both' });
    expect(counter.textContent).toBe('0');

    timeline.seek(10);

    expect(animations[0]!.animation.currentTime).toBe(10000);
    expect(counter.textContent).toBe('1,701');
  });
});
