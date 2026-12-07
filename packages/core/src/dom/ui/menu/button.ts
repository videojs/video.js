import { isMenuItemRole } from './accessibility';

/**
 * The attributes a player button adds when its author gives it a menu item role: a checkbox or radio item reports the
 * state the button toggles as `aria-checked`. Returns nothing for any other role.
 *
 * @internal
 */
export function getMenuItemRoleAttrs(role: string | null | undefined, checked: boolean | undefined) {
  if (!isMenuItemRole(role)) return undefined;

  return { 'aria-checked': role === 'menuitem' ? undefined : String(Boolean(checked)) };
}
