'use client';

import { type ContextMenuState, MenuPopupDataAttrs } from '@videojs/core';
import { createMenuPopup } from '@videojs/core/dom';
import { forwardRef, useCallback, useLayoutEffect, useState } from 'react';

import { useOptionalContainer } from '../../player/context';
import type { UIComponentProps } from '../../utils/types';
import { useComposedRefs } from '../../utils/use-composed-refs';
import { useInstance } from '../../utils/use-instance';
import { renderElement } from '../../utils/use-render';
import { MenuPopupContextProvider, useMenuContext } from '../menu/context';
import { useContextMenuContext } from './context';

/** @internal */
export interface ContextMenuPopupProps extends UIComponentProps<'div', ContextMenuState> {
  /** Keep the popup mounted, hidden, and inert while closed. */
  keepMounted?: boolean;
}

/**
 * Menu surface placed at the pointer. Contains one or more sibling `ContextMenu.Content` pages.
 *
 * @internal
 */
export const ContextMenuPopup = forwardRef<HTMLDivElement, ContextMenuPopupProps>(function ContextMenuPopup(
  { render, className, style, onBlur, keepMounted = false, ...elementProps },
  forwardedRef
) {
  const contextMenu = useContextMenuContext();
  const { core, menu, state } = useMenuContext();
  const container = useOptionalContainer();
  const popup = useInstance(createMenuPopup);
  const [popupElement, setPopupElement] = useState<HTMLElement | null>(null);

  const setInternalElement = useCallback(
    (element: HTMLDivElement | null) => {
      menu.setPopupElement(element);
      popup.setElement(element);
      setPopupElement(element);

      // Outside a player container, the popup's parent receives the requests.
      if (element && !container) contextMenu.setTargetElement(element.parentElement);
    },
    [container, contextMenu, menu, popup]
  );
  const composedRef = useComposedRefs(forwardedRef, setInternalElement);

  useLayoutEffect(() => {
    if (!state.open || !popupElement) return;

    popup.sync();
    contextMenu.updatePosition();
  });

  const inactive = !state.open && state.status !== 'ending';
  // Outside a player container the popup's parent receives right-clicks, so it stays mounted to keep listening.
  if (inactive && !keepMounted && container) return null;

  const popupNode = renderElement(
    'div',
    { render, className, style },
    {
      state,
      stateAttrMap: MenuPopupDataAttrs,
      ref: composedRef,
      props: [
        core.getPopupAttrs(),
        {
          onBlur: (event: React.FocusEvent<HTMLDivElement>) => {
            onBlur?.(event);
            menu.contentProps.onFocusOut(event);
          },
        },
        elementProps,
        { hidden: inactive, inert: inactive || undefined },
      ],
    }
  );

  return <MenuPopupContextProvider value={{ popup, element: popupElement }}>{popupNode}</MenuPopupContextProvider>;
});

/** @internal */
export namespace ContextMenuPopup {
  export type Props = ContextMenuPopupProps;
  export type State = ContextMenuState;
}
