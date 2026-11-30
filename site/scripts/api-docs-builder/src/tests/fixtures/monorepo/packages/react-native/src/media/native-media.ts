/** Mock React Native media adapter props: the schema `useSyncProps` writes to the adapter. */
export interface NativeMediaProps {
  /** URL of the media to play. */
  src: string;
  muted: boolean;
}

export const nativeMediaDefaultProps: NativeMediaProps = {
  src: '',
  muted: false,
};

export class NativeMedia {}
