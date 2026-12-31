'use client';

import type { StatsRow } from '@videojs/core';
import type { ForwardedRef } from 'react';
import { forwardRef } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { useStatsItem } from './context';

/** @experimental */
export interface StatsLabelProps extends UIComponentProps<'span', Partial<StatsRow>> {}

/**
 * Shows its stats item's label, such as "Buffer health".
 *
 * @experimental
 */
export const StatsLabel = forwardRef(function StatsLabel(
  componentProps: StatsLabelProps,
  forwardedRef: ForwardedRef<HTMLSpanElement>
) {
  const { render, className, style, children, ...elementProps } = componentProps;

  const row = useStatsItem();
  // Its own children show in an item without a `stat`, as for a figure the app provides.
  const content = row?.label ?? children;
  if (content === undefined) return null;

  return renderElement(
    'span',
    { render, className, style },
    { state: row ?? {}, ref: [forwardedRef], props: [{ role: 'term', children: content }, elementProps] }
  );
});

/** @experimental */
export namespace StatsLabel {
  export type Props = StatsLabelProps;
}
