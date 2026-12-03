'use client';

import type { MenuLinkItemProps as CoreMenuLinkItemProps, MenuState } from '@videojs/core';
import { completeMenuItemSelection } from '@videojs/core/dom';
import { forwardRef, useCallback, useEffect, useRef } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { useMenuContext } from './context';

/** @internal */
export interface MenuLinkItemProps
  extends Omit<UIComponentProps<'a', MenuState>, keyof CoreMenuLinkItemProps>, CoreMenuLinkItemProps {}

/**
 * A menu item that navigates to a URL. Renders an `<a>` with `role="menuitem"`.
 *
 * @internal
 */
export const MenuLinkItem = forwardRef<HTMLAnchorElement, MenuLinkItemProps>(function MenuLinkItem(
  { render, className, style, disabled, onClick, ...elementProps },
  forwardedRef
) {
  const { menu, state } = useMenuContext();
  const elementRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    return menu.registerItem(element);
  }, [menu]);

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (disabled) {
        event.preventDefault();
        return;
      }

      onClick?.(event);

      if (!event.defaultPrevented) completeMenuItemSelection(menu);
    },
    [disabled, menu, onClick]
  );

  const handlePointerEnter = useCallback(() => {
    const element = elementRef.current;
    if (!element || disabled) return;

    menu.highlight(element, { focus: false, pointer: true });
  }, [menu, disabled]);

  return renderElement(
    'a',
    { render, className, style },
    {
      state,
      ref: [forwardedRef, elementRef],
      props: [
        {
          role: 'menuitem' as const,
          'aria-disabled': disabled ? true : undefined,
          onClick: handleClick,
          onPointerEnter: handlePointerEnter,
        },
        elementProps,
      ],
    }
  );
});

/** @internal */
export namespace MenuLinkItem {
  export type Props = MenuLinkItemProps;
  export type State = MenuState;
}
