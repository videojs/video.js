import type { AudioTrack, Level, Player } from '@openmoq/playa';
import type {
  AudioTrackLike,
  MediaAudioTrackCapability,
  MediaVideoRenditionCapability,
  MediaVideoTrackCapability,
  VideoRenditionLike,
  VideoTrackLike,
} from '@videojs/media';
import { noop } from '@videojs/utils/function';
import type { Constructor } from '@videojs/utils/types';

type OpenMoqEngineHost = EventTarget & {
  readonly engine: Player | null;
  detach(): void;
  destroy(): void;
};

type MediaTracksHost = OpenMoqEngineHost &
  MediaVideoTrackCapability &
  MediaAudioTrackCapability &
  MediaVideoRenditionCapability;

/**
 * Mirrors Playa levels into `videoRenditions` under one `main` track and its audio tracks into `audioTracks`; selection
 * goes to `setQuality()` / `selectAudioTrack()`. Needs `MediaTracksMixin` earlier in the chain.
 */
export function OpenMoqMediaTracksMixin<Base extends Constructor<MediaTracksHost>>(BaseClass: Base) {
  // SAFETY: `Base` extends `Constructor<MediaTracksHost>`; the mixin widens it to extend the class.
  class OpenMoqMediaTracks extends (BaseClass as Constructor<MediaTracksHost>) {
    #unsubscribes: (() => void)[] = [];
    #videoTrack: VideoTrackLike | null = null;
    // The level identity last sent to Playa, or undefined for auto.
    #requested: string | undefined;
    // The audio track id sent to Playa that it has not yet adopted or failed.
    #requestedAudio: string | undefined;

    constructor(...args: any[]) {
      super(...args);

      this.addEventListener('loadstart', this.#onLoadStart);
      this.addEventListener('loadedmetadata', this.#onLoadedMetadata);
      this.addEventListener('loadeddata', this.#seedActiveRendition);
      this.addEventListener('emptied', this.#reset);
      // Every error the adapter reports is fatal; a Player released by a failed load can still announce its levels.
      this.addEventListener('error', this.#reset);
      this.videoRenditions.addEventListener('change', this.#switchRendition);
      this.audioTracks.addEventListener('change', this.#switchAudioTrack);
    }

    detach() {
      this.#reset();

      super.detach();
    }

    destroy() {
      this.removeEventListener('loadstart', this.#onLoadStart);
      this.removeEventListener('loadedmetadata', this.#onLoadedMetadata);
      this.removeEventListener('loadeddata', this.#seedActiveRendition);
      this.removeEventListener('emptied', this.#reset);
      this.removeEventListener('error', this.#reset);
      this.videoRenditions.removeEventListener('change', this.#switchRendition);
      this.audioTracks.removeEventListener('change', this.#switchAudioTrack);

      super.destroy();
    }

    #onLoadStart = () => {
      this.#reset();

      const { engine } = this;
      if (!engine) return;

      this.#unsubscribes = [
        engine.on('levelsloaded', ({ levels }) => this.#mirrorLevels(levels)),
        engine.on('levelsloaded', () => this.#mirrorAudioTracks(engine)),
        engine.on('qualitychange', ({ level }) => this.#onQualityChange(engine, level)),
        engine.on('audiochange', () => this.#onAudioChange(engine)),
      ];
    };

    // Playa swaps its levels on catalog updates and selection changes without an event, so they are re-read first.
    #onQualityChange(engine: Player, level: Level) {
      this.#mirrorLevels(engine.levels);
      this.#setActiveRendition(level);
    }

    // Playa's `levelsloaded` fires after the adapter's `loadedmetadata`.
    #onLoadedMetadata = () => {
      const { engine } = this;
      if (!engine) return;

      this.#mirrorLevels(engine.levels);
      this.#mirrorAudioTracks(engine);
    };

    // The list keeps only insertion order, so renditions are re-added from the first mismatch on, keeping `selected` by
    // identity.
    #mirrorLevels(levels: readonly Level[]) {
      if (!this.#videoTrack && !levels.length) return;

      const videoTrack = (this.#videoTrack ??= this.#addMainTrack());
      const renditions = [...this.videoRenditions];

      const changedAt = renditions.findIndex((rendition, index) => !matchesLevel(rendition, levels[index]));
      const kept = changedAt === -1 ? renditions.length : changedAt;

      for (const rendition of renditions.slice(kept)) videoTrack.removeRendition(rendition);

      for (const level of levels.slice(kept)) {
        const previous = renditions.find((rendition) => rendition.id === levelIdentity(level));
        const rendition = addRendition(videoTrack, level);

        rendition.selected = previous?.selected ?? false;
      }

      // The pick was removed, which fires no `change`, or removed while the levels were empty. The list is on auto while
      // Playa is still pinned, so the switch is sent now.
      if (levels.length && this.videoRenditions.selectedIndex === -1 && this.#requested) this.#switchRendition();

      this.#seedActiveRendition();
    }

    #addMainTrack(): VideoTrackLike {
      const videoTrack = this.addVideoTrack('main');

      // Selected before renditions are added, or `addrendition` does not fire.
      videoTrack.selected = true;

      return videoTrack;
    }

    // Playa adopts its first level without an event, so it is read back at the first frame.
    #seedActiveRendition = () => {
      const { engine } = this;

      this.#setActiveRendition(engine?.levels[engine.currentLevel]);
    };

    #switchRendition = () => {
      const { engine } = this;
      if (!engine?.levels.length) return;

      const requested = this.videoRenditions[this.videoRenditions.selectedIndex]?.id;
      if (requested === this.#requested) return;

      // Playa renumbers its levels without an event, so the index is looked up now.
      const quality = requested ? engine.levels.findIndex((level) => levelIdentity(level) === requested) : 'auto';

      // Restored before re-reading, or the previous pin goes to auto.
      if (quality === -1) {
        this.#restoreSelection(engine, this.#requested);
        this.#mirrorLevels(engine.levels);
        return;
      }

      const previous = this.#requested;

      this.#requested = requested;

      engine.setQuality(quality).catch((cause) => {
        if (__DEV__) console.warn('[openmoq-video] Failed to switch the video rendition.', cause);

        if (engine === this.engine && requested === this.#requested) this.#restoreSelection(engine, previous);
      });
    };

    // After a failed switch Playa stays on the playing level with ABR off. The previous pick is re-selected, or auto when
    // it is gone.
    #restoreSelection(engine: Player, previous: string | undefined) {
      const renditions = [...this.videoRenditions];
      const index =
        previous && engine.levels.some((level) => levelIdentity(level) === previous)
          ? renditions.findIndex((rendition) => rendition.id === previous)
          : -1;

      // `selectedIndex` also clears the rejected pick; `rendition.selected` would not.
      this.#requested = renditions[index]?.id;
      this.videoRenditions.selectedIndex = index;

      if (index === -1) engine.setQuality('auto').catch(noop);
    }

    #setActiveRendition(level: Level | undefined) {
      const identity = level && levelIdentity(level);

      for (const rendition of this.videoRenditions) {
        rendition.active = rendition.id === identity;
      }
    }

    // Playa swaps its audio tracks on catalog updates and selection changes without an event, so they are re-read first.
    #onAudioChange(engine: Player) {
      this.#requestedAudio = undefined;
      this.#mirrorAudioTracks(engine);
    }

    #mirrorAudioTracks(engine: Player) {
      const tracks = engine.audioTracks;
      const audioTracks = [...this.audioTracks];
      const unchanged =
        audioTracks.length === tracks.length &&
        audioTracks.every((audioTrack, index) => matchesAudioTrack(audioTrack, tracks[index]));

      if (!unchanged) {
        this.#removeAudioTracks();

        for (const track of tracks) {
          const audioTrack = this.addAudioTrack('main', track.label, track.language ?? '');

          audioTrack.id = track.id;
        }
      }

      this.#markEnabledAudioTrack(engine);
    }

    #markEnabledAudioTrack(engine: Player) {
      const id = this.#currentAudioTrackId(engine);

      for (const audioTrack of this.audioTracks) {
        audioTrack.enabled = id !== undefined && audioTrack.id === id;
      }
    }

    // Playa's `currentAudioTrack` is -1 until its first `audiochange`.
    #currentAudioTrackId(engine: Player): string | undefined {
      return this.#requestedAudio ?? engine.audioTracks[engine.currentAudioTrack]?.id;
    }

    #switchAudioTrack = () => {
      const { engine } = this;
      if (!engine) return;

      const current = this.#currentAudioTrackId(engine);
      // `enabled` is not exclusive, so a newly enabled track wins. With none, the marks are restored: Playa cannot mute
      // audio by track or select a track without an id.
      const picked = [...this.audioTracks].find(
        (audioTrack) => audioTrack.enabled && audioTrack.id && audioTrack.id !== current
      );
      const requested = picked?.id;

      if (!requested) {
        this.#markEnabledAudioTrack(engine);
        return;
      }

      // Playa swaps its audio tracks without an event, so a pick it no longer has is re-read away.
      if (!engine.audioTracks.some((track) => track.id === requested)) {
        this.#mirrorAudioTracks(engine);
        return;
      }

      this.#requestedAudio = requested;
      this.#markEnabledAudioTrack(engine);

      // Playa rejects a track outside the current track's MSF alternate group.
      engine.selectAudioTrack(requested).catch((cause) => {
        if (__DEV__) console.warn('[openmoq-video] Failed to switch the audio track.', cause);

        if (engine === this.engine && requested === this.#requestedAudio) this.#restoreAudioTrack(engine);
      });
    };

    // After a failed switch Playa stays on the playing track.
    #restoreAudioTrack(engine: Player) {
      this.#requestedAudio = undefined;
      this.#markEnabledAudioTrack(engine);
    }

    #reset = () => {
      for (const unsubscribe of this.#unsubscribes) unsubscribe();

      this.#unsubscribes = [];
      this.#videoTrack = null;
      this.#requested = undefined;
      this.#requestedAudio = undefined;
      this.#removeVideoTracks();
      this.#removeAudioTracks();
    };

    // `removeVideoTrack` fires only `removetrack`, so the renditions are removed first.
    #removeVideoTracks() {
      for (const videoTrack of this.videoTracks) {
        for (const rendition of [...this.videoRenditions]) videoTrack.removeRendition(rendition);

        this.removeVideoTrack(videoTrack);
      }
    }

    #removeAudioTracks() {
      for (const audioTrack of [...this.audioTracks]) this.removeAudioTrack(audioTrack);
    }
  }

  // SAFETY: the subclass keeps every member of `Base` and only adds private state.
  return OpenMoqMediaTracks as unknown as Base;
}

function levelIdentity(level: Level): string {
  return level.id ?? level.trackName;
}

// Playa reports a missing size or bitrate as 0.
function toRendition(level: Level) {
  return {
    id: levelIdentity(level),
    width: level.width || undefined,
    height: level.height || undefined,
    codec: level.codec,
    bitrate: level.bitrate || undefined,
  };
}

function matchesLevel(rendition: VideoRenditionLike, level: Level | undefined): boolean {
  if (!level) return false;

  const { id, width, height, codec, bitrate } = toRendition(level);

  return (
    rendition.id === id &&
    rendition.width === width &&
    rendition.height === height &&
    rendition.codec === codec &&
    rendition.bitrate === bitrate
  );
}

function addRendition(videoTrack: VideoTrackLike, level: Level): VideoRenditionLike {
  const { id, width, height, codec, bitrate } = toRendition(level);
  const rendition = videoTrack.addRendition('', width, height, codec, bitrate);

  rendition.id = id;

  return rendition;
}

function matchesAudioTrack(audioTrack: AudioTrackLike, track: AudioTrack | undefined): boolean {
  if (!track) return false;

  return (
    audioTrack.id === track.id && audioTrack.label === track.label && audioTrack.language === (track.language ?? '')
  );
}
