import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import StoryPlayer from '../StoryPlayer';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private callback: IntersectionObserverCallback) {}

      observe() {
        // SAFETY: the player only reads `isIntersecting` and never touches the observer argument.
        this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
      }

      disconnect() {}
    }
  );
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  vi.stubGlobal('CSS', { supports: () => true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * Render the player in a story section. The callout loop places the breakdown's callouts on every frame, which is slow
 * under jsdom and fake timers; only tests about the breakdown need it, so the rest skip its frames while the wipe's own
 * glide still runs.
 */
function renderStory({ callouts = false } = {}) {
  if (!callouts) {
    const frame = globalThis.requestAnimationFrame;

    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      callback.name === 'place' ? 0 : frame(callback)
    );
  }

  const section = document.createElement('section');

  section.setAttribute('data-story', '');
  document.body.append(section);

  const result = render(<StoryPlayer poster="poster.webp" />, { container: section });
  const stage = result.container.querySelector<HTMLElement>('.story-looks')!;

  Object.defineProperty(stage, 'clientWidth', { configurable: true, value: 1000 });
  return { ...result, section, stage };
}

/** Where the wipe stands, in looks. */
function wipe(stage: HTMLElement) {
  return Number(stage.style.getPropertyValue('--wipe'));
}

/** Swipe on a trackpad: one wheel event per frame. */
function swipe(target: HTMLElement, deltas: number[]) {
  for (const deltaX of deltas) {
    fireEvent.wheel(target, { deltaX, deltaY: 0 });
  }
}

/** Long enough for any settle to land. */
const SETTLED_MS = 1500;

describe('StoryPlayer', () => {
  it('drives every look from one shared video', () => {
    const { container } = renderStory();

    expect(container.querySelectorAll('video')).toHaveLength(1);
    expect(container.querySelectorAll('.story-page')).toHaveLength(7);
  });

  it('shows only the selected look and its neighbour while wiping', () => {
    const { stage } = renderStory();
    const visible = () =>
      [...stage.querySelectorAll<HTMLElement>('.story-page:not([hidden])')].map((page) => page.dataset.look);

    expect(visible()).toEqual(['default']);

    swipe(stage, [250]);
    expect(visible()).toEqual(['default', 'audio']);

    swipe(stage, [1500]);
    expect(visible()).toEqual(['audio', 'background']);

    act(() => vi.advanceTimersByTime(SETTLED_MS));
    expect(visible()).toEqual(['background']);
  });

  it('applies the SVG blur to the decorative reflection', () => {
    const { container } = renderStory();
    const canvas = container.querySelector('canvas')!;
    const filter = container.querySelector('filter[id]')!;

    expect(canvas.style.filter).toContain(`#${filter.id}`);
    expect(canvas.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('reflects a seek before playback and catches up when the video returns from the audio preset', () => {
    const { container } = renderStory();
    const video = container.querySelector('video')!;
    const canvas = container.querySelector('canvas')!;
    const frames: number[] = [];
    const drawImage = (source: HTMLVideoElement) => frames.push(source.currentTime);

    Object.defineProperty(canvas, 'getContext', { value: () => ({ drawImage }) });
    Object.defineProperty(video, 'readyState', { value: video.HAVE_CURRENT_DATA });

    fireEvent.loadedData(video);
    expect(frames).toEqual([]);

    video.currentTime = 5;
    fireEvent.seeked(video);
    expect(frames).toEqual([5]);

    fireEvent.click(screen.getByRole('button', { name: 'Audio preset' }));
    act(() => vi.advanceTimersByTime(SETTLED_MS));

    video.currentTime = 10;
    fireEvent.seeked(video);
    expect(frames).toEqual([5]);

    fireEvent.click(screen.getByRole('button', { name: 'Default skin' }));
    act(() => vi.advanceTimersByTime(SETTLED_MS));
    expect(frames).toEqual([5, 10]);
  });

  it('leaves only the look in view available to assistive technology', () => {
    const { container } = renderStory();
    const pages = () => [...container.querySelectorAll<HTMLElement>('.story-page')];

    // jsdom reflects the attribute but does not implement the inert property.
    expect(pages().filter((page) => !page.hasAttribute('inert'))).toEqual([pages()[0]]);

    fireEvent.click(screen.getByRole('button', { name: 'Background preset' }));
    act(() => vi.advanceTimersByTime(SETTLED_MS));

    expect(pages().filter((page) => !page.hasAttribute('inert'))).toEqual([pages()[2]]);
    expect(screen.getByRole('button', { name: 'Background preset', pressed: true })).toBeTruthy();
  });

  it('follows the fingers anywhere on the hero, through several looks, without settling while they move', () => {
    const { section, stage } = renderStory();
    const intro = document.createElement('p');

    section.prepend(intro);

    expect(fireEvent.wheel(intro, { deltaX: 300, deltaY: 0 })).toBe(false);

    // Uneven movement that slows and speeds up, well past the next look.
    swipe(intro, [400, 350, 120, 80, 60, 40, 300]);

    expect(wipe(stage)).toBe(1.65);
    expect(screen.getByRole('button', { name: 'Background preset', pressed: true })).toBeTruthy();

    act(() => vi.advanceTimersByTime(100));

    expect(wipe(stage)).toBe(1.65);
  });

  it('settles on the nearer look when the fingers lift without inertia', () => {
    const { stage } = renderStory();

    swipe(stage, [1150]);
    act(() => vi.advanceTimersByTime(SETTLED_MS));
    expect(wipe(stage)).toBe(1);

    swipe(stage, [650]);
    act(() => vi.advanceTimersByTime(SETTLED_MS));
    expect(wipe(stage)).toBe(2);
  });

  it('lands where a release’s inertia would carry it, ignoring the rest of that inertia', () => {
    const { stage } = renderStory();

    // Uneven fingers, then inertia that settles the swipe once it has decayed steadily for four events; by then the
    // wipe is a third of the way, and the inertia would carry it past halfway.
    swipe(stage, [40, 60, 50, 55, 45, 40, 36]);

    const released = wipe(stage);

    expect(released).toBeCloseTo(0.326);

    // The rest of the inertia doesn't move the wipe; the settle does.
    swipe(stage, [28, 25, 22, 20, 18, 16, 14, 12]);
    expect(wipe(stage)).toBe(released);

    act(() => vi.advanceTimersByTime(SETTLED_MS));
    expect(wipe(stage)).toBe(1);
  });

  it('springs back when a release’s inertia would stop short of halfway', () => {
    const { stage } = renderStory();

    swipe(stage, [20, 20, 12, 10, 9, 8]);
    act(() => vi.advanceTimersByTime(SETTLED_MS));

    expect(wipe(stage)).toBe(0);
  });

  it('goes on to the next look when released a short way in, rather than back', () => {
    const { stage } = renderStory();

    // Uneven fingers, then a gentle inertia that would only carry it to about a third of the way.
    swipe(stage, [60, 90, 70, 95, 12, 11, 10, 9]);
    act(() => vi.advanceTimersByTime(SETTLED_MS));

    expect(wipe(stage)).toBe(1);
  });

  it('hands back to the fingers when they move again while it settles', () => {
    const { stage } = renderStory();

    // Fingers slowing in a way that passes for inertia, so it starts to settle...
    swipe(stage, [40, 36, 32, 29]);
    act(() => vi.advanceTimersByTime(50));

    const settling = wipe(stage);

    // ...until they push on, and the wipe follows them again.
    swipe(stage, [60]);

    expect(wipe(stage)).toBeCloseTo(settling + 0.06);
  });

  it('marks the player once the reader swipes, which stills the swipe hint', () => {
    const { container, stage } = renderStory();
    const player = container.querySelector('.story-player')!;

    expect(player.hasAttribute('data-interacted')).toBe(false);

    swipe(stage, [30]);

    expect(player.hasAttribute('data-interacted')).toBe(true);
  });

  it('leaves vertical scrolling on the hero to the page', () => {
    const { section, stage } = renderStory();
    const intro = document.createElement('p');

    section.prepend(intro);

    expect(fireEvent.wheel(intro, { deltaX: 5, deltaY: 80 })).toBe(true);
    expect(wipe(stage)).toBe(0);
  });

  it('wipes to a chosen look', () => {
    const { stage } = renderStory();

    fireEvent.click(screen.getByRole('button', { name: 'Neutral skin' }));
    act(() => vi.advanceTimersByTime(SETTLED_MS));

    expect(wipe(stage)).toBe(3);
  });

  it('lets the next click through after a mouse drag that ends off the player', () => {
    const { stage } = renderStory();
    const mouse = { pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse', clientY: 100 };

    fireEvent.pointerDown(stage, { ...mouse, clientX: 500 });
    fireEvent.pointerMove(window, { ...mouse, clientX: 300 });
    // Released over the page, so no click ends the drag.
    fireEvent.pointerUp(window, { ...mouse, clientX: 300 });
    act(() => vi.advanceTimersByTime(SETTLED_MS));

    fireEvent.click(screen.getByRole('button', { name: 'Neutral skin' }));
    act(() => vi.advanceTimersByTime(SETTLED_MS));

    expect(wipe(stage)).toBe(3);
  });

  it('advances to the next look on its own until the reader swipes', () => {
    const { stage } = renderStory();

    act(() => vi.advanceTimersByTime(5000 + SETTLED_MS));
    expect(wipe(stage)).toBe(1);

    swipe(stage, [30]);
    act(() => vi.advanceTimersByTime(8000));

    // The short swipe springs back to where it started, and the rotation never moves on again.
    expect(wipe(stage)).toBe(1);
  });

  it('hands over to the breakdown skin past the intro, and resets the looks behind it', () => {
    const { container, section, stage } = renderStory({ callouts: true });

    fireEvent.click(screen.getByRole('button', { name: 'Compat skin' }));
    act(() => vi.advanceTimersByTime(SETTLED_MS));
    expect(container.querySelector('.story-skin')).toBeNull();

    section.style.setProperty('--handover', '0.5');
    act(() => vi.advanceTimersByTime(50));

    expect(container.querySelector('.story-player')!.hasAttribute('data-exploded')).toBe(true);
    expect(container.querySelector('.story-skin')).not.toBeNull();
    expect(stage.hasAttribute('inert')).toBe(true);

    act(() => vi.advanceTimersByTime(300));
    expect(wipe(stage)).toBe(0);
  });

  it('walks keyboard focus through the speed menu and reads out each item while the menus are open', () => {
    const { container, section } = renderStory({ callouts: true });
    const readout = () => container.querySelector('.story-callout-readout')!.textContent;
    const pressed = () => container.querySelector('.story-callout-keys [data-pressed]')?.textContent;

    section.style.setProperty('--handover', '1');
    section.style.setProperty('--menus', '1');
    act(() => vi.advanceTimersByTime(50));

    expect(readout()).toBe('“1×, radio menu item, checked, 2 of 4”');
    expect(container.querySelector('.story-focus')!.textContent).toBe('1×');

    act(() => vi.advanceTimersByTime(1100));

    expect(readout()).toBe('“1.5×, radio menu item, not checked, 3 of 4”');
    expect(container.querySelector('.story-focus')!.textContent).toBe('1.5×');
    expect(pressed()).toBe('↓');
  });
});
