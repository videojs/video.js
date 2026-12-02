import type { AudioRenditionLike, AudioTrackLike, AudioTrackListLike } from '@videojs/media';

import { NativeEventTarget } from './native-event-target';
import type { PlayerAudioTrack } from './NativeEngineStore';

type ListEvent = 'addtrack' | 'removetrack' | 'change';

/** One audio track as the list last read it from native. Enabling it switches playback to it. */
class NativeAudioTrack implements AudioTrackLike {
  id: string | undefined;
  readonly kind: string | undefined;
  readonly label: string;
  readonly language: string;
  readonly #enabled: boolean;
  readonly #list: NativeAudioTrackList;
  readonly #index: number;

  constructor(native: PlayerAudioTrack, list: NativeAudioTrackList, index: number) {
    this.id = native.id;
    this.kind = native.kind;
    this.label = native.label;
    this.language = native.language;
    this.#enabled = native.enabled;
    this.#list = list;
    this.#index = index;
  }

  get enabled(): boolean {
    return this.#enabled;
  }

  /**
   * Native plays one audio track at a time, so enabling one disables the rest. Disabling the playing track has no
   * native equivalent and is ignored: there would be nothing left to play.
   */
  set enabled(value: boolean) {
    if (value) this.#list.enable(this.#index);
  }

  // Tracks come from the manifest; a native player can't add renditions to one.
  addRendition(): AudioRenditionLike {
    throw new Error('@videojs/react-native: audio track renditions come from the source and cannot be added.');
  }

  removeRendition(): void {
    throw new Error('@videojs/react-native: audio track renditions come from the source and cannot be removed.');
  }
}

/**
 * The react-native player's `audioTracks`: a DOM-free `AudioTrackListLike` over the native audio track snapshot.
 *
 * Holds the tracks native last reported, re-read by `ReactNativeMedia` when native announces a change and after a
 * selection, so the indices stay stable between those points while a reader iterates.
 *
 * @internal
 */
export class NativeAudioTrackList extends NativeEventTarget<ListEvent> implements AudioTrackListLike {
  [index: number]: AudioTrackLike;

  #tracks: NativeAudioTrack[] = [];
  readonly #read: () => readonly PlayerAudioTrack[];
  readonly #select: (index: number) => void;

  /**
   * @param read - Reads the native snapshot.
   * @param select - Switches to an index, writing the selection into the snapshot before returning.
   */
  constructor(read: () => readonly PlayerAudioTrack[], select: (index: number) => void) {
    super();

    this.#read = read;
    this.#select = select;
  }

  get length(): number {
    return this.#tracks.length;
  }

  [Symbol.iterator](): Iterator<AudioTrackLike> {
    return this.#tracks.values();
  }

  getTrackById(id: string): AudioTrackLike | null {
    return this.#tracks.find((track) => track.id === id) ?? null;
  }

  /** Switches playback to the track at `index`. */
  enable(index: number): void {
    if (this.#tracks[index]?.enabled !== false) return;

    this.#select(index);
    this.refresh();
    this.notify('change');
  }

  /** Re-reads the native snapshot, replacing the tracks and their indices. */
  refresh(): void {
    const previousLength = this.#tracks.length;

    this.#tracks = this.#read().map((native, index) => new NativeAudioTrack(native, this, index));
    this.#tracks.forEach((track, index) => {
      this[index] = track;
    });

    for (let index = this.#tracks.length; index < previousLength; index++) delete this[index];
  }

  /** Re-reads the snapshot, then announces that native reported a change. */
  sync(): void {
    this.refresh();
    this.notify('change');
  }
}
