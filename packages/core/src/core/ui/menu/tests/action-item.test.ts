import { describe, expect, it } from 'vite-plus/test';

import { getMenuActionItemAttrs } from '../action-item';

describe('getMenuActionItemAttrs', () => {
  it('renders play/pause as a plain menu item', () => {
    expect(
      getMenuActionItemAttrs({
        action: 'togglePaused',
        active: true,
        availability: 'available',
        disabled: false,
      })
    ).toEqual({ role: 'menuitem', 'aria-checked': undefined, 'aria-disabled': undefined });
  });

  it('renders toggles as checkbox items reporting their state', () => {
    expect(
      getMenuActionItemAttrs({ action: 'toggleLoop', active: true, availability: 'available', disabled: false })
    ).toEqual({ role: 'menuitemcheckbox', 'aria-checked': 'true', 'aria-disabled': undefined });
  });

  it('disables an item the player cannot run', () => {
    expect(
      getMenuActionItemAttrs({
        action: 'toggleSubtitles',
        active: false,
        availability: 'unavailable',
        disabled: false,
      })['aria-disabled']
    ).toBe('true');
  });
});
