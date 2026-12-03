import { describe, expect, it } from 'vite-plus/test';

import { getContextMenuActionItemAttrs } from '../action-item';
import { ContextMenuCore } from '../core';

describe('ContextMenuCore', () => {
  it('reports no side or alignment, since the menu opens at a point', () => {
    const core = new ContextMenuCore();

    core.setInput({ active: true, status: 'idle', isSubmenu: false });

    expect(core.getState()).toMatchObject({ open: true, side: undefined, align: undefined, isSubmenu: false });
  });
});

describe('getContextMenuActionItemAttrs', () => {
  it('renders play/pause as a plain menu item', () => {
    expect(
      getContextMenuActionItemAttrs({
        action: 'togglePaused',
        active: true,
        availability: 'available',
        disabled: false,
      })
    ).toEqual({ role: 'menuitem', 'aria-checked': undefined, 'aria-disabled': undefined });
  });

  it('renders toggles as checkbox items reporting their state', () => {
    expect(
      getContextMenuActionItemAttrs({ action: 'toggleLoop', active: true, availability: 'available', disabled: false })
    ).toEqual({ role: 'menuitemcheckbox', 'aria-checked': 'true', 'aria-disabled': undefined });
  });

  it('disables an item the player cannot run', () => {
    expect(
      getContextMenuActionItemAttrs({
        action: 'toggleSubtitles',
        active: false,
        availability: 'unavailable',
        disabled: false,
      })['aria-disabled']
    ).toBe('true');
  });
});
