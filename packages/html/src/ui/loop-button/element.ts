import { LoopButtonCore, LoopButtonDataAttrs, type LoopButtonState } from '@videojs/core';
import { selectPlayback } from '@videojs/core/dom';
import type { MediaPlaybackState } from '@videojs/media';

import { playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { MediaButtonElement } from '../media-button-element';

/** A button that turns looping on and off, so the media restarts from the beginning when it ends. */
export class LoopButtonElement extends MediaButtonElement<LoopButtonState, MediaPlaybackState> {
  static readonly tagName = 'media-loop-button';

  protected readonly core = new LoopButtonCore();
  protected readonly stateAttrMap = LoopButtonDataAttrs;
  protected readonly mediaState = new PlayerController(this, playerContext, selectPlayback);
  protected override readonly checkedState = 'loop' as const;

  protected activate(state: MediaPlaybackState): void {
    this.core.toggle(state);
  }
}
