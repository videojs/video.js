import { EmbedHost } from '../../../../media/src/dom/embed';

interface MediaRefProps<Media> {
  mediaRef?: Media;
}

interface EmbedVideoProps extends Partial<typeof EmbedHost.defaultProps>, MediaRefProps<EmbedHost> {
  /** `<video>` spelling of `autoplay`. */
  autoPlay?: boolean | undefined;
  children?: unknown;
  /**
   * Documented, but not public.
   *
   * @internal
   */
  debugLabel?: string;
  /** Redeclared here, but the media already defines it. */
  src?: string;
}

declare function forwardRef<Ref, Props>(render: (props: Props, ref: Ref) => unknown): unknown;
declare function useSyncProps(target: object, props: object, defaults: object): object;

export const EmbedVideo = forwardRef<HTMLIFrameElement, EmbedVideoProps>(function EmbedVideo(props, ref) {
  useSyncProps({}, props, EmbedHost.defaultProps);
  return { ref };
});
