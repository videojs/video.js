import type { FCastRemote } from './remote';
import type { FCastSender } from './sender';

/** Connected media members. Read receiver state directly, including changes made by other senders. */
export class FCastPlayback {
  readonly remote: FCastRemote;
  #sender: FCastSender;
  #media: EventTarget;
  #report: (error: Error) => void;
  #volume: number;
  #pending: Promise<void> | null = null;

  constructor(
    remote: FCastRemote,
    sender: FCastSender,
    media: EventTarget,
    volume: number,
    report: (error: Error) => void
  ) {
    this.remote = remote;
    this.#sender = sender;
    this.#media = media;
    this.#volume = volume || 1;
    this.#report = report;
  }

  rememberVolume(volume: number) {
    if (volume > 0) this.#volume = volume;
  }

  play() {
    return this.#sender.play();
  }

  pause() {
    void this.#sender.pause().catch(this.#report);
  }

  get paused() {
    return this.#sender.snapshot.paused;
  }

  get ended() {
    return this.#sender.snapshot.playbackState === 'ended';
  }

  get readyState() {
    return this.#sender.snapshot.playbackState === 'buffering' ? 2 : 3;
  }

  get duration() {
    return this.#sender.snapshot.duration;
  }

  get currentTime() {
    return this.#sender.snapshot.currentTime;
  }

  set currentTime(value: number) {
    const pending = this.#sender.seek(value);

    this.#pending = pending;
    this.#media.dispatchEvent(new Event('seeking'));
    void pending.catch(this.#report).finally(() => {
      if (this.#pending === pending) this.finishSeek();
    });
  }

  get seeking() {
    return !!this.#pending;
  }

  // The store waits for seeked even when the sender rejects or disconnects.
  finishSeek() {
    if (!this.#pending) return;

    this.#pending = null;
    this.#media.dispatchEvent(new Event('seeked'));
  }

  get playbackRate() {
    return this.#sender.snapshot.speed;
  }

  set playbackRate(value: number) {
    void this.#sender.setSpeed(value).catch(this.#report);
  }

  get muted() {
    return this.#sender.snapshot.volume === 0;
  }

  set muted(value: boolean) {
    void this.#sender.setVolume(value ? 0 : this.#volume).catch(this.#report);
  }

  get volume() {
    return this.#sender.snapshot.volume || this.#volume;
  }

  set volume(value: number) {
    void this.#sender.setVolume(value).catch(this.#report);
  }
}
