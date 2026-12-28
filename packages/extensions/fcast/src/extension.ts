import type { ExtensionPlayer, MediaOverride, PlayerTarget } from '@videojs/core/dom';
import { resolveMimeType } from '@videojs/media';
import { getMediaElement, type HTMLMediaTargetLike } from '@videojs/media/dom';
import { noop } from '@videojs/utils/function';

import { FCastPlayback } from './playback';
import { FCastRemote } from './remote';
import type { FCastLoadRequest, FCastSender, FCastSnapshot } from './sender';

/** @experimental */
export interface FCastExtensionProps {
  /** Application-owned FCast v4 sender. */
  sender?: FCastSender | undefined;
  /** Receiver-accessible HTTP(S) source. Defaults to the media URL. */
  src?: string | undefined;
  /** MIME type for URLs without a recognizable extension. */
  contentType?: string | undefined;
}

/** Routes the player's Cast control and connected playback to an FCast v4 sender. @experimental */
export class FCastExtension implements FCastExtensionProps {
  static readonly defaultProps: FCastExtensionProps = { sender: undefined, src: undefined, contentType: undefined };

  #player?: ExtensionPlayer;
  #sender: FCastSender | undefined;
  #media: HTMLMediaTargetLike | null = null;
  #src: string | undefined;
  #contentType: string | undefined;
  #remote = new FCastRemote(async () => {
    const sender = this.#sender;

    if (!sender || !this.#media || this.#media.disableRemotePlayback) {
      throw new DOMException('FCast is unavailable.', 'NotSupportedError');
    }

    if (sender.snapshot.connection !== 'disconnected') return sender.disconnect();

