'use client';

import type { DialogState } from '@videojs/core';
import { forwardRef } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { useComposedRefs } from '../../utils/use-composed-refs';
import { renderElement } from '../../utils/use-render';
import { useDialogContext } from './context';

export interface DialogPopupProps extends UIComponentProps<'div', DialogState> {}

/** Renders the modal dialog while it is open. */
export const DialogPopup = forwardRef<HTMLDivElement, DialogPopupProps>(function DialogPopup(
  { render, className, style, ...elementProps },
  forwardedRef
) {
  const { core, dialog, state, stateAttrMap, popupId } = useDialogContext();

  const ref = useComposedRefs(forwardedRef, dialog.setPopupElement);

  if (!state.open) return null;

  return renderElement(
    'div',
    { render, className, style },
    {
      state,
      stateAttrMap,
      ref,
      props: [{ id: popupId, tabIndex: -1, ...core.getPopupAttrs(state) }, elementProps],
    }
  );
});

export namespace DialogPopup {
  export type Props = DialogPopupProps;
  export type State = DialogState;
}
