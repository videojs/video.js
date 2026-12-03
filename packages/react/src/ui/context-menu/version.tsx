'use client';

import { forwardRef } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { VERSION } from '../../version';

/** @internal */
export interface ContextMenuVersionProps extends UIComponentProps<'span', object> {}

/**
 * Text of the player's version, such as `10.0.0`, for an about item in a context menu.
 *
 * @internal
 */
export const ContextMenuVersion = forwardRef<HTMLSpanElement, ContextMenuVersionProps>(function ContextMenuVersion(
  { render, className, style, ...elementProps },
  forwardedRef
) {
  return renderElement(
    'span',
    { render, className, style },
    { state: {}, ref: [forwardedRef], props: [elementProps, { children: VERSION }] }
  );
});

/** @internal */
export namespace ContextMenuVersion {
  export type Props = ContextMenuVersionProps;
}
