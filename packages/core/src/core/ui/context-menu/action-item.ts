import type { StateAttrMap } from '../types';

/**
 * A player action a context menu item can run and reflect.
 *
 * @internal
 */
export type ContextMenuAction =
  | 'togglePaused'
  | 'toggleMuted'
  | 'toggleLoop'
  | 'toggleSubtitles'
  | 'togglePictureInPicture'
  | 'toggleFullscreen';

/** @internal */
export interface ContextMenuActionItemProps {
  /** The player action the item runs when selected. */
  action: ContextMenuAction;
  /** Whether the item is disabled. */
  disabled?: boolean | undefined;
}

/** @internal */
export interface ContextMenuActionItemState {
  /** The player action the item runs. */
  action: ContextMenuAction;
  /**
   * Whether the state the action toggles is on: playing, muted, looping, showing captions, in picture-in-picture, or
   * fullscreen.
   */
  active: boolean;
  /**
   * Whether the player can run the action right now. `unsupported` when the player lacks the feature the action needs;
   * keyboard navigation skips the item unless it is `available`.
   */
  availability: 'available' | 'unavailable' | 'unsupported';
  /** Whether the item is disabled. */
  disabled: boolean;
}

/**
 * Data attributes set on context menu action items.
 *
 * @parts action-item
 * @internal
 */
export const ContextMenuActionItemDataAttrs = {
  /** The action the item runs. */
  action: 'data-action',
  /**
   * Present when the toggled state is on: playing (or waiting to autoplay), muted, looping, showing captions, in
   * picture-in-picture, or fullscreen.
   */
  active: 'data-active',
  /** Whether the action can run: `available`, `unavailable`, or `unsupported`. Hide items that aren't `available`. */
  availability: 'data-availability',
  /** Present when the item is disabled. */
  disabled: 'data-disabled',
} as const satisfies StateAttrMap<ContextMenuActionItemState>;

/**
 * Play/pause reads as a command, so it stays a plain item; every other action is a checkbox reporting its state.
 *
 * @internal
 */
export function getContextMenuActionItemAttrs(state: ContextMenuActionItemState) {
  const checkable = state.action !== 'togglePaused';

  return {
    role: checkable ? ('menuitemcheckbox' as const) : ('menuitem' as const),
    'aria-checked': checkable ? String(state.active) : undefined,
    'aria-disabled': state.disabled || state.availability !== 'available' ? 'true' : undefined,
  };
}
