import type { PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';

import { UIElement } from '../ui-element';
import { statsItemContext } from './context';

/**
 * Writes its stats item's label, such as "Buffer health", into its own text content.
 *
 * @experimental
 */
export class StatsLabelElement extends UIElement {
  static readonly tagName: string = 'media-stats-label';

  readonly #item = new ContextConsumer(this, { context: statsItemContext, subscribe: true });

  override connectedCallback(): void {
    super.connectedCallback();

    if (!this.hasAttribute('role')) this.setAttribute('role', 'term');
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    // Without a figure, as in an item without a `stat`, it keeps the text it holds.
    const text = this.#item.value?.row?.label;

    if (text !== undefined && this.textContent !== text) this.textContent = text;
  }
}
