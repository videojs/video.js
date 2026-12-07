'use client';

import { OpenMoqAdapter, type OpenMoqAdapterProps } from '@videojs/openmoq-video';
import { type CSSProperties, forwardRef, type ReactNode, type VideoHTMLAttributes } from 'react';

import { useAttachMedia } from '../../utils/use-attach-media';
import { useComposedRefs } from '../../utils/use-composed-refs';
import { type MediaEventPropName, type MediaEventProps, useMediaEvents } from '../../utils/use-media-events';
import { useMediaInstance } from '../../utils/use-media-instance';
import { type MediaRefProps, useMediaRef } from '../../utils/use-media-ref';
import { useSyncProps } from '../../utils/use-sync-props';
import { type MediaFallbackProps, videoFallback } from '../fallback';

/** @internal */
export interface OpenMoqVideoProps
  extends
    Omit<VideoHTMLAttributes<HTMLVideoElement>, keyof OpenMoqAdapterProps | MediaEventPropName>,
    Partial<Omit<OpenMoqAdapterProps, 'src'>>,
    MediaEventProps<OpenMoqAdapter>,
    MediaRefProps<OpenMoqAdapter>,
    MediaFallbackProps {
  children?: ReactNode;
}

// Scopes the adapter's canvas lookup, which searches the video's parent, to this component.
const WRAPPER_STYLE: CSSProperties = { display: 'contents' };

// In `base`, the layer Tailwind v4 and the skins declare, so a page's class or style beats the canvas defaults as it
// does on the `<video>`; unlayered, the defaults would beat every layered utility. An important `base` rule wins the
// other way, so the surface the adapter marks `hidden` stays hidden, from SSR on, against React's `style` and against
// a class, `!important` too, from a later layer or none. Top-aligned so the canvas, inline, leaves no line-box gap.
// React 19 hoists one copy by `href`; React 18 renders it in place.
const HOST_CSS =
  '@layer base{' +
  ':where([data-openmoq-canvas]){width:100%;height:100%;vertical-align:top;' +
  'border-radius:var(--media-video-border-radius);object-fit:var(--media-object-fit,contain);' +
  'object-position:var(--media-object-position,center)}' +
  '[data-openmoq-video]>[hidden]{display:none!important}' +
  '}';

/**
 * Plays a Media over QUIC broadcast from a relay through OpenMoQ Playa: CMAF on the `<video>`, LOC on a canvas beside
 * it. `className` and `style` apply to both, and whichever one the catalog does not use stays hidden, whatever
 * `display` they set. The canvas's own sizing, radius and `object-fit` sit in the `base` cascade layer with no
 * specificity, so either overrides them, Tailwind v4's layered utilities included. A page that declares other layers
 * before `base` puts `base` after them, so their rules do not override these defaults. Other props, such as `id`, reach
 * only the `<video>`.
 *
 * @internal
 */
export const OpenMoqVideo = forwardRef<HTMLVideoElement, OpenMoqVideoProps>(function OpenMoqVideo(
  {
    children,
    className,
    style,
    fallback = videoFallback,
    mediaRef,
    // Not a prop, dropped for an untyped caller: alone it names no namespace, and beside a `source` the adapter would
    // reload on each of them, on every commit.
    src: _src,
    ...rawProps
  }: OpenMoqVideoProps & { src?: unknown },
  ref
) {
  const media = useMediaInstance(OpenMoqAdapter);
  const { ref: eventsRef, props: videoProps } = useMediaEvents(
    useSyncProps<OpenMoqAdapterProps, Record<string, unknown>>(media, rawProps, OpenMoqAdapter.defaultProps),
    media
  );
  const attachRef = useAttachMedia(media);
  const exposeRef = useMediaRef(media, mediaRef);
  // Listeners first: `attach()` starts the load, which dispatches `loadstart`.
  const composedRef = useComposedRefs(eventsRef, attachRef, exposeRef, ref);

  return (
    <div data-openmoq-video="" style={WRAPPER_STYLE}>
      <video ref={composedRef} className={className} style={style} {...videoProps}>
        {children}
        {fallback}
      </video>
      <canvas hidden width={0} height={0} data-openmoq-canvas="" className={className} style={style} />
      <style href="videojs-openmoq-video" precedence="default">
        {HOST_CSS}
      </style>
    </div>
  );
});

/** @internal */
export namespace OpenMoqVideo {
  export type Props = OpenMoqVideoProps;
}
