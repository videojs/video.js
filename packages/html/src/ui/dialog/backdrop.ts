import type { DialogState } from '@videojs/core';
import { applyElementProps, type DialogApi } from '@videojs/core/dom';
import type { PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';

import { ContextPartElement } from '../context-part-element';
import { dialogContext } from './context';

/** Presentational backdrop that reflects its owning dialog's state. */
export class DialogBackdropElement extends ContextPartElement<DialogState> {
  static readonly tagName = 'media-dialog-backdrop';

  protected readonly consumer = new ContextConsumer(this, { context: dialogContext, subscribe: true });

  #dialog: DialogApi | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'presentation');
    this.setAttribute('aria-hidden', 'true');
  }

  override disconnectedCallback(): void {
    this.#dialog?.setBackdropElement(null);
    this.#dialog = null;
    super.disconnectedCallback();
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const ctx = this.consumer.value;
    if (!ctx) return;

    applyElementProps(this, { popover: ctx.popupAttrs.popover });

    if (this.#dialog !== ctx.dialog) {
      this.#dialog?.setBackdropElement(null);
      this.#dialog = ctx.dialog;
      this.#dialog.setBackdropElement(this);
    }
  }
}
