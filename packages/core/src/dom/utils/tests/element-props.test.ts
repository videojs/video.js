import { describe, expect, it, vi } from 'vite-plus/test';

import { applyElementProps } from '../element-props';

describe('applyElementProps', () => {
  it('applies capture event handlers', () => {
    const parent = document.createElement('div');
    const child = document.createElement('div');
    const order: string[] = [];

    parent.append(child);
    applyElementProps(parent, { onKeyDownCapture: () => order.push('parent') });
    child.addEventListener('keydown', () => order.push('child'));
    child.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));

    expect(order).toEqual(['parent', 'child']);
  });

  it('applies pointer capture event handlers', () => {
    const element = document.createElement('div');
    let called = false;

    applyElementProps(element, { onLostPointerCapture: () => (called = true) });
    element.dispatchEvent(new PointerEvent('lostpointercapture'));

    expect(called).toBe(true);
  });

  it('writes only attributes whose value changes', () => {
    const element = document.createElement('div');

    applyElementProps(element, { role: 'img', 'aria-hidden': true, title: undefined });
    const setAttribute = vi.spyOn(element, 'setAttribute');
    const removeAttribute = vi.spyOn(element, 'removeAttribute');

    applyElementProps(element, { role: 'img', 'aria-hidden': true, title: undefined });
    expect(setAttribute).not.toHaveBeenCalled();
    expect(removeAttribute).not.toHaveBeenCalled();

    applyElementProps(element, { role: 'slider', 'aria-hidden': false, title: undefined });
    expect(element.getAttribute('role')).toBe('slider');
    expect(element.hasAttribute('aria-hidden')).toBe(false);
    expect(setAttribute).toHaveBeenCalledOnce();
    expect(removeAttribute).toHaveBeenCalledOnce();
  });
});
