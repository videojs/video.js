import type { MenuAction, MenuActionItemState } from '../../../core/ui/menu/action-item';
import { getMediaToggleState, MEDIA_INPUT_ACTION_OVERRIDES } from '../../media-actions';
import type { AnyPlayerStore } from '../../player';

/**
 * Derive an action item's state from the player store state. A player without the action's feature reports it
 * `unsupported`.
 *
 * @internal
 */
export function getMenuActionItemState(action: MenuAction, state: object, disabled = false): MenuActionItemState {
  return { action, ...getMediaToggleState(action, state), disabled };
}

/**
 * Run a menu action against the player store, the same way a hotkey or gesture runs it.
 *
 * @internal
 */
export function runMenuAction(action: MenuAction, store: AnyPlayerStore): void {
  MEDIA_INPUT_ACTION_OVERRIDES[action]({ store });
}
