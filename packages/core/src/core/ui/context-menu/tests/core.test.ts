import { describe, expect, it } from 'vite-plus/test';

import { ContextMenuCore } from '../core';

describe('ContextMenuCore', () => {
  it('reports no side or alignment, since the menu opens at a point', () => {
    const core = new ContextMenuCore();

    core.setInput({ active: true, status: 'idle', isSubmenu: false });

    expect(core.getState()).toMatchObject({ open: true, side: undefined, align: undefined, isSubmenu: false });
  });
});
