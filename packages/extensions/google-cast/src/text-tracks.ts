import type { TextTrackLike } from '@videojs/media';
import type { HTMLMediaTargetLike } from '@videojs/media/dom';
import { isCaptionOrSubtitleTrack } from '@videojs/utils/dom';

import {
  type CastTrackState,
  currentMedia,
  editActiveTracks,
  getRemoteTracks,
  getTrackIdKey,
  pairRemoteTracks,
} from './utils';

export interface CastTextTracksState extends CastTrackState {
  /** Whether the receiver has the source the page plays, so its sidecar tracks can be compared with the page's. */
  isSourceLoaded(): boolean;
  /** Send a new load request, the only way to add or remove tracks on the receiver. */
  reload(): void;
}

/**
 * Keeps the receiver's captions and the page's caption and subtitle tracks in step while casting. Sidecar `<track>`
 * files go to the receiver with the load request, and a manifest's tracks are listed by the receiver itself; both are
 * paired with the local track of the same language and label, so showing one locally shows it on the receiver.
 */
export class CastTextTracks {
  #state: CastTextTracksState;
  #target: HTMLMediaTargetLike | null = null;
  // The list subscribed on bind; the target may drop or swap its own before it unbinds.
  #list: HTMLMediaTargetLike['textTracks'] | null = null;
  /** The sidecar tracks sent to the receiver, or `null` when they came from an earlier page that resumed the session. */
  #castTrackKey: string | null = null;
  /** The receiver's active track ids after a resumed session, until a local track takes them on. */
  #resumedTrackIds: number[] | null = null;
  /** The receiver can list a manifest's text tracks after the media loaded, so their ids are watched. */
  #remoteKey = '';
  #onChange = () => this.#updateRemote();
  #onListChange = () => this.#sync();

  constructor(state: CastTextTracksState) {
    this.#state = state;
  }

  /** Follow the text tracks of `target`, or none. */
  bind(target: HTMLMediaTargetLike | null) {
    this.#list?.removeEventListener('change', this.#onChange);
    this.#list?.removeEventListener('addtrack', this.#onListChange);
    this.#list?.removeEventListener('removetrack', this.#onListChange);
    this.#target = target;
    this.#list = target?.textTracks ?? null;
    this.#list?.addEventListener('change', this.#onChange);
    this.#list?.addEventListener('addtrack', this.#onListChange);
    this.#list?.addEventListener('removetrack', this.#onListChange);
  }

  /** The sidecar tracks a load request sends, with the one the page shows as active. */
  createLoadTracks() {
    const sidecars = this.#getSidecarTracks();
    const { Track, TrackType, TextTrackType } = chrome.cast.media;
    const activeTrackIds: number[] = [];

    this.#castTrackKey = getSidecarKey(sidecars);

    const tracks = sidecars.map((el, i) => {
      const trackId = i + 1;

      if (!activeTrackIds.length && el.track.mode === 'showing') activeTrackIds.push(trackId);

      const track = new Track(trackId, TrackType.TEXT);

      track.trackContentId = el.src;
      track.trackContentType = 'text/vtt';
      track.subtype = el.kind === 'captions' ? TextTrackType.CAPTIONS : TextTrackType.SUBTITLES;
      track.name = el.label;
      track.language = el.srclang;
      return track;
    });

    return { tracks, activeTrackIds };
  }

  /** A new load request is on its way. */
  onLoad() {
    this.#resumedTrackIds = null;
  }

  /** A session resumed after a page reload: take on the receiver's captions before the local ones go over them. */
  onResume() {
    this.#castTrackKey = null;
    this.#resumedTrackIds = currentMedia()?.activeTrackIds ?? [];
    this.#applyResumed();
  }

  onMediaLoaded() {
    this.#remoteKey = getTextTrackIdKey();
    this.#sync();
  }

