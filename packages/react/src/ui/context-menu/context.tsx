'use client';

import type { ContextMenuApi } from '@videojs/core/dom';
import { createContext, useContext } from 'react';

const ContextMenuContext = createContext<ContextMenuApi | null>(null);

export const ContextMenuContextProvider = ContextMenuContext.Provider;

/**
 * Returns the context menu behavior that `ContextMenu.Root` owns. Throws outside it.
 *
 * @internal
 */
export function useContextMenuContext(): ContextMenuApi {
  const ctx = useContext(ContextMenuContext);
  if (!ctx) throw new Error('ContextMenu compound components must be used within a ContextMenu.Root');

  return ctx;
}
