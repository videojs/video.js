/**
 * Mock base class of the React Native media adapter.
 *
 * Exercises: public members a class inherits through `extends`, from another file. Its own type parameter is filled by
 * the subclass's `extends` clause.
 */

declare const NATIVE_HANDLE: unique symbol;

/** Opaque handle. Exercises: a branded alias prints by name, because its one member is keyed by a symbol. */
export type NativeHandle = number & { readonly [NATIVE_HANDLE]: true };

export interface NativeMediaEvents {
  play: { type: string };
}

export class NativeMediaHost<Events> {
  static hosts = 0;

  #listeners = new Map<string, unknown>();
  protected surface: string | null = null;

  /** Subscribes to an event. */
  addEventListener<K extends keyof Events & string>(_type: K, _listener: (event: Events[K]) => void): void {}

  /** Stops the host. */
  destroy(): void {
    this.#listeners.clear();
  }

  /** Whether the host stopped. */
  get destroyed(): boolean {
    return false;
  }

  protected emit(_type: string): void {}
}
