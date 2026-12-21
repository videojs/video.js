import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { watchVisibility } from '../visibility';

let intersect: (isIntersecting: boolean) => void;
let hidden = false;
let visible = true;

beforeEach(() => {
  vi.useFakeTimers();
  hidden = false;
  visible = true;
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
        intersect = (isIntersecting) => callback([{ isIntersecting }]);
      }
      observe() {}
      disconnect() {}
    }
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function createElement(): HTMLElement {
  const element = document.createElement('div');

  element.checkVisibility = () => visible;
  return element;
}

describe('watchVisibility', () => {
  it('is visible only when the page is visible, the element is on screen, and nothing hides it', () => {
    const watcher = watchVisibility(createElement(), vi.fn());

    expect(watcher.isVisible()).toBe(true);

    hidden = true;
    expect(watcher.isVisible()).toBe(false);

    hidden = false;
    intersect(false);
    expect(watcher.isVisible()).toBe(false);

    intersect(true);
    visible = false;
    expect(watcher.isVisible()).toBe(false);
  });

  it('notifies when the page visibility or the intersection changes', () => {
    const onChange = vi.fn();

    watchVisibility(createElement(), onChange);
    document.dispatchEvent(new Event('visibilitychange'));
    intersect(false);

    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('polls a transparent element until it shows', () => {
    const onChange = vi.fn();
    const watcher = watchVisibility(createElement(), onChange);

    visible = false;
    watcher.waitUntilVisible();
    vi.advanceTimersByTime(1000);
    expect(onChange).not.toHaveBeenCalled();

    visible = true;
    vi.advanceTimersByTime(250);
    expect(onChange).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(1000);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('polls at the given interval', () => {
    const onChange = vi.fn();
    const watcher = watchVisibility(createElement(), onChange, { interval: 1000 });

    visible = false;
    watcher.waitUntilVisible();
    visible = true;
    vi.advanceTimersByTime(999);
    expect(onChange).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('waits for events instead of polling while the page is hidden or the element is off screen', () => {
    const onChange = vi.fn();
    const watcher = watchVisibility(createElement(), onChange);

    hidden = true;
    watcher.waitUntilVisible();
    hidden = false;
    vi.advanceTimersByTime(1000);

    expect(onChange).not.toHaveBeenCalled();
  });

  it('stops notifying once destroyed', () => {
    const onChange = vi.fn();
    const watcher = watchVisibility(createElement(), onChange);

    visible = false;
    watcher.waitUntilVisible();
    watcher.destroy();
    visible = true;
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(1000);

    expect(onChange).not.toHaveBeenCalled();
  });
});
