import { describe, expect, it } from 'vite-plus/test';

import { getMenuItemAccessibilityIssues } from '../accessibility';

function createElement(tag: 'button' | 'a', attrs: Record<string, string> = {}, text = 'Loop'): HTMLElement {
  const element = document.createElement(tag);

  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);

  element.textContent = text;

  return element;
}

describe('getMenuItemAccessibilityIssues', () => {
  it('accepts a named element with a menu item role', () => {
    expect(getMenuItemAccessibilityIssues(createElement('button', { role: 'menuitem' }))).toEqual([]);
    expect(
      getMenuItemAccessibilityIssues(createElement('button', { role: 'menuitemcheckbox', 'aria-checked': 'false' }))
    ).toEqual([]);
    expect(getMenuItemAccessibilityIssues(createElement('a', { role: 'menuitem' }))).toEqual([]);
  });

  it('flags a missing role', () => {
    expect(getMenuItemAccessibilityIssues(createElement('a'))).toEqual([
      'A link in a menu needs role="menuitem", or role="menuitemcheckbox" for a toggle, found no role.',
    ]);
    expect(getMenuItemAccessibilityIssues(createElement('button', { role: 'button' }))).toEqual([
      'A button in a menu needs role="menuitem", or role="menuitemcheckbox" for a toggle, found role="button".',
    ]);
  });

  it('flags a checkbox role on an element without a checked state', () => {
    expect(getMenuItemAccessibilityIssues(createElement('button', { role: 'menuitemcheckbox' }))).toEqual([
      'role="menuitemcheckbox" needs a checked state this button doesn\'t have. Use role="menuitem".',
    ]);
  });

  it('flags a missing accessible name', () => {
    expect(getMenuItemAccessibilityIssues(createElement('button', { role: 'menuitem' }, ''))).toHaveLength(1);
    expect(
      getMenuItemAccessibilityIssues(createElement('button', { role: 'menuitem', 'aria-label': 'Play' }, ''))
    ).toEqual([]);
  });
});
