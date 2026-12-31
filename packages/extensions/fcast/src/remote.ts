import type { RemotePlaybackConnectionState } from '@videojs/media';

const events = { connected: 'connect', connecting: 'connecting', disconnected: 'disconnect' };

/** Stable across sender changes because the store subscribes once per media attachment. */
export class FCastRemote extends EventTarget {
  readonly provider = 'fcast';
  #watchers = new Map<number, (available: boolean) => void>();
  #id = 0;
  #available = false;
  state: RemotePlaybackConnectionState = 'disconnected';

  constructor(readonly prompt: () => Promise<void>) {
    super();
  }

  async watchAvailability(callback: (available: boolean) => void) {
    const id = ++this.#id;

    this.#watchers.set(id, callback);
    callback(this.#available);
    return id;
  }

  async cancelWatchAvailability(id?: number) {
    if (id === undefined) this.#watchers.clear();
    else this.#watchers.delete(id);
  }

  update(state: RemotePlaybackConnectionState, available: boolean) {
    const changed = this.state !== state;

    this.state = state;

    if (this.#available !== available) {
      this.#available = available;

      for (const callback of this.#watchers.values()) callback(available);
    }

    if (changed) this.dispatchEvent(new Event(events[state]));
  }
}
