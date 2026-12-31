import { STATS_COPIED_DURATION, STATS_COPY_LABELS, StatsCopyDataAttrs } from '@videojs/core';
import { applyElementProps, applyStateDataAttrs, createButton } from '@videojs/core/dom';
import type { PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';
import { isFunction } from '@videojs/utils/predicate';

import { UIElement } from '../ui-element';
import { statsItemContext } from './context';

/**
 * A button that copies its stats item's full value, as for the source URL, whose shown value leaves out the query. It
 * reads "Copy", then "Copied" with `data-copied` for a moment after copying. It's hidden while its figure has nothing
 * to copy, and where the page can't write to the clipboard, as outside a secure context.
 *
 * @experimental
 */
export class StatsCopyElement extends UIElement {
  static readonly tagName: string = 'media-stats-copy';

  readonly #item = new ContextConsumer(this, { context: statsItemContext, subscribe: true });
  #disconnect: AbortController | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #copied = false;

  override connectedCallback(): void {
    super.connectedCallback();
    this.#disconnect = new AbortController();

    const buttonProps = createButton({
      onActivate: () => void this.#copy(),
      isDisabled: () => !this.#text,
    });

    applyElementProps(this, buttonProps, { signal: this.#disconnect.signal });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#disconnect?.abort();
    this.#disconnect = null;
    this.#setCopied(false);
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const text = STATS_COPY_LABELS[this.#copied ? 'copied' : 'copy'];

    this.hidden = !this.#text;

    if (this.textContent !== text) this.textContent = text;

    applyStateDataAttrs(this, { copied: this.#copied }, StatsCopyDataAttrs);
  }

  /** What to copy, or nothing where there's nothing to copy or no clipboard to copy to. */
  get #text(): string | undefined {
    return isFunction(navigator.clipboard?.writeText) ? this.#item.value?.row?.copy : undefined;
  }

  async #copy(): Promise<void> {
    const text = this.#text;
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }

    this.#setCopied(true);
    this.#timer = setTimeout(() => this.#setCopied(false), STATS_COPIED_DURATION);
  }

  #setCopied(copied: boolean): void {
    clearTimeout(this.#timer);
    this.#copied = copied;
    this.requestUpdate();
  }
}
