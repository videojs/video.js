import type { StatsItemProps } from '@videojs/core';
import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import { ContextConsumer, ContextProvider } from '@videojs/element/context';

import { UIElement } from '../ui-element';
import { statsContext, statsItemContext } from './context';

/**
 * One figure of the stats around it, such as `stat="buffer"`, which its label, value, graph, and copy parts show. It's
 * hidden while the stats don't have its figure, as for a live latency on demand. Without a `stat`, it shows the label
 * and value its parts hold, as for a figure the page provides.
 *
 * @experimental
 */
export class StatsItemElement extends UIElement {
  static readonly tagName: string = 'media-stats-item';

  static override properties = {
    stat: { type: String },
  } satisfies PropertyDeclarationMap<keyof StatsItemProps>;

  stat: string | undefined = undefined;

  readonly #stats = new ContextConsumer(this, { context: statsContext, subscribe: true });
  readonly #provider = new ContextProvider(this, { context: statsItemContext, initialValue: { row: undefined } });

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const row = this.stat ? this.#stats.value?.reading?.row(this.stat) : undefined;

    this.hidden = !!this.stat && !row;
    this.#provider.setValue({ row });
  }
}
