'use client';

import { ContextMenuCore, type ContextMenuProps } from '@videojs/core';
import { createContextMenu, createTransition, type MenuChangeDetails } from '@videojs/core/dom';
import { useSnapshot } from '@videojs/store/react';
import { noop } from '@videojs/utils/function';
import type { ReactNode } from 'react';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';

import { useOptionalContainer } from '../../player/context';
import { useOptionalPopupGroup } from '../../player/popup-group-context';
import { useInstance } from '../../utils/use-instance';
import { useLatestRef } from '../../utils/use-latest-ref';
import { useSafeId } from '../../utils/use-safe-id';
import { MenuContextProvider } from '../menu/context';
import { ContextMenuContextProvider } from './context';

/** @internal */
export interface ContextMenuRootProps extends ContextMenuProps {
  /** Called when the menu open state changes (fires immediately, before animations). */
  onOpenChange?: (open: boolean, details: MenuChangeDetails) => void;
  /** Called after open/close animations complete. */
  onOpenChangeComplete?: (open: boolean) => void;
  children?: ReactNode;
}

/**
 * Replaces the browser's context menu over the player container with a menu that opens at the pointer. A second
 * right-click while it is open closes it and lets the browser's own menu through.
 *
 * @internal
 */
export function ContextMenuRoot({
  open: controlledOpen,
  defaultOpen = ContextMenuCore.defaultProps.defaultOpen,
  disabled = false,
  onOpenChange: onOpenChangeProp,
  onOpenChangeComplete: onOpenChangeCompleteProp,
  children,
  closeOnEscape,
  closeOnOutsideClick,
}: ContextMenuRootProps): ReactNode {
  // React Compiler cannot track state read through the mutable core instance.
  'use no memo';

  const container = useOptionalContainer();
  const popupGroup = useOptionalPopupGroup();
  const [core] = useState(() => new ContextMenuCore());

  const isControlled = controlledOpen !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const resolvedOpen = controlledOpen ?? uncontrolledOpen;

  const onOpenChangeRef = useLatestRef(onOpenChangeProp);
  const onOpenChangeCompleteRef = useLatestRef(onOpenChangeCompleteProp);
  const closeOnEscapeRef = useLatestRef(closeOnEscape);
  const closeOnOutsideClickRef = useLatestRef(closeOnOutsideClick);
  const disabledRef = useLatestRef(disabled);
  const popupGroupRef = useLatestRef(popupGroup);

  const contextMenu = useInstance(() =>
    createContextMenu({
      transition: createTransition(),
      onOpenChange(nextOpen, details) {
        if (!isControlled) setUncontrolledOpen(nextOpen);

        onOpenChangeRef.current?.(nextOpen, details);
      },
      onOpenChangeComplete(nextOpen) {
        onOpenChangeCompleteRef.current?.(nextOpen);
      },
      closeOnEscape: () => closeOnEscapeRef.current ?? ContextMenuCore.defaultProps.closeOnEscape,
      closeOnOutsideClick: () => closeOnOutsideClickRef.current ?? ContextMenuCore.defaultProps.closeOnOutsideClick,
      disabled: () => disabledRef.current,
      group: () => popupGroupRef.current,
    })
  );

  const anchorName = useSafeId();
  const contentId = useSafeId('menu');

  useEffect(() => {
    if (container) contextMenu.setTargetElement(container);
  }, [container, contextMenu]);

  // Commit only the open state resolved by controlled/uncontrolled ownership.
  useLayoutEffect(() => {
    contextMenu.menu.syncOpen(resolvedOpen);
  }, [contextMenu, resolvedOpen]);

  const input = useSnapshot(contextMenu.menu.input);

  const state = useMemo(() => {
    core.setProps({ closeOnEscape, closeOnOutsideClick });
    core.setInput({ ...input, isSubmenu: false });
    return core.getState();
  }, [core, input, closeOnEscape, closeOnOutsideClick]);

  const menuContextValue = useMemo(
    () => ({
      core,
      menu: contextMenu.menu,
      parent: null,
      state,
      preferredSide: undefined,
      setPositionedSide: noop,
      contentId,
      anchorName,
      boundary: 'viewport' as const,
      container,
      optionState: null,
      setOptionState: noop,
    }),
    [core, contextMenu, state, contentId, anchorName, container]
  );

  return (
    <ContextMenuContextProvider value={contextMenu}>
      <MenuContextProvider value={menuContextValue}>{children}</MenuContextProvider>
    </ContextMenuContextProvider>
  );
}

/** @internal */
export namespace ContextMenuRoot {
  export type Props = ContextMenuRootProps;
}
