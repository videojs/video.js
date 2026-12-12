/** Mock React Native media adapter props: the schema `useSyncProps` writes to the adapter. */
export interface NativeMediaProps {
  /** URL of the media to play. */
  src: string;
  muted: boolean;
}

import { type NativeHandle, type NativeMediaEvents, NativeMediaHost } from './native-media-host';

export const nativeMediaDefaultProps: NativeMediaProps = {
  src: '',
  muted: false,
};

/**
 * Media adapter over a native player. Exercises a class read as the type of its instances, with the public members of
 * the class it extends.
 */
export class NativeMedia extends NativeMediaHost<NativeMediaEvents> {
  static count = 0;

  #handle: number | null = null;
  private owned: boolean = true;
  protected surface: string | null = null;

  /** The native player's handle. */
  get handle(): NativeHandle | null {
    return null;
  }

  /** The source URL. */
  get src(): string {
    return '';
  }

  set src(_value: string) {}

  /** Seconds. */
  get duration(): number {
    return this.#handle ?? 0;
  }

  /** Starts playback. */
  play(): Promise<void> {
    return Promise.resolve();
  }

  seek(_time: number, _exact?: boolean): void {}

  untyped() {
    return this.owned;
  }

  /** Stops the adapter and releases the native player. */
  override destroy(): void {}
}
