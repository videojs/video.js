'use client';

import {
  type ContextMenuActionItemProps as CoreContextMenuActionItemProps,
  ContextMenuActionItemDataAttrs,
  type ContextMenuActionItemState,
  getContextMenuActionItemAttrs,
} from '@videojs/core';
import {
  type AnyPlayerStore,
  completeMenuItemSelection,
  getContextMenuActionItemState,
  runContextMenuAction,
} from '@videojs/core/dom';
import { forwardRef, useCallback, useEffect, useRef } from 'react';

import { useOptionalPlayer } from '../../player/context';
import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { useMenuContext } from '../menu/context';

/** @internal */
export interface ContextMenuActionItemProps
  extends UIComponentProps<'div', ContextMenuActionItemState>, CoreContextMenuActionItemProps {}

/**
 * Menu item that runs a player action, such as `toggleMuted`, and reflects its state. Play/pause renders
 * `role="menuitem"`; every other action renders `role="menuitemcheckbox"` and leaves the menu open when activated.
 *
 * @internal
 */
export const ContextMenuActionItem = forwardRef<HTMLDivElement, ContextMenuActionItemProps>(
  function ContextMenuActionItem(
    { render, className, style, action, disabled = false, onClick, ...elementProps },
    forwardedRef
  ) {
    const { menu } = useMenuContext();
    const store = useOptionalPlayer() as AnyPlayerStore | undefined;
    const state = useOptionalPlayer((playerState) => getContextMenuActionItemState(action, playerState, disabled)) ?? {
      action,
      active: false,
      availability: 'unsupported' as const,
      disabled,
    };
    const elementRef = useRef<HTMLDivElement>(null);
    const attrs = getContextMenuActionItemAttrs(state);
    const inactive = attrs['aria-disabled'] === 'true';

    useEffect(() => {
      const element = elementRef.current;
      if (!element) return;

      return menu.registerItem(element);
    }, [menu]);

    const handleClick = useCallback(
      (event: React.MouseEvent<HTMLDivElement>) => {
        if (inactive || !store) return;

        onClick?.(event);

        if (event.defaultPrevented) return;

        runContextMenuAction(action, store);

        // Checkbox items stay open so the result shows; play/pause is a command, so it completes the menu.
        if (action === 'togglePaused') completeMenuItemSelection(menu);
      },
      [action, inactive, menu, onClick, store]
    );

    const handlePointerEnter = useCallback(() => {
      const element = elementRef.current;
      if (!element || inactive) return;

      menu.highlight(element, { focus: false, pointer: true });
    }, [inactive, menu]);

    return renderElement(
      'div',
      { render, className, style },
      {
        state,
        stateAttrMap: ContextMenuActionItemDataAttrs,
        ref: [forwardedRef, elementRef],
        props: [{ ...attrs, onClick: handleClick, onPointerEnter: handlePointerEnter }, elementProps],
      }
    );
  }
);

/** @internal */
export namespace ContextMenuActionItem {
  export type Props = ContextMenuActionItemProps;
  export type State = ContextMenuActionItemState;
}
