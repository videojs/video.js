import type { MediaControlsState } from '@videojs/media';

/** @internal */
export interface ContainerState {
  controlsVisible: boolean;
  /** Whether the viewer turned the controls off, as opposed to the controls hiding while idle. */
  controlsDisabled: boolean;
}

/** @internal */
export class ContainerCore {
  #media: MediaControlsState | null = null;

  setMedia(media: MediaControlsState): void {
    this.#media = media;
  }

  getState(): ContainerState {
    return {
      controlsVisible: this.#media!.controlsVisible,
      controlsDisabled: this.#media!.controls === false,
    };
  }
}

/** @internal */
export namespace ContainerCore {
  export type State = ContainerState;
}
