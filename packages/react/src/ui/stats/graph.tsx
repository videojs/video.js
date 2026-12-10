'use client';

import type { StatsRow } from '@videojs/core';
import type { ForwardedRef } from 'react';
import { forwardRef } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { useStatsItem } from './context';

/** @experimental */
export interface StatsGraphProps extends Omit<UIComponentProps<'svg', StatsRow>, 'children'> {}

/**
 * Draws its stats item's recent history as a line, like an icon: an `<svg>` stroked in `currentColor` and stretched to
 * its size. It renders nothing while its figure has no history to draw.
 *
 * @experimental
 */
export const StatsGraph = forwardRef(function StatsGraph(
  componentProps: StatsGraphProps,
  forwardedRef: ForwardedRef<SVGSVGElement>
) {
  const { render, className, style, ...elementProps } = componentProps;

  const row = useStatsItem();
  const graph = row?.graph;
  if (!row || !graph) return null;

  return renderElement(
    'svg',
    { render, className, style },
    {
      state: row,
      ref: [forwardedRef],
      props: [
        {
          'aria-hidden': 'true',
          viewBox: graph.viewBox,
          preserveAspectRatio: 'none',
          children: (
            <polyline
              points={graph.points}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
          ),
        },
        elementProps,
      ],
    }
  );
});

/** @experimental */
export namespace StatsGraph {
  export type Props = StatsGraphProps;
}
