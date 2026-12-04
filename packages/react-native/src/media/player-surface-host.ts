import type { EventLike, EventTargetLike } from '@videojs/media';
import type { HostInstance } from 'react-native';

import { Event, EventTarget } from './event-target';
import type { NativeEvents } from './native-capability';

/**
 * The Fabric view's host instance — what a ref on `PlayerViewNativeComponent` hands back.
 *
 * Concrete on purpose: there is exactly one surface kind today. If a second appears (system chrome, an audio-only no-op
 * surface), introduce a `PlayerSurfaceLike` interface and make the host generic over `Target extends
 * PlayerSurfaceLike`, mirroring how `HTMLMediaElementHost` takes `Target extends HTMLMediaTargetLike`.
 */
export type PlayerSurface = HostInstance;

/**
 * Base for react-native media adapters: an `EventTargetLike` emitter plus the attach/detach/destroy lifecycle.
 *
 * Unlike `HTMLMediaElementHost`, this does not forward the media contract to its target. An `HTMLMediaElement` _is_ the
 * playback engine and owns `paused`/`currentTime`, so the web host can delegate reads to it. A Fabric view owns no
 * playback state — it renders frames for a handle — so subclasses read state from the native engine behind the handle
 * instead.
 */
export class PlayerSurfaceHost<Events extends { [K in keyof Events]: EventLike } = NativeEvents>
  extends EventTarget<Events>
  implements EventTargetLike<Events>
{
  #surface: PlayerSurface | null = null;
  #destroyed = false;

  protected get surface(): PlayerSurface | null {
    return this.#surface;
  }

  protected get destroyed(): boolean {
    return this.#destroyed;
  }

  // An `EventTarget` can't drop its listeners, so a destroyed host stops delivering to them instead.
  /**
   * Calls the listeners added for `event.type`, as React Native's `EventTarget` does. After `destroy()` it calls none
   * and returns `true`.
   */
  override dispatchEvent(event: EventLike): boolean {
    return this.#destroyed || super.dispatchEvent(event);
  }

  /** Emit a contract event. Subclasses call this from their native event demux. */
  protected emit(type: keyof Events & string): void {
    this.dispatchEvent(new Event(type));
  }

  /**
   * Record the surface rendering this player.
   *
   * Bookkeeping only today: native already binds surfaces itself when the Fabric view mounts with a `playerHandle` —
   * Android keeps a LIFO `ArrayDeque<SurfaceView>` in `PlayerEngine`, iOS has `attachLayer`/`detachLayer`, and neither
   * is exposed on the TurboModule. The seam exists for `EngineAdapter` conformance, parity with the web hooks, and as
   * the place any JS-side multi-surface policy would go.
   */
  attach(surface: PlayerSurface): void {
    if (this.#destroyed || this.#surface === surface) return;

    this.#surface = surface;
  }

  /** Clears the surface recorded by `attach`. */
  detach(): void {
    this.#surface = null;
  }

  /** Detaches the surface and removes every listener. Safe to call more than once. */
  destroy(): void {
    if (this.#destroyed) return;

    this.#destroyed = true;
    this.detach();
  }
}
