import { describe, expect, it } from 'vite-plus/test';

import { getMenuItemRoleAttrs } from '../button';

describe('getMenuItemRoleAttrs', () => {
  it('reports the checked state on a checkbox item', () => {
    expect(getMenuItemRoleAttrs('menuitemcheckbox', true)).toEqual({ 'aria-checked': 'true' });
    expect(getMenuItemRoleAttrs('menuitemcheckbox', undefined)).toEqual({ 'aria-checked': 'false' });
  });

  it('reports a partly on state as mixed', () => {
    expect(getMenuItemRoleAttrs('menuitemcheckbox', 'mixed')).toEqual({ 'aria-checked': 'mixed' });
  });

  it('leaves a plain item unchecked', () => {
    expect(getMenuItemRoleAttrs('menuitem', true)).toEqual({ 'aria-checked': undefined });
  });

  it('adds nothing outside a menu item role', () => {
    expect(getMenuItemRoleAttrs(null, true)).toBeUndefined();
    expect(getMenuItemRoleAttrs('button', true)).toBeUndefined();
  });
});
