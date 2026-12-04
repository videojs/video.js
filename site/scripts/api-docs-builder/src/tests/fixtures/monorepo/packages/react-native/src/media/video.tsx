/**
 * Mock React Native media component.
 *
 * Exercises: discovery through `forwardRef` + `useSyncProps`, adapter props
 * taken from the defaults object, view passthrough detected from `ViewProps`,
 * and `children?: never`.
 */
import { NativeMedia, type NativeMediaProps, nativeMediaDefaultProps } from './native-media';

interface ViewProps {
  style?: object;
  children?: unknown;
}

declare function forwardRef<Ref, Props>(render: (props: Props, ref: Ref) => unknown): unknown;
declare function useSyncProps(target: object, props: object, defaults: object): object;

export interface VideoProps extends Omit<ViewProps, keyof NativeMediaProps | 'children'>, Partial<NativeMediaProps> {
  children?: never;
}

export const Video = forwardRef<NativeMedia, VideoProps>(function Video({ ...props }, ref) {
  useSyncProps(new NativeMedia(), props, nativeMediaDefaultProps);
  return { ref };
});
