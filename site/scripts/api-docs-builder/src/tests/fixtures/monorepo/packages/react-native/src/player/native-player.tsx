import { createPlayer } from './create-player';

/** Preconfigured native player. */
export const {
  Player: NativePlayer,
  /** Access the native player store. */
  usePlayer,
  useMedia,
  useUntyped,
} = createPlayer({ features: ['playback'] });
