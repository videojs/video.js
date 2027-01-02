import type { Media } from '@videojs/media';
import { isString } from '@videojs/utils/predicate';

import type { PlayerTarget } from '../player';
import type { ExtensionPlayer, PlayerExtension, PlayerExtensionConstructor } from './extension';
import { createMediaFacade } from './media';

/** The slice of a player store the coordinator follows. */
interface FollowedStore {
  readonly state: object;
  subscribe(callback: () => void): () => void;
}

/** Whether `extension` can take over media members, as opposed to only observing the player. */
function overridesMedia(extension: PlayerExtension | undefined): boolean {
  return !!extension && 'mediaOverride' in extension;
}

/** Options for {@link PlayerExtensionCoordinator.register}. */
export interface RegisterExtensionOptions {
  /**
   * Attach the extension to the current target right away. Pass `false` when the caller resolves the media itself and
   * attaches once it settles: a React remount hands a new media over in the same commit the extension registers in,
   * while the target still points at the media being replaced, so attaching now would hand the extension that media.
   *
   * @default true
   */
  attach?: boolean;
}

/**
 * Holds one extension per class for a player and keeps them attached to the player's current media.
 *
 * Create one per player, and call {@link PlayerExtensionCoordinator.start} outside render when the player is connected
 * to the page: that time is the player's `initTime`. The coordinator outlives any store the player replaces. Registered
 * extensions connect to its {@link ExtensionPlayer}. The player wraps its media with
 * {@link PlayerExtensionCoordinator.getStoreMedia} before attaching the store, and re-attaches the store whenever
 * `onChange` fires so features re-read members an extension now owns (such as `remote`). The player also has it
 * {@link PlayerExtensionCoordinator.followStore | follow} the store it attaches, which keeps the player's `title`
 * current for extensions.
 *
 * @internal
 */
export class PlayerExtensionCoordinator {
  readonly #extensions = new Map<PlayerExtensionConstructor, PlayerExtension>();
  // One facade per media, so `store.target.media` stays the same object across store re-attaches.
  readonly #facades = new WeakMap<Media, Media>();
  // The extensions attached to the current target: a registration deferred by its caller is not in it yet.
  readonly #attached = new Set<PlayerExtension>();
  readonly #playerListeners = new Set<() => void>();
  // Handed to extensions as a read-only `ExtensionPlayer`; only the coordinator writes it.
  #player: { -readonly [Key in keyof ExtensionPlayer]: ExtensionPlayer[Key] } | null = null;
  #title = '';
  readonly #onChange: () => void;
  #target: PlayerTarget | null = null;

  /** @param onChange - Called after an extension that overrides media members is registered or released. */
  constructor(onChange: () => void) {
    this.#onChange = onChange;
  }

  start(): void {
    this.#getPlayer();
  }

  get size(): number {
    return this.#extensions.size;
  }

  get<T extends PlayerExtension>(Extension: PlayerExtensionConstructor<T>): T | undefined {
    return this.#extensions.get(Extension) as T | undefined;
  }

  /**
   * Register `extension`, replacing any earlier instance of the same class: connect it to the player and, unless
   * {@link RegisterExtensionOptions.attach} is `false`, attach it to the current target. Returns a release callback that
   * only removes this exact instance.
   */
  register(extension: PlayerExtension, { attach = true }: RegisterExtensionOptions = {}): () => void {
    const Extension = extension.constructor as PlayerExtensionConstructor;
    const previous = this.#extensions.get(Extension);

    if (previous !== extension) {
      if (previous) this.#leave(previous);

      this.#extensions.set(Extension, extension);
      extension.connect?.(this.#getPlayer());

      if (attach && this.#target) this.#attachToTarget(extension, this.#target);

      if (overridesMedia(previous) || overridesMedia(extension)) this.#onChange();
    }

    return () => this.#release(extension);
  }

  /**
   * Attach every extension to `target`. Extensions follow the media: a target with the same media is recorded without
   * re-attaching the extensions already on it, so a container change never restarts an extension's session, and one
   * registered since the last attach only now attaches.
   */
  attach(target: PlayerTarget): void {
    if (this.#target?.media === target.media) {
      this.#target = target;

      for (const extension of this.#extensions.values()) {
        if (!this.#attached.has(extension)) this.#attachToTarget(extension, target);
      }

      return;
    }

    this.detach();
    this.#target = target;

    for (const extension of this.#extensions.values()) {
      this.#attachToTarget(extension, target);
    }
  }

  detach(): void {
    if (!this.#target) return;

    for (const extension of this.#attached) {
      extension.detach?.();
    }

    this.#attached.clear();
    this.#target = null;
  }

  /** Detach, disconnect, and drop every registration. Extensions are destroyed by their owners, not here. */
  destroy(): void {
    this.detach();

    for (const extension of this.#extensions.values()) {
      extension.disconnect?.();
    }

    this.#extensions.clear();
  }

  /**
   * Keep the player's `title` in step with `store`'s resolved title, telling the player's subscribers when it changes.
   * Returns a callback that stops following; the last title stays until another store is followed.
   */
  followStore(store: FollowedStore): () => void {
    const sync = () => this.#setTitle((store.state as { title?: unknown }).title);

    sync();

    return store.subscribe(sync);
  }

  /**
   * The media as the store should see it: `media` itself unless a registered extension can override media members,
   * otherwise a facade that routes each member through the extensions' overrides first.
   */
  getStoreMedia<T extends Media>(media: T): T {
    if (!this.#hasMediaOverrides()) return media;

    let facade = this.#facades.get(media);

    if (!facade) {
      facade = createMediaFacade(media, () => this.#extensions.values());
      this.#facades.set(media, facade);
    }

    // SAFETY: facades are keyed by the media they wrap, and a facade over a `T` is a `T`.
    return facade as T;
  }

  #getPlayer(): ExtensionPlayer {
    return (this.#player ??= {
      initTime: Date.now(),
      title: this.#title,
      subscribe: (callback) => {
        this.#playerListeners.add(callback);

        return () => this.#playerListeners.delete(callback);
      },
    });
  }

  #setTitle(value: unknown): void {
    const title = isString(value) ? value : '';
    if (title === this.#title) return;

    this.#title = title;

    if (this.#player) this.#player.title = title;

    for (const listener of this.#playerListeners) {
      listener();
    }
  }

  #hasMediaOverrides(): boolean {
    for (const extension of this.#extensions.values()) {
      if (overridesMedia(extension)) return true;
    }

    return false;
  }

  #release(extension: PlayerExtension): void {
    const Extension = extension.constructor as PlayerExtensionConstructor;
    if (this.#extensions.get(Extension) !== extension) return;

    this.#extensions.delete(Extension);
    this.#leave(extension);

    if (overridesMedia(extension)) this.#onChange();
  }

  /** Undo `register` for an extension that is no longer registered: detach it from the media, then disconnect it. */
  #leave(extension: PlayerExtension): void {
    if (this.#attached.delete(extension)) extension.detach?.();

    extension.disconnect?.();
  }

  /** Attach `extension` to `target` and record it as attached. */
  #attachToTarget(extension: PlayerExtension, target: PlayerTarget): void {
    extension.attach?.(target);
    this.#attached.add(extension);
  }
}
