'use client';

import type { ForwardedRef } from 'react';
import { forwardRef, useContext } from 'react';

import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { StatsContext, StatsDiagnosticContext } from './context';

/** @internal */
export interface StatsDiagnosticsProps extends UIComponentProps<'div', object> {}

/**
 * Lists the media's diagnostics, the engine-specific facts it reports beyond the figures stats know. Its children
 * render once per diagnostic, so a `Stats.Item` without a `stat` inside it shows that diagnostic. It renders nothing
 * while the media reports none.
 *
 * @internal
 */
export const StatsDiagnostics = forwardRef(function StatsDiagnostics(
  componentProps: StatsDiagnosticsProps,
  forwardedRef: ForwardedRef<HTMLDivElement>
) {
  const { render, className, style, children, ...elementProps } = componentProps;

  const rows = useContext(StatsContext).reading?.diagnostics ?? [];
  if (rows.length === 0) return null;

  return renderElement(
    'div',
    { render, className, style },
    {
      state: {},
      ref: [forwardedRef],
      props: [
        {
          children: rows.map(({ id }) => (
            <StatsDiagnosticContext.Provider key={id} value={id}>
              {children}
            </StatsDiagnosticContext.Provider>
          )),
        },
        elementProps,
      ],
    }
  );
});

/** @internal */
export namespace StatsDiagnostics {
  export type Props = StatsDiagnosticsProps;
}
