'use client';

import { OpenMoqAdapter, type OpenMoqAdapterProps, type OpenMoqSource } from '@videojs/openmoq-video';
import { isUndefined } from '@videojs/utils/predicate';
import { type CSSProperties, forwardRef, type ReactNode, useMemo, type VideoHTMLAttributes } from 'react';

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

// No `display`, so the `hidden` the adapter toggles still applies outside a skin. Top-aligned so the canvas, inline
// without one, leaves no line-box gap below it.
const CANVAS_STYLE: CSSProperties = {
  width: '100%',
  height: '100%',
  verticalAlign: 'top',
  borderRadius: 'inherit',
  // SAFETY: a custom property reference is a valid `object-fit` value; the type lists only its keywords.
  objectFit: 'var(--media-object-fit, contain)' as CSSProperties['objectFit'],
  objectPosition: 'var(--media-object-position, center)',
};

/**
 * Plays a Media over QUIC broadcast from a relay through OpenMoQ Playa: CMAF on the `<video>`, LOC on a canvas beside
 * it. The adapter hides whichever one the catalog does not use, so a `className` outside a skin must not set
 * `display`.
 *
 * @internal
 */
export const OpenMoqVideo = forwardRef<HTMLVideoElement, OpenMoqVideoProps>(function OpenMoqVideo(
  {
    children,
    fallback = videoFallback,
    mediaRef,
    source,
    // Not a prop, dropped for an untyped caller: alone it names no namespace, and beside a `source` the adapter would
    // reload on each of them, on every commit.
    src: _src,
    ...rawProps
  }: OpenMoqVideoProps & { src?: unknown },
  ref
) {
  const media = useMediaInstance(OpenMoqAdapter);
  const equalSource = useEqualSource(source);
  const { ref: eventsRef, props: videoProps } = useMediaEvents(
    useSyncProps<OpenMoqAdapterProps, Record<string, unknown>>(
      media,
      { ...rawProps, ...(!isUndefined(equalSource) && { source: equalSource }) },
      OpenMoqAdapter.defaultProps
    ),
    media
  );
  const attachRef = useAttachMedia(media);
  const exposeRef = useMediaRef(media, mediaRef);
  // Listeners first: `attach()` starts the load, which dispatches `loadstart`.
  const composedRef = useComposedRefs(eventsRef, attachRef, exposeRef, ref);

  return (
    <div style={WRAPPER_STYLE}>
      <video ref={composedRef} {...videoProps}>
        {children}
        {fallback}
      </video>
      <canvas hidden width={0} height={0} style={CANVAS_STYLE} />
    </div>
  );
});

/** @internal */
export namespace OpenMoqVideo {
  export type Props = OpenMoqVideoProps;
}

/** The adapter reloads on any new `source` object, so an inline source keeps its identity while its fields do. */
function useEqualSource(source: OpenMoqSource | null | undefined): OpenMoqSource | null | undefined {
  const { url = '', namespace = '', catalogTrackName, certHash, draftVersion } = source ?? {};
  const given = source && true;
  // Compared by its bytes: an inline source usually decodes a new buffer from the same hex on every render.
  const certHashBytes = certHash && new Uint8Array(certHash).join();

  return useMemo(
    () =>
      given
        ? {
            url,
            namespace,
            ...(!isUndefined(catalogTrackName) && { catalogTrackName }),
            ...(!isUndefined(certHashBytes) && {
              certHash: Uint8Array.from(certHashBytes.split(',').filter(Boolean), Number).buffer,
            }),
            ...(!isUndefined(draftVersion) && { draftVersion }),
          }
        : given,
    [given, url, namespace, catalogTrackName, certHashBytes, draftVersion]
  );
}
