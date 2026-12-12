import { describe, expect, it, vi } from 'vite-plus/test';

import { applyElementProps } from '../../utils/element-props';
import { createButton } from '../button';

describe('createButton', () => {
  it.each([
    ['pointer', new MouseEvent('click', { bubbles: true, detail: 1 })],
    ['virtual', new MouseEvent('click', { bubbles: true, detail: 0 })],
    ['keyboard', new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' })],
    ['keyboard', new KeyboardEvent('keyup', { bubbles: true, key: ' ' })],
  ] as const)('reports %s activation', (source, event) => {
    const element = document.createElement('div');
    const onActivate = vi.fn();

    applyElementProps(element, createButton({ onActivate, isDisabled: () => false }));
    element.dispatchEvent(event);

    expect(onActivate).toHaveBeenCalledWith(event, source);
  });

  it('leaves a key that is already handled, such as by a menu', () => {
    const element = document.createElement('div');
    const parent = document.createElement('div');
    const onActivate = vi.fn();

    parent.append(element);
    applyElementProps(element, createButton({ onActivate, isDisabled: () => false }));
    parent.addEventListener('keydown', (event) => event.preventDefault(), { capture: true });
    parent.addEventListener('keyup', (event) => event.preventDefault(), { capture: true });
    element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter' }));
    element.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, cancelable: true, key: ' ' }));

    expect(onActivate).not.toHaveBeenCalled();

    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(onActivate).toHaveBeenCalledTimes(1);
  });
});
