'use client';

import { logMissingFeature, selectStatsReading } from '@videojs/core/dom';
import type { ForwardedRef } from 'react';
import { forwardRef } from 'react';

import { usePlayer } from '../../player/context';
import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { StatsContext } from './context';
import { useStatsReading } from './use-stats-reading';

/** @experimental */
export interface StatsRootProps extends UIComponentProps<'div', object> {}

/**
 * Reads the playback stats every second while mounted, and provides them to the `Stats.Item` parts inside it, which
 * show one figure each. Use it to show stats outside the stats panel, such as a buffer health graph in the controls.
 *
 * @experimental
 */
export const StatsRoot = forwardRef(function StatsRoot(
  componentProps: StatsRootProps,
  forwardedRef: ForwardedRef<HTMLDivElement>
) {
  const { render, className, style, ...elementProps } = componentProps;

  const media = usePlayer(selectStatsReading);
  const reading = useStatsReading(media, true);

  if (!media) {
    if (__DEV__) logMissingFeature('Stats.Root', 'stats');

    return null;
  }

  return (
    <StatsContext.Provider value={{ reading }}>
      {renderElement('div', { render, className, style }, { state: {}, ref: [forwardedRef], props: [elementProps] })}
    </StatsContext.Provider>
  );
});

/** @experimental */
export namespace StatsRoot {
  export type Props = StatsRootProps;
}