  /** The receiver sent a media status. */
  onMediaUpdate() {
    const key = getTextTrackIdKey();
    if (key === this.#remoteKey) return;

    this.#remoteKey = key;
    this.#sync();
  }

  onDisconnect() {
    this.#resumedTrackIds = null;
  }

  #sync() {
    // Tracks can only be added to or removed from the receiver with a new load request.
    if (this.#haveSidecarTracksChanged()) {
      this.#state.reload();
      return;
    }

    this.#applyResumed();
    this.#updateRemote();
  }

  /**
   * Caption and subtitle `<track>` children with a file, which the receiver only gets through the load request.
   * Manifest tracks are left out because the receiver reads them from the stream; `#pair()` syncs both kinds. Embeds
   * have no children to query.
   */
  #getSidecarTracks() {
    return [...(this.#target?.querySelectorAll?.<HTMLTrackElement>('track') ?? [])].filter(
      (el) => el.src && isCaptionOrSubtitleTrack(el)
    );
  }

  /** Whether the page's sidecar tracks differ from the ones the receiver has. */
  #haveSidecarTracksChanged() {
    // A source change sends its own tracks.
    if (!this.#state.isCasting() || !this.#state.isMediaLoaded() || !this.#state.isSourceLoaded()) return false;

    const sidecars = this.#getSidecarTracks();

    if (this.#castTrackKey === null) {
      // Only side-loaded tracks have a content id on the receiver, so only sidecars it's missing count.
      const remote = new Set(getRemoteTextTracks().map(({ trackContentId }) => trackContentId));

      return !sidecars.every((el) => remote.has(el.src));
    }

    return getSidecarKey(sidecars) !== this.#castTrackKey;
  }

  /** The receiver's text tracks paired with the local tracks they show. */
  #pair() {
    return pairRemoteTracks(chrome.cast.media.TrackType.TEXT, [...(this.#list ?? [])].filter(isCaptionOrSubtitleTrack));
  }

  /** The local track paired with one of the receiver's active track ids. */
  #findLocal(ids: readonly number[]) {
    return this.#pair().find(({ trackId }) => ids.includes(trackId))?.track;
  }

  /** After a resumed session, wait for the local track the receiver shows before showing it. */
  #applyResumed() {
    const ids = this.#resumedTrackIds;
    if (!ids) return;

    const active = this.#findLocal(ids);
    // The receiver shows a track the page hasn't added yet.
    if (!active && getRemoteTextTracks().some(({ trackId }) => ids.includes(trackId))) return;

    this.#resumedTrackIds = null;
    this.#showLocal(active);
  }

  /** Show `active` and turn the other local captions off. */
  #showLocal(active: TextTrackLike | undefined) {
    if (!this.#list) return;

    for (const track of [...this.#list].filter(isCaptionOrSubtitleTrack)) {
      if (track === active) track.mode = 'showing';
      else if (track.mode === 'showing') track.mode = 'disabled';
    }
  }

  async #updateRemote() {
    // Media that isn't loaded can't change tracks; loading it syncs them.
    if (!this.#state.isCasting() || !this.#state.isMediaLoaded() || !this.#list) return;

    const matched = this.#pair().map(({ trackId, track }) => ({ trackId, mode: track.mode }));

    const hidden = new Set(matched.filter((m) => m.mode !== 'showing').map((m) => m.trackId));
    const showing = matched.find((m) => m.mode === 'showing')?.trackId;

    const active = currentMedia()?.activeTrackIds ?? [];
    const next = new Set(active.filter((id) => !hidden.has(id)));

    if (showing) next.add(showing);

    if (next.size === active.length && active.every((id) => next.has(id))) return;

    // Keep the captions menu from claiming captions the receiver isn't showing.
    await editActiveTracks([...next], () => this.#showLocal(this.#findLocal(currentMedia()?.activeTrackIds ?? [])));
  }
}

function getRemoteTextTracks() {
  return getRemoteTracks(chrome.cast.media.TrackType.TEXT);
}

function getTextTrackIdKey() {
  return getTrackIdKey(chrome.cast.media.TrackType.TEXT);
}

function getSidecarKey(tracks: HTMLTrackElement[]) {
  return tracks.map((el) => el.src).join('\n');
}
