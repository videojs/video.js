/**
 * The roles an element can take as an item in a menu.
 *
 * @internal
 */
export type MenuItemRole = 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';

/** @internal */
export function isMenuItemRole(role: string | null | undefined): role is MenuItemRole {
  return role === 'menuitem' || role === 'menuitemcheckbox' || role === 'menuitemradio';
}

/**
 * What an element an author places in a menu, such as a player button or a link, is missing for assistive technology: a
 * menu item role, a checked state to go with a checkbox or radio role, and an accessible name.
 *
 * @internal
 */
export function getMenuItemAccessibilityIssues(element: Element): string[] {
  const issues: string[] = [];
  const kind = element.localName === 'a' ? 'link' : 'button';
  const role = element.getAttribute('role');

  if (!isMenuItemRole(role)) {
    issues.push(
      `A ${kind} in a menu needs role="menuitem", or role="menuitemcheckbox" for a toggle, found ${
        role ? `role="${role}"` : 'no role'
      }.`
    );
  } else if (role !== 'menuitem' && !element.hasAttribute('aria-checked')) {
    issues.push(`role="${role}" needs a checked state this ${kind} doesn't have. Use role="menuitem".`);
  }

  if (!element.textContent?.trim() && !element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby')) {
    issues.push(`A ${kind} in a menu needs an accessible name: give it text content or \`aria-label\`.`);
  }

  return issues;
}
