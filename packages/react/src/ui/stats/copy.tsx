'use client';

import { STATS_COPIED_DURATION, STATS_COPY_LABELS, type StatsCopyState, StatsCopyDataAttrs } from '@videojs/core';
import type { ForwardedRef } from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { useStatsItem } from './context';

/** @internal */
export interface StatsCopyProps extends UIComponentProps<'button', StatsCopyState> {}

/**
 * A button that copies its stats item's full value, as for the source URL, whose shown value leaves out the query. It
 * reads "Copy", then "Copied" with `data-copied` for a moment after copying, unless given its own children. It renders
 * nothing while its figure has nothing to copy.
 *
 * @internal
 */
export const StatsCopy = forwardRef(function StatsCopy(
  componentProps: StatsCopyProps,
  forwardedRef: ForwardedRef<HTMLButtonElement>
) {
  const { render, className, style, children, ...elementProps } = componentProps;

  const row = useStatsItem();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const text = row?.copy;
  if (!text) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text!);
    } catch {
      return;
    }

    clearTimeout(timer.current);
    setCopied(true);
    timer.current = setTimeout(() => setCopied(false), STATS_COPIED_DURATION);
  }

  const state: StatsCopyState = { copied };

  return renderElement(
    'button',
    { render, className, style },
    {
      state,
      stateAttrMap: StatsCopyDataAttrs,
      ref: [forwardedRef],
      props: [
        {
          type: 'button',
          onClick: () => void copy(),
          children: children ?? STATS_COPY_LABELS[copied ? 'copied' : 'copy'],
        },
        elementProps,
      ],
    }
  );
});

/** @internal */
export namespace StatsCopy {
  export type Props = StatsCopyProps;
  export type State = StatsCopyState;
}
