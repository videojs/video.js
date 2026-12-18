'use client';

import { createFeedbackHref, FeedbackParamsDataAttrs } from '@videojs/core';
import { applyStateDataAttrs, selectError, selectPlayback, selectSource, selectTime } from '@videojs/core/dom';
import { getMediaEngineName } from '@videojs/media/dom';
import { forwardRef, useEffect, useLayoutEffect, useState } from 'react';

import { useLocale } from '../../i18n/context';
import { usePlayerContext } from '../../player/context';
import type { UIComponentProps } from '../../utils/types';
import { useLatestRef } from '../../utils/use-latest-ref';
import { renderElement } from '../../utils/use-render';
import { VERSION } from '../../version';
import { useOptionalMenuContext } from '../menu/context';
import { useOptionalFeedbackContext } from './context';

/** @internal */
export interface FeedbackParamsProps extends UIComponentProps<'span', object> {}

/**
 * Adds details about the player to the link it's in, for an item that opens the Video.js feedback form. It refreshes
 * them each time the menu it's in opens, and when the link is hovered, focused, or followed, so they describe the
 * player as it was when the viewer chose to send feedback. Marks the link `unavailable` when the skin it's in has
 * `disableFeedback`, so the menu hides it and skips it. Renders an empty element.
 *
 * @internal
 */
export const FeedbackParams = forwardRef<HTMLSpanElement, FeedbackParamsProps>(function FeedbackParams(
  { render, className, style, ...elementProps },
  forwardedRef
) {
  const [element, setElement] = useState<HTMLSpanElement | null>(null);
  const { store, media } = usePlayerContext();
  const locale = useLocale();
  const menuState = useOptionalMenuContext()?.state;
  // A menu reopened while it's still closing goes from `ending` straight to `starting`, with `open` true throughout.
  const open = !!menuState?.open && menuState.status !== 'ending';
  const disabled = useOptionalFeedbackContext()?.disabled ?? false;

  const link = element?.closest('a') ?? null;

  const apply = useLatestRef((link: HTMLAnchorElement) => {
    const state = store.state;

    link.href = createFeedbackHref(link.href, {
      version: VERSION,
      platform: 'react',
      media,
      engine: getMediaEngineName(media),
      currentSrc: selectSource(state)?.currentSrc,
      playback: selectPlayback(state),
      time: selectTime(state),
      error: selectError(state)?.error,
      locale,
      origin: location.origin,
    });
  });

  useLayoutEffect(() => {
    if (link) {
      applyStateDataAttrs(link, { availability: disabled ? 'unavailable' : 'available' }, FeedbackParamsDataAttrs);
    }
  }, [link, disabled]);

  useLayoutEffect(() => {
    if (open && link) apply.current(link);
  }, [open, link, apply]);

  useEffect(() => {
    if (!link) return;

    const controller = new AbortController();
    const options = { signal: controller.signal };
    const refresh = () => apply.current(link);

    link.addEventListener('pointerenter', refresh, options);
    link.addEventListener('focus', refresh, options);
    // Runs before the browser follows the link, so the new tab gets the details as they are now.
    link.addEventListener('click', refresh, options);

    return () => controller.abort();
  }, [link, apply]);

  return renderElement(
    'span',
    { render, className, style },
    { state: {}, ref: [forwardedRef, setElement], props: [elementProps] }
  );
});

/** @internal */
export namespace FeedbackParams {
  export type Props = FeedbackParamsProps;
}
