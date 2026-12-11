import { StatsPanelCore, StatsPanelDataAttrs } from '@videojs/core';
import { anchorStatsPanel, applyStateDataAttrs, logMissingFeature, selectStatsPanel } from '@videojs/core/dom';
import { translateText } from '@videojs/core/i18n';
import { titleText } from '@videojs/core/i18n/text/stats';
import type { PropertyValues } from '@videojs/element';
import { ContextConsumer, ContextProvider } from '@videojs/element/context';
import { generateId } from '@videojs/utils/string';

import { i18nContext } from '../../i18n/context';
import { I18nController } from '../../i18n/controller';
import { containerContext, playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { statsContext } from '../stats/context';
import { StatsReader } from '../stats/reader';
import { UIElement } from '../ui-element';

/**
 * A panel of playback diagnostics, shown while the player's stats are open. It reads the stats every second while open
 * and provides them to the `media-stats-item` elements inside it, which show one figure each, so a skin picks the
 * figures and their order. Where the browser supports anchor positioning, the open panel is a manual popover anchored
 * to the player container; elsewhere it stays in the player. Escape closes it while it has focus.
 *
 * @experimental
 */
export class StatsPanelElement extends UIElement {
  static readonly tagName: string = 'media-stats-panel';

  readonly #core = new StatsPanelCore();
  readonly #state = new PlayerController(this, playerContext, selectStatsPanel);
  readonly #container = new ContextConsumer(this, { context: containerContext, subscribe: true });
  readonly #i18n = new I18nController(this, i18nContext);
  readonly #provider = new ContextProvider(this, { context: statsContext, initialValue: { reading: undefined } });
  readonly #reader = new StatsReader((reading) => this.#provider.setValue({ reading }));
  readonly #anchorName = `media-stats-panel-${generateId()}`;
  #unanchor: (() => void) | null = null;
  #disconnect: AbortController | null = null;

  override connectedCallback(): void {
    super.connectedCallback();

    if (!this.hasAttribute('role')) this.setAttribute('role', 'group');

    this.#disconnect = new AbortController();
    this.addEventListener('keydown', this.#onKeyDown, { signal: this.#disconnect.signal });

    if (__DEV__ && !this.#state.value) {
      logMissingFeature(this.localName, this.#state.displayName!);
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#disconnect?.abort();
    this.#disconnect = null;
    this.#reader.stop();
    this.#unanchor?.();
    this.#unanchor = null;
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const media = this.#state.value;
    const state = media ? this.#core.getState(media) : { open: false };

    this.hidden = !state.open;
    this.setAttribute('aria-label', translateText(titleText, this.#i18n.value));
    applyStateDataAttrs(this, state, StatsPanelDataAttrs);
    this.#reader.sync(media, state.open);

    if (state.open && !this.#unanchor) {
      this.#unanchor = anchorStatsPanel(this, this.#container.value?.container ?? null, this.#anchorName);
    } else if (!state.open && this.#unanchor) {
      this.#unanchor();
      this.#unanchor = null;
    }
  }

  #onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this.#state.value?.statsOpen) return;

    event.stopPropagation();
    this.#state.value.setStatsOpen(false);
  };
}
