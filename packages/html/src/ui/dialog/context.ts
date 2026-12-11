import type { DialogCore, DialogState, StateAttrMap } from '@videojs/core';
import type { DialogApi } from '@videojs/core/dom';
import { createContext } from '@videojs/element/context';

/**
 * Popup contents that exist only while the dialog is open.
 *
 * @internal
 */
export interface DialogPopupContent {
  /** Renders the contents. Does nothing when they are already rendered. */
  render(): void;
  /** Removes the rendered contents. */
  release(): void;
}

/** @internal */
export interface DialogContextValue {
  state: DialogState;
  stateAttrMap: StateAttrMap<DialogState>;
  dialog: DialogApi;
  popupId: string;
  popupAttrs: ReturnType<DialogCore['getPopupAttrs']>;
  close: () => void;
  /**
   * Registers popup contents to render as the dialog opens and release once it finishes closing. Hosts that omit it
   * leave those contents unrendered.
   */
  setPopupContent?: (content: DialogPopupContent | null) => void;
}

const DIALOG_CONTEXT_KEY = Symbol('@videojs/dialog');

/** @internal */
export const dialogContext = createContext<DialogContextValue>(DIALOG_CONTEXT_KEY);
