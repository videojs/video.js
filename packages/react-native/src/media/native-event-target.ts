import type { EventLike } from '@videojs/media';
import { isUndefined } from '@videojs/utils/predicate';

type Listener = (event: never) => void;

/**
 * A minimal DOM-free `EventTargetLike` for the native track and rendition lists. Dispatches plain `EventLike` objects,
 * as the media contract specifies, since this package's `lib` has no `Event` to construct.
 *
 * @internal
 */
export class NativeEventTarget<Type extends string> {
  #listeners = new Map<string, Set<Listener>>();

  addEventListener(type: Type, listener: (event: never) => void, options?: { signal?: AbortSignal }): void {
    if (options?.signal?.aborted) return;

    let listeners = this.#listeners.get(type);

    if (isUndefined(listeners)) {
      listeners = new Set();
      this.#listeners.set(type, listeners);
    }

    listeners.add(listener);

    options?.signal?.addEventListener('abort', () => this.removeEventListener(type, listener), { once: true });
  }

  removeEventListener(type: Type, listener: (event: never) => void): void {
    this.#listeners.get(type)?.delete(listener);
  }

  dispatchEvent(event: EventLike): boolean {
    // Copy first so a listener that unsubscribes mid-dispatch doesn't mutate the set being iterated.
    for (const listener of [...(this.#listeners.get(event.type) ?? [])]) {
      (listener as (event: EventLike) => void)(event);
    }

    return true;
  }

  protected notify(type: Type): void {
    this.dispatchEvent({ type, timeStamp: Date.now() });
  }
}
