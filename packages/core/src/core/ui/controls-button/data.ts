import type { StateAttrMap } from '../types';
import type { ControlsButtonState } from './core';

/** @internal */
export const ControlsButtonDataAttrs = {
  /** Present while the controls are on; `mixed` while they're on but the skin hides them until playback starts. */
  controls: 'data-controls',
  /** Present when the button is non-interactive (mirrors `aria-disabled`). */
  disabled: 'data-disabled',
  /** Present when the button is hidden because the player can't turn its controls on and off. */
  hidden: 'data-hidden',
} as const satisfies StateAttrMap<ControlsButtonState>;
