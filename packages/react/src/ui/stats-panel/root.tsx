'use client';

import { StatsPanelCore, StatsPanelDataAttrs, type StatsPanelState } from '@videojs/core';
import { anchorStatsPanel, logMissingFeature, selectStatsPanel } from '@videojs/core/dom';
import { translateText } from '@videojs/core/i18n';
import { titleText } from '@videojs/core/i18n/text/stats';
import type { ForwardedRef, KeyboardEvent } from 'react';
import { forwardRef, useEffect, useId, useRef, useState } from 'react';

import { useTranslator } from '../../i18n/context';
import { useOptionalContainer, usePlayer } from '../../player/context';
import type { UIComponentProps } from '../../utils/types';
import { renderElement } from '../../utils/use-render';
import { StatsContext } from '../stats/context';
import { useStatsReading } from '../stats/use-stats-reading';

/** @experimental */
export interface StatsPanelRootProps extends UIComponentProps<'div', StatsPanelState> {}

/**
 * A panel of playback diagnostics, shown while the player's stats are open. It reads the stats every second while open
 * and provides them to the `StatsPanel.Item` parts inside it, which show one figure each, so a skin picks the figures
 * and their order. Where the browser supports anchor positioning, the open panel is a manual popover anchored to the
 * player container; elsewhere it stays in the player. Escape closes it while it has focus.
 *
 * @experimental
 */
export const StatsPanelRoot = forwardRef(function StatsPanelRoot(
  componentProps: StatsPanelRootProps,
  forwardedRef: ForwardedRef<HTMLDivElement>
) {
  const { render, className, style, onKeyDown, ...elementProps } = componentProps;

  const media = usePlayer(selectStatsPanel);
  const container = useOptionalContainer();
  const translator = useTranslator();
  const [core] = useState(() => new StatsPanelCore());
  const panelRef = useRef<HTMLDivElement>(null);
  const anchorName = `media-stats-panel-${useId().replace(/:/g, '')}`;
  const open = media?.statsOpen ?? false;
  const reading = useStatsReading(media, open);

  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;

    return anchorStatsPanel(panel, container, anchorName);
  }, [open, container, anchorName]);

  if (!media) {
    if (__DEV__) logMissingFeature('StatsPanel.Root', 'stats');

    return null;
  }

  const state = core.getState(media);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event);

    if (event.defaultPrevented || event.key !== 'Escape' || !media?.statsOpen) return;

    event.stopPropagation();
    media.setStatsOpen(false);
  }

  return (
    <StatsContext.Provider value={{ reading }}>
      {renderElement(
        'div',
        { render, className, style },
        {
          state,
          stateAttrMap: StatsPanelDataAttrs,
          ref: [forwardedRef, panelRef],
          props: [
            {
              role: 'group',
              'aria-label': translateText(titleText, translator),
              hidden: !state.open,
              onKeyDown: handleKeyDown,
            },
            elementProps,
          ],
        }
      )}
    </StatsContext.Provider>
  );
});

/** @experimental */
export namespace StatsPanelRoot {
  export type Props = StatsPanelRootProps;
  export type State = StatsPanelState;
}
