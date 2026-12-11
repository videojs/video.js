'use client';

import type { StatsRow } from '@videojs/core';
import type { ForwardedRef } from 'react';
import { forwardRef } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { useStatsItem } from './context';

/** @experimental */
export interface StatsValueProps extends UIComponentProps<'span', Partial<StatsRow>> {}

/**
 * Shows its stats item's value, such as "3.00 s".
 *
 * @experimental
 */
export const StatsValue = forwardRef(function StatsValue(
  componentProps: StatsValueProps,
  forwardedRef: ForwardedRef<HTMLSpanElement>
) {
  const { render, className, style, children, ...elementProps } = componentProps;

  const row = useStatsItem();
  // Its own children show in an item without a `stat`, as for a figure the app provides.
  const content = row?.value ?? children;
  if (content === undefined) return null;

  return renderElement(
    'span',
    { render, className, style },
    { state: row ?? {}, ref: [forwardedRef], props: [{ role: 'definition', children: content }, elementProps] }
  );
});

/** @experimental */
export namespace StatsValue {
  export type Props = StatsValueProps;
}
