import type { NativeMedia } from '../media/native-media';

interface NativeStore<Features extends string[] = string[]> {
  features: Features;
  state: Record<string, unknown>;
}

interface PlayerConfig<Features extends string[]> {
  features: Features;
}

/** Typed store hook returned by the factory. */
type UsePlayerHook<PlayerStore extends NativeStore> = {
  /** Returns the store without subscribing. */
  (): PlayerStore;

  /**
   * Subscribes to a selected value.
   *
   * @param selector - Derives the value.
   * @label With Selector
   */
  <R>(selector: (state: PlayerStore['state']) => R): R;
};

interface PlayerResult<PlayerStore extends NativeStore> {
  /** Provides the store. */
  Player: (props: { children?: unknown }) => unknown;

  /** Accesses the store. */
  usePlayer: UsePlayerHook<PlayerStore>;

  /** Returns the media adapter. */
  useMedia: () => NativeMedia;

  /** Not a function, so never a util. */
  useUntyped: string;
}

/**
 * Create a native player.
 *
 * @param config - Features to compose.
 */
export function createPlayer<const Features extends string[]>(
  config: PlayerConfig<Features>
): PlayerResult<NativeStore<Features>>;

export function createPlayer(_config: PlayerConfig<string[]>): PlayerResult<NativeStore> {
  return {} as PlayerResult<NativeStore>;
}
