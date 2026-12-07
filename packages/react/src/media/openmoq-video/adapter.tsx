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

// No `display`, so the canvas's `hidden` applies before the adapter attaches. Top-aligned so the canvas, inline without
// one, leaves no line-box gap below it.
const CANVAS_STYLE: CSSProperties = {
  width: '100%',
  height: '100%',
  verticalAlign: 'top',
  borderRadius: 'var(--media-video-border-radius)',
  // SAFETY: a custom property reference is a valid `object-fit` value; the type lists only its keywords.
  objectFit: 'var(--media-object-fit, contain)' as CSSProperties['objectFit'],
  objectPosition: 'var(--media-object-position, center)',
};

/**
 * Plays a Media over QUIC broadcast from a relay through OpenMoQ Playa: CMAF on the `<video>`, LOC on a canvas beside
 * it. `className` and `style` apply to both, and the adapter hides whichever one the catalog does not use, whatever
 * `display` they set. The canvas's sizing, radius and `object-fit` are inline, so a class cannot change them there;
 * `style` can. Other props, such as `id`, reach only the `<video>`.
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
    <div style={WRAPPER_STYLE}>
      <video ref={composedRef} className={className} style={style} {...videoProps}>
        {children}
        {fallback}
      </video>
      <canvas
        hidden
        width={0}
        height={0}
        className={className}
        style={style ? { ...CANVAS_STYLE, ...style } : CANVAS_STYLE}
      />
    </div>
  );
});

/** @internal */
export namespace OpenMoqVideo {
  export type Props = OpenMoqVideoProps;
}
