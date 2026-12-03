import type { MenuProps, MenuState } from '../menu/core';
import { MenuCore } from '../menu/core';

/** @internal */
export interface ContextMenuProps extends Omit<MenuProps, 'side' | 'align' | 'boundary'> {
  /** Leave the browser's own context menu in place instead of opening this one. */
  disabled?: boolean | undefined;
}

/**
 * Context menu state. It matches menu state, but `side` and `align` are always `undefined`.
 *
 * @internal
 */
export type ContextMenuState = MenuState;

/**
 * Menu logic for a popup that opens at the pointer instead of beside a trigger, so its state has no side or alignment.
 *
 * @internal
 */
export class ContextMenuCore extends MenuCore {
  override getState(): ContextMenuState {
    return { ...super.getState(), side: undefined, align: undefined };
  }
}

/** @internal */
export namespace ContextMenuCore {
  export type Props = ContextMenuProps;
  export type State = ContextMenuState;
}
