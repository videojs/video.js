import type { VideoRenditionLike, VideoRenditionListLike } from '@videojs/media';

import { NativeEventTarget } from './native-event-target';
import type { PlayerVideoRendition } from './NativeEngineStore';

type ListEvent = 'addrendition' | 'removerendition' | 'change' | 'activechange';

/** One rendition as the list last read it from native. Setting `selected` selects it, or returns to automatic. */
class NativeVideoRendition implements VideoRenditionLike {
  id: string | undefined;
  readonly width: number | undefined;
  readonly height: number | undefined;
  readonly bitrate: number | undefined;
  readonly frameRate: number | undefined;
  readonly codec: string | undefined;
  readonly active: boolean;
  readonly #selected: boolean;
  readonly #list: NativeVideoRenditionList;
  readonly #index: number;

  constructor(native: PlayerVideoRendition, list: NativeVideoRenditionList, index: number) {
    this.id = native.id;
    this.width = native.width;
    this.height = native.height;
    this.bitrate = native.bitrate;
    this.frameRate = native.frameRate;
    this.codec = native.codec;
    this.active = native.active;
    this.#selected = native.selected;
    this.#list = list;
    this.#index = index;
  }

  get selected(): boolean {
    return this.#selected;
  }

  set selected(value: boolean) {
    if (value) this.#list.selectedIndex = this.#index;
    else if (this.#selected) this.#list.selectedIndex = -1;
  }
}

/**
 * The react-native player's `videoRenditions`: a DOM-free `VideoRenditionListLike` over the native rendition snapshot.
 *
 * `@videojs/media`'s `VideoRenditionList` builds on the DOM's `EventTarget` and an `HTMLMediaElement`, neither of which
 * exists here. This one holds the renditions native last reported, re-read by `ReactNativeMedia` when native announces
 * a change and after a selection, so the indices stay stable between those points while a reader iterates.
 *
 * @internal
 */
export class NativeVideoRenditionList extends NativeEventTarget<ListEvent> implements VideoRenditionListLike {
  [index: number]: VideoRenditionLike;

  #renditions: NativeVideoRendition[] = [];
  readonly #read: () => readonly PlayerVideoRendition[];
  readonly #select: (index: number) => void;

  /**
   * @param read - Reads the native snapshot.
   * @param select - Selects an index, or `-1` for automatic, writing the selection into the snapshot before returning.
   */
  constructor(read: () => readonly PlayerVideoRendition[], select: (index: number) => void) {
    super();

    this.#read = read;
    this.#select = select;
  }

  get length(): number {
    return this.#renditions.length;
  }

  [Symbol.iterator](): Iterator<VideoRenditionLike> {
    return this.#renditions.values();
  }

  getRenditionById(id: string): VideoRenditionLike | null {
    return this.#renditions.find((rendition) => rendition.id === id) ?? null;
  }

  /** `-1` while selection is automatic. */
  get selectedIndex(): number {
    return this.#renditions.findIndex((rendition) => rendition.selected);
  }

  set selectedIndex(index: number) {
    if (index === this.selectedIndex) return;

    this.#select(index);
    this.refresh();
    this.notify('change');
  }

  /** Re-reads the native snapshot, replacing the renditions and their indices. */
  refresh(): void {
    const previousLength = this.#renditions.length;

    this.#renditions = this.#read().map((native, index) => new NativeVideoRendition(native, this, index));
    this.#renditions.forEach((rendition, index) => {
      this[index] = rendition;
    });

    for (let index = this.#renditions.length; index < previousLength; index++) delete this[index];
  }

  /** Re-reads the snapshot, then announces what native reported changed. */
  sync(type: 'change' | 'activechange'): void {
    this.refresh();
    this.notify(type);
  }
}
