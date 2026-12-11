import { STATS_INTERVAL, StatsCore, type StatsMediaState, type StatsReading } from '@videojs/core';

/**
 * Reads the stats every {@link STATS_INTERVAL} while active, for an element that provides them to its parts.
 *
 * @internal
 */
export class StatsReader {
  readonly #core = new StatsCore();
  readonly #onRead: (reading: StatsReading | undefined) => void;
  #media: StatsMediaState | undefined;
  #timer: ReturnType<typeof setInterval> | undefined;

  constructor(onRead: (reading: StatsReading | undefined) => void) {
    this.#onRead = onRead;
  }

  /** Start reading while `active` and there's a player to read, and stop otherwise. */
  sync(media: StatsMediaState | undefined, active: boolean): void {
    this.#media = media;

    if (!media || !active) {
      this.stop();
      return;
    }

    if (this.#timer !== undefined) return;

    this.#timer = setInterval(this.#refresh, STATS_INTERVAL);
    void this.#refresh();
  }

  /** Stop reading, and forget the figures and their history. */
  stop(): void {
    if (this.#timer === undefined) return;

    clearInterval(this.#timer);
    this.#timer = undefined;
    this.#core.reset();
    this.#onRead(undefined);
  }

  #refresh = async (): Promise<void> => {
    const media = this.#media;
    if (!media) return;

    const reading = await this.#core.read(media);

    // Stopped while the read was pending.
    if (this.#timer !== undefined) this.#onRead(reading);
  };
}