    if (!this.#source()) throw new DOMException('No castable source.', 'NotSupportedError');

    return sender.prompt();
  });
  #idle = { remote: this.#remote };
  #active: FCastPlayback | null = null;
  #snapshot: FCastSnapshot | null = null;
  #loaded: Pick<FCastLoadRequest, 'url' | 'contentType'> | null = null;
  #load = 0;
  #resumeOnFailure = false;

  constructor(props: FCastExtensionProps = {}) {
    Object.assign(this, props);
  }

  /** @internal */
  connect(player: ExtensionPlayer) {
    this.#player = player;
  }

  /** @internal */
  attach({ media }: PlayerTarget) {
    if (this.#media === media) return;

    this.detach();
    // SAFETY: the web player resolves native media and adapters to this target surface.
    this.#media = media as HTMLMediaTargetLike;

    for (const type of ['loadstart', 'sourcechange', 'emptied']) this.#media.addEventListener(type, this.#followSource);

    this.#subscribe();
  }

  /** @internal */
  detach() {
    const media = this.#media;
    if (!media) return;

    for (const type of ['loadstart', 'sourcechange', 'emptied']) media.removeEventListener(type, this.#followSource);

    this.#unsubscribe(false);
    this.#media = null;
  }

  /** @internal */
  destroy() {
    this.detach();
  }

  /** @internal */
  get mediaOverride(): MediaOverride {
    return this.#active ?? this.#idle;
  }

  get sender() {
    return this.#sender;
  }

  set sender(value: FCastSender | undefined) {
    if (this.#sender === value) return;

    this.#unsubscribe();
    this.#sender = value;
    this.#subscribe();
  }

  get src() {
    return this.#src;
  }

  set src(value: string | undefined) {
    this.#src = value;
    this.#sync();
  }

  get contentType() {
    return this.#contentType;
  }

  set contentType(value: string | undefined) {
    this.#contentType = value;
    this.#sync();
  }

  #subscribe() {
    if (!this.#media) return;

    this.#sender?.addEventListener('change', this.#onChange);
    this.#sender?.addEventListener('error', this.#error);
    this.#sync();
  }

  #unsubscribe(resume = true) {
    const sender = this.#sender;
    if (!sender || !this.#media) return;

    sender.removeEventListener('change', this.#onChange);
    sender.removeEventListener('error', this.#error);
    this.#release(resume);
    this.#remote.update('disconnected', false);

    if (sender.snapshot.connection !== 'disconnected') void sender.disconnect().catch(noop);
  }

  #source() {
    const media = this.#media;
    if (!media) return null;

    const element = getMediaElement(media);
    const fallback = element && (media.src || media.currentSrc || element.querySelector('source')?.src);
    const src = this.#src || fallback;
    if (!src) return null;

    let url: URL;

    try {
      url = new URL(src, element?.baseURI ?? document.baseURI);
    } catch {
      return null;
    }

    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;

    const type = Array.from(element?.querySelectorAll('source') ?? []).find((source) => source.src === url.href)?.type;
    const contentType = this.#contentType || type || resolveMimeType(url.href);

    return contentType ? { url: url.href, contentType } : null;
  }

  // Progress updates need no DOM source lookup while the attached source stays the same.
  #onChange = () => this.#sync(this.#loaded ?? this.#source());
  #followSource = () => this.#sync();

  #sync(source = this.#source()) {
    const media = this.#media;
    const sender = this.#sender;
    if (!media || !sender) return;

    const next = sender.snapshot;
    const enabled = !!source && !media.disableRemotePlayback;

    if (next.connection !== 'connected') {
      this.#release();
      this.#remote.update(next.connection, enabled && (next.available || next.connection === 'connecting'));
      return;
    }

    if (!enabled || next.protocolVersion !== 4) {
      this.#release();
      this.#remote.update('disconnected', false);
      this.#report(new Error(!enabled ? 'No castable source.' : 'FCast v4 is required.'));
      void sender.disconnect().catch(this.#report);
      return;
    }

    const previous = this.#snapshot;

    this.#snapshot = next;

    if (!this.#active) {
      this.#resumeOnFailure = !media.paused;
      const playback = new FCastPlayback(this.#remote, sender, media, media.volume, (error) => {
        if (playback === this.#active) this.#report(error);
      });

      this.#active = playback;
    } else {
      this.#active.rememberVolume(next.volume);
    }

    this.#remote.update('connected', true);

    if (source.url !== this.#loaded?.url || source.contentType !== this.#loaded.contentType) {
      this.#loaded = source;
      const load = ++this.#load;
      const paused = previous?.paused ?? media.paused;
      const volume = previous?.volume ?? (media.muted ? 0 : media.volume);
      const speed = previous?.speed ?? media.playbackRate;
      const time = previous ? 0 : media.currentTime;

      media.pause();
      void sender.load({ ...source, paused, volume, speed, time, title: this.#player?.title }).catch((error) => {
        if (this.#load !== load) return;

        this.#report(error);
        void sender.disconnect().catch(this.#report);
      });
    }

    if (previous?.duration !== next.duration) this.#emit('durationchange');

    if (previous?.currentTime !== next.currentTime) this.#emit('timeupdate');

    if (previous?.speed !== next.speed) this.#emit('ratechange');

    if (previous?.volume !== next.volume) this.#emit('volumechange');

    if (previous?.paused !== next.paused) this.#emit(next.paused ? 'pause' : 'play');

    if (previous?.playbackState !== next.playbackState) {
      if (next.playbackState === 'buffering') this.#emit('waiting');

      if (next.playbackState === 'playing') this.#emit('playing');

      if (next.playbackState === 'ended') this.#emit('ended');
    }
  }

  #release(resume = true) {
    const last = this.#snapshot;
    const media = this.#media;
    if (!last || !media) return;

    this.#load++;
    const active = this.#active;

    this.#active = null;
    this.#snapshot = null;
    this.#loaded = null;
    active?.finishSeek();

    if (!resume) return;

    if (last.playbackState !== 'idle' && Number.isFinite(last.currentTime)) media.currentTime = last.currentTime;

    this.#emit('timeupdate');
    this.#emit('durationchange');
    this.#emit('ratechange');
    this.#emit('volumechange');
    this.#emit('pause');

    const resumeLocal = last.playbackState === 'idle' ? this.#resumeOnFailure : !last.paused;

    if (resumeLocal && last.playbackState !== 'ended') void media.play().catch(noop);
  }

  #emit(type: string) {
    this.#media?.dispatchEvent(new Event(type));
  }

  #error = (event: Event) =>
    this.#report(event instanceof CustomEvent ? event.detail : new Error('FCast sender error.'));

  #report = (detail: Error) => {
    this.#media?.dispatchEvent(new CustomEvent('fcasterror', { detail, bubbles: true, composed: true }));
  };
}
