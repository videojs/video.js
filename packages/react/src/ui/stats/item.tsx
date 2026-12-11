'use client';

import type { StatsItemProps as StatsItemCoreProps } from '@videojs/core';
import type { ForwardedRef } from 'react';
import { forwardRef, useContext } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { StatsContext, StatsDiagnosticContext, StatsItemContext } from './context';

/** @experimental */
export interface StatsItemProps extends UIComponentProps<'div', StatsItemCoreProps>, StatsItemCoreProps {}

/**
 * One figure of the stats around it, such as `stat="buffer"`, which its label, value, graph, and copy parts show. It
 * renders nothing while the stats don't have its figure, as for a live latency on demand. Without a `stat`, it shows
 * the label and value its parts are given, as for a figure the app provides.
 *
 * @experimental
 */
export const StatsItem = forwardRef(function StatsItem(
  componentProps: StatsItemProps,
  forwardedRef: ForwardedRef<HTMLDivElement>
) {
  const { render, className, style, stat: statProp, ...elementProps } = componentProps;

  const { reading } = useContext(StatsContext);
  const diagnostic = useContext(StatsDiagnosticContext);
  const stat = statProp ?? diagnostic;
  const row = stat ? reading?.row(stat) : undefined;
  if (stat && !row) return null;

  return (
    <StatsItemContext.Provider value={row}>
      {renderElement(
        'div',
        { render, className, style },
        { state: { stat }, ref: [forwardedRef], props: [elementProps] }
      )}
    </StatsItemContext.Provider>
  );
});

/** @experimental */
export namespace StatsItem {
  export type Props = StatsItemProps;
}
