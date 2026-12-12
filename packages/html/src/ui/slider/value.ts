import { applyStateDataAttrs } from '@videojs/core/dom';
import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';

import { UIElement } from '../ui-element';
import { sliderContext } from './context';

/** Writes the formatted current or pointer slider value into its own text content, replacing any children. */
export class SliderValueElement extends UIElement {
  static readonly tagName = 'media-slider-value';

  static override properties = {
    type: { type: String },
  } satisfies PropertyDeclarationMap<'type'>;

  type: 'current' | 'pointer' = 'current';

  readonly #ctx = new ContextConsumer(this, {
    context: sliderContext,
    subscribe: true,
  });

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('aria-live', 'off');
  }

  protected override update(_changed: PropertyValues): void {
    super.update(_changed);

    const ctx = this.#ctx.value;
    if (!ctx) return;

    const value = this.type === 'pointer' ? ctx.pointerValue : ctx.state.value;

    const text = ctx.formatValue ? ctx.formatValue(value, this.type) : String(Math.round(value));

    // Setting even the same text replaces the text node, which costs a layout on every playback frame.
    if (this.textContent !== text) this.textContent = text;

    applyStateDataAttrs(this, ctx.state, ctx.stateAttrMap);
  }
}
