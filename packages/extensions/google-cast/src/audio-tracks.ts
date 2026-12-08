import type { AudioTrackListLike } from '@videojs/media';

import { currentMedia, editTracksInfo, getRemoteTracks } from './utils';

export interface CastAudioTracksState {
  isCasting(): boolean;
  isMediaLoaded(): boolean;
}

/**
 * Keeps the receiver's audio track and the player's audio track list in step while casting. The receiver lists a
 * manifest's audio tracks itself, so each is paired with the local track of the same language and label: selecting a
 * local track switches the receiver, and a switch made on the receiver selects the local track.
 */
export class CastAudioTracks {
  #state: CastAudioTracksState;
  #list: AudioTrackListLike | null = null;
  /** The receiver lists a manifest's audio tracks after the media loaded, so their ids are watched. */
  #remoteKey = '';
  /** The receiver's active audio track as last seen, so only a change made on the receiver is taken on locally. */
  #remoteId: number | undefined;
  /** After a resumed session the receiver's track wins, until a local track takes it on. */
  #resumed = false;
  #editsPending = 0;
  #onChange = () => this.#updateRemote();
  #onAddTrack = () => this.#sync();

  constructor(state: CastAudioTracksState) {
    this.#state = state;
  }

  /** Follow `list`, the audio tracks the player lists, or none. */
  bind(list: AudioTrackListLike | null) {
    if (list === this.#list) return;

    this.#list?.removeEventListener('change', this.#onChange);
    this.#list?.removeEventListener('addtrack', this.#onAddTrack);
    this.#list = list;
    this.#list?.addEventListener('change', this.#onChange);
    this.#list?.addEventListener('addtrack', this.#onAddTrack);
    this.#sync();
  }

  /** A new load request went out, so the local track is sent once the receiver lists its own. */
  onLoad() {
    this.#resumed = false;
  }

  /** A session resumed after a page reload: take on the receiver's track. */
  onResume() {
    this.#resumed = true;
    this.#sync();
  }

  onMediaLoaded() {
    this.#remoteKey = getAudioTrackIdKey();
    this.#sync();
  }

  /** The receiver sent a media status. */
  onMediaUpdate() {
    const key = getAudioTrackIdKey();

    if (key !== this.#remoteKey) {
      this.#remoteKey = key;
      this.#sync();
      return;
    }

    const id = getActiveAudioTrackId();
    if (id === this.#remoteId) return;

    this.#remoteId = id;

    // A status from before a pending switch would undo it locally; the switch's own status follows.
    if (!this.#editsPending) this.#enableLocal(id);
  }

  onDisconnect() {
    this.#resumed = false;
    this.#remoteKey = '';
    this.#remoteId = undefined;
  }

  /** Line the local and receiver tracks up: the receiver's track after a resumed session, the local one otherwise. */
  #sync() {
    if (!this.#state.isCasting()) return;

    this.#remoteId = getActiveAudioTrackId();

    if (this.#resumed) {
      if (this.#enableLocal(this.#remoteId)) this.#resumed = false;

      return;
    }

    this.#updateRemote();
  }

  /** The receiver's audio tracks paired with the local tracks they play. */
  #pair() {
    const local = [...(this.#list ?? [])];

    return getRemoteAudioTracks().flatMap(({ language, name, trackId }) => {
      const track = local.find((l) => l.language === language && l.label === name);

      return track ? [{ trackId, track }] : [];
    });
  }

  /** Enable the local track paired with the receiver's `trackId`, reporting whether there was one. */
  #enableLocal(trackId: number | undefined) {
    const active = this.#pair().find((pair) => pair.trackId === trackId)?.track;
    if (!active || !this.#list) return false;

    for (const track of this.#list) track.enabled = track === active;

    return true;
  }

  async #updateRemote() {
    // Media that isn't loaded can't change tracks; loading it syncs them.
    if (!this.#state.isCasting() || !this.#state.isMediaLoaded() || this.#resumed) return;

    const enabled = this.#pair().find(({ track }) => track.enabled)?.trackId;
    const active = currentMedia()?.activeTrackIds ?? [];
    if (enabled === undefined || active.includes(enabled)) return;

    // Edits replace every active track, so the text tracks the receiver shows are kept.
    const audioIds = new Set(getRemoteAudioTracks().map(({ trackId }) => trackId));
    const next = [...active.filter((id) => !audioIds.has(id)), enabled];

    this.#editsPending++;

    try {
      await editTracksInfo(new chrome.cast.media.EditTracksInfoRequest(next));
    } catch (error) {
      console.error(error);
      // Keep the audio menu from claiming a track the receiver isn't playing.
      this.#enableLocal(getActiveAudioTrackId());
    } finally {
      this.#editsPending--;
    }
  }
}

function getRemoteAudioTracks() {
  return getRemoteTracks(chrome.cast.media.TrackType.AUDIO);
}

function getActiveAudioTrackId() {
  const active = currentMedia()?.activeTrackIds ?? [];

  return getRemoteAudioTracks().find(({ trackId }) => active.includes(trackId))?.trackId;
}

function getAudioTrackIdKey() {
  return getRemoteAudioTracks()
    .map(({ trackId }) => trackId)
    .join();
}
