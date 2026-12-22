import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { createDeferredStyles } from '../deferred-styles';

let visible = true;

beforeEach(() => {
  vi.useFakeTimers();
  visible = true;
});

afterEach(() => {
  vi.useRealTimers();
});

function createElement(): HTMLElement {
  const element = document.createElement('div');

  element.checkVisibility = () => visible;
  return element;
}

describe('createDeferredStyles', () => {
  it('applies styles, transitioning as usual', () => {
    const element = createElement();
    const styles = createDeferredStyles(element, vi.fn());
    const setProperty = vi.spyOn(element.style, 'setProperty');

    styles.apply({ '--fill': '50%' });

    expect(element.style.getPropertyValue('--fill')).toBe('50%');
    expect(setProperty).not.toHaveBeenCalledWith('transition', 'none', 'important');
  });

  it('defers styles without writing them and calls onVisible once the element shows', () => {
    const element = createElement();
    const onVisible = vi.fn();
    const styles = createDeferredStyles(element, onVisible);

    visible = false;
    styles.defer({ '--fill': '50%' });
    expect(element.style.getPropertyValue('--fill')).toBe('');

    visible = true;
    vi.advanceTimersByTime(250);
    expect(onVisible).toHaveBeenCalledOnce();
  });

  it('jumps to the latest styles after a deferral instead of transitioning', () => {
    const element = createElement();
    const styles = createDeferredStyles(element, vi.fn());
    const setProperty = vi.spyOn(element.style, 'setProperty');

    styles.defer({ '--fill': '50%' });
    styles.apply({ '--fill': '60%' });
    styles.apply({ '--fill': '70%' });

    expect(element.style.getPropertyValue('--fill')).toBe('70%');
    expect(setProperty.mock.calls.filter(([property]) => property === 'transition')).toHaveLength(1);
  });

  it('ignores a deferral that changes nothing', () => {
    const element = createElement();
    const onVisible = vi.fn();
    const styles = createDeferredStyles(element, onVisible);

    styles.apply({ '--fill': '50%' });
    visible = false;
    styles.defer({ '--fill': '50%' });
    visible = true;
    vi.advanceTimersByTime(1000);

    expect(onVisible).not.toHaveBeenCalled();
  });
});
