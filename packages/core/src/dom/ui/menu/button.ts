import { isMenuItemRole } from './accessibility';

/**
 * The attributes a player button adds when its author gives it a menu item role: a checkbox or radio item reports the
 * state the button toggles as `aria-checked`, which can be `mixed`. Returns nothing for any other role.
 *
 * @internal
 */
export function getMenuItemRoleAttrs(role: string | null | undefined, checked: boolean | 'mixed' | undefined) {
  if (!isMenuItemRole(role)) return undefined;

  if (role === 'menuitem') return { 'aria-checked': undefined };

  return { 'aria-checked': checked === 'mixed' ? 'mixed' : String(Boolean(checked)) };
}
