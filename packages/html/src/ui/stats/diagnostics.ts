import type { PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';

import { UIElement } from '../ui-element';
import { statsContext } from './context';
import { StatsItemElement } from './item';

/**
 * Lists the media's diagnostics, the engine-specific facts it reports beyond the figures stats know. Its first
 * `media-stats-item` is the template: it's copied once per diagnostic, with the copy's `stat` naming the diagnostic.
 * It's hidden while the media reports none.
 *
 * @internal
 */
export class StatsDiagnosticsElement extends UIElement {
  static readonly tagName: string = 'media-stats-diagnostics';

  readonly #stats = new ContextConsumer(this, { context: statsContext, subscribe: true });
  #template: StatsItemElement | null = null;
  #items = new Map<string, StatsItemElement>();

  override connectedCallback(): void {
    super.connectedCallback();
    this.hidden = true;
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const rows = this.#stats.value?.reading?.diagnostics ?? [];

    this.hidden = rows.length === 0;

    // Children parse after this element connects, so the template is taken on the first read that lists any.
    if (!this.#template && rows.length > 0) {
      this.#template = this.querySelector<StatsItemElement>(`:scope > ${StatsItemElement.tagName}`);
      this.#template?.remove();
    }

    const template = this.#template;
    if (!template) return;

    const items = new Map<string, StatsItemElement>();

    for (const { id } of rows) {
      let item = this.#items.get(id);

      if (!item) {
        // SAFETY: a deep clone of a stats item is a stats item.
        item = template.cloneNode(true) as StatsItemElement;
        item.setAttribute('stat', id);
      }

      items.set(id, item);
    }

    const next = [...items.values()];
    const current = [...this.#items.values()];

    this.#items = items;

    // Moving an item disconnects it, so the items are only replaced when the list changes.
    if (next.length !== current.length || next.some((item, index) => item !== current[index])) {
      this.replaceChildren(...next);
    }
  }
}
