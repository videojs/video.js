import { isNull } from '@videojs/utils/predicate';
import { forwardRef, useImperativeHandle } from 'react';
import { type StyleProp, StyleSheet, type ViewProps, type ViewStyle } from 'react-native';

import NativePlayerView from '../PlayerViewNativeComponent';
import { type ObjectFit, type ResizeMode, resolveObjectFit } from '../utils/object-fit';
import { useAttachMedia } from '../utils/use-attach-media';
import { useMediaInstance } from '../utils/use-media-instance';
import { useSyncProps } from '../utils/use-sync-props';
import { ReactNativeMedia, type ReactNativeMediaProps, reactNativeMediaDefaultProps } from './react-native-media';

// The fit keys omit `| undefined`: React Native's style types reject an explicit `undefined` under
// `exactOptionalPropertyTypes`.
/** `<Video>`'s style: a view style plus how the video fits the view, as on React Native's `<Image>`. */
export interface VideoStyle extends ViewStyle {
  /**
   * How the video fits the view, with the values of CSS `object-fit`, centered as React Native's `<Image>` centers its
   * picture. `none` and `scale-down` treat one video pixel as one physical screen pixel, not one point or dp. Takes
   * precedence over `resizeMode`.
   *
   * @default 'contain'
   */
  objectFit?: ObjectFit;
  /** React Native's spelling of `objectFit`: `stretch` is `fill` and `center` is `scale-down`. `repeat` isn't supported. */
  resizeMode?: ResizeMode;
}

export interface VideoProps
  extends Omit<ViewProps, keyof ReactNativeMediaProps | 'children' | 'style'>, Partial<ReactNativeMediaProps> {
  /**
   * `<Video>` is a single native surface and cannot host children. Chrome sits beside it inside the container, not
   * within it.
   *
   * Strictly enforced because the underlying native view can't host children
   */
  children?: never;
  style?: StyleProp<VideoStyle> | undefined;
}

export interface VideoDefaultProps {
  objectFit: ObjectFit;
}

/**
 * Defaults for the props `<Video>` keeps for the native view. The adapter's own defaults are
 * `reactNativeMediaDefaultProps`.
 */
export const videoDefaultProps: VideoDefaultProps = {
  objectFit: 'contain',
};

/**
 * A video surface backed by a `ReactNativeMedia` adapter, which can come from either a `<VideoPlayer>` or can be owned
 * by this component, depending on the context
 *
 * Composes the same hooks as the web media components: own the adapter, bind the surface, split props into adapter
 * writes versus view passthrough.
 *
 * The ref exposes the **adapter**, not the native view. This differs from web because the native view is just a window
 * onto the player, not like an HTMLMediaElement that is itself a player.
 */
// Rest-spread rather than a bare `props`: useSyncProps needs an index
// signature, which an anonymous object type has and a declared interface
// doesn't.
export const Video = forwardRef<ReactNativeMedia, VideoProps>(function Video({ style, ...props }, ref) {
  const media = useMediaInstance(ReactNativeMedia);
  const attachRef = useAttachMedia(media);
  const viewProps = useSyncProps(media, props, reactNativeMediaDefaultProps);

  useImperativeHandle(ref, () => media, [media]);

  // The native view takes the fit as a prop, so it comes out of the style before the rest reaches the view.
  const { objectFit, resizeMode, ...viewStyle } = StyleSheet.flatten(style) ?? {};

  // Only null once the adapter has been destroyed, at which point there is no
  // player to render — matching how the surface renders nothing before a
  // handle exists.
  if (isNull(media.handle)) return null;

  return (
    <NativePlayerView
      ref={attachRef}
      playerHandle={media.handle}
      objectFit={resolveObjectFit(objectFit, resizeMode) ?? videoDefaultProps.objectFit}
      {...viewProps}
      style={viewStyle}
    />
  );
});

export namespace Video {
  export type Props = VideoProps;
}
