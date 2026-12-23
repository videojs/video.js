'use client';

import type { DialogState } from '@videojs/core';
import { forwardRef } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { useComposedRefs } from '../../utils/use-composed-refs';
import { renderElement } from '../../utils/use-render';
import { useDialogContext } from './context';

export interface DialogBackdropProps extends UIComponentProps<'div', DialogState> {}

/** Presentational layer behind a dialog while it is rendered, including its exit transition. */
export const DialogBackdrop = forwardRef<HTMLDivElement, DialogBackdropProps>(function DialogBackdrop(
  { render, className, style, ...elementProps },
  forwardedRef
) {
  const { core, dialog, state, stateAttrMap } = useDialogContext();

  const ref = useComposedRefs(forwardedRef, dialog.setBackdropElement);

  if (!state.open) return null;

  return renderElement(
    'div',
    { render, className, style },
    {
      state,
      stateAttrMap,
      ref,
      props: [core.getBackdropAttrs(), elementProps],
    }
  );
});

export namespace DialogBackdrop {
  export type Props = DialogBackdropProps;
  export type State = DialogState;
}
