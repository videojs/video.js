import type { Simplify } from '@videojs/utils/types';

import type {
  ResolveBehaviorConfig,
  ResolveBehaviorContext,
  ResolveBehaviorState,
} from '../../core/composition/define-behavior';
import { defineFeature } from '../../core/composition/define-feature';
import { jumpBufferHoles } from '../behaviors/dom/jump-buffer-holes';

/** The behaviors the feature composes, in setup order. */
export const behaviors = [jumpBufferHoles] as const;

export type Behaviors = typeof behaviors;
/** Every config key the behaviors read. */
export type Config = ResolveBehaviorConfig<Behaviors>;
/** Every state key the behaviors and external signals declare. */
export type State = Simplify<ResolveBehaviorState<Behaviors>>;
/** Every context key the behaviors declare. */
export type Context = Simplify<ResolveBehaviorContext<Behaviors>>;

/** The config defaults the feature contributes. */
export const defaultConfig = {} satisfies Partial<Config>;

/** The state values the feature seeds. */
export const initialState = {} satisfies Partial<State>;

/**
 * Moves the playhead across a small hole in the buffered media that no pending load will fill, once playback stalls at
 * it or a seek lands in it. Opt-in: compose it where the content can carry such holes, such as the splice of a live
 * encoder reconnect.
 */
export const bufferHoleRecoveryFeature = defineFeature({ behaviors, defaultConfig, initialState });
