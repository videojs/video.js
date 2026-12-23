'use client';

import { STATS_COPIED_DURATION, STATS_COPY_LABELS, type StatsCopyState, StatsCopyDataAttrs } from '@videojs/core';
import { isFunction } from '@videojs/utils/predicate';
import type { ForwardedRef } from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { useStatsItem } from './context';

/** @experimental */
export interface StatsCopyProps extends UIComponentProps<'button', StatsCopyState> {}

/**
 * A button that copies its stats item's full value, as for the source URL, whose shown value leaves out the query. It
 * reads "Copy", then "Copied" with `data-copied` for a moment after copying, unless given its own children. It renders
 * nothing while its figure has nothing to copy, and where the page can't write to the clipboard, as outside a secure
 * context.
 *
 * @experimental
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

  // Stats rows only exist once the client reads them, so checking the clipboard here never runs on the server.
  const text = isFunction(navigator.clipboard?.writeText) ? row?.copy : undefined;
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

/** @experimental */
export namespace StatsCopy {
  export type Props = StatsCopyProps;
  export type State = StatsCopyState;
}
