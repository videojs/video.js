import type { PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';

import { UIElement } from '../ui-element';
import { statsItemContext } from './context';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Draws its stats item's recent history as a line, like an icon: an `<svg>` it renders itself, stroked in
 * `currentColor` and stretched to the element's size. It's hidden while its figure has no history to draw.
 *
 * @experimental
 */
export class StatsGraphElement extends UIElement {
  static readonly tagName: string = 'media-stats-graph';

  readonly #item = new ContextConsumer(this, { context: statsItemContext, subscribe: true });
  #svg: SVGSVGElement | null = null;
  #line: SVGPolylineElement | null = null;

  override connectedCallback(): void {
    super.connectedCallback();

    this.setAttribute('aria-hidden', 'true');

    if (this.#svg) return;

    this.#svg = this.ownerDocument.createElementNS(SVG_NS, 'svg');
    this.#line = this.ownerDocument.createElementNS(SVG_NS, 'polyline');

    this.#svg.setAttribute('width', '100%');
    this.#svg.setAttribute('height', '100%');
    this.#svg.setAttribute('preserveAspectRatio', 'none');
    this.#line.setAttribute('fill', 'none');
    this.#line.setAttribute('stroke', 'currentColor');
    this.#line.setAttribute('stroke-width', '1.5');
    this.#line.setAttribute('vector-effect', 'non-scaling-stroke');
    this.#svg.append(this.#line);
    this.replaceChildren(this.#svg);
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const graph = this.#item.value?.row?.graph;

    this.hidden = !graph;

    if (graph) {
      this.#svg?.setAttribute('viewBox', graph.viewBox);
      this.#line?.setAttribute('points', graph.points);
    }
  }
}
