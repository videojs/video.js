import { logMissingFeature, selectStatsReading } from '@videojs/core/dom';
import type { PropertyValues } from '@videojs/element';
import { ContextProvider } from '@videojs/element/context';

import { playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { UIElement } from '../ui-element';
import { statsContext } from './context';
import { StatsReader } from './reader';

/**
 * Reads the playback stats every second while connected, and provides them to the `media-stats-item` elements inside
 * it, which show one figure each. Use it to show stats outside the stats panel, such as a buffer health graph in the
 * controls.
 *
 * @experimental
 */
export class StatsElement extends UIElement {
  static readonly tagName: string = 'media-stats';

  readonly #state = new PlayerController(this, playerContext, selectStatsReading);
  readonly #provider = new ContextProvider(this, { context: statsContext, initialValue: { reading: undefined } });
  readonly #reader = new StatsReader((reading) => this.#provider.setValue({ reading }));

  override connectedCallback(): void {
    super.connectedCallback();

    if (__DEV__ && !this.#state.value) {
      logMissingFeature(this.localName, this.#state.displayName!);
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#reader.stop();
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);
    this.#reader.sync(this.#state.value, this.isConnected);
  }
}
