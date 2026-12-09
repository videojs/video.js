import type { DialogState } from '@videojs/core';
import { applyElementProps, type DialogApi } from '@videojs/core/dom';
import type { PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';

import { ContextPartElement } from '../context-part-element';
import { type DialogContextValue, type DialogPopupContent, dialogContext } from './context';

/**
 * Semantic popup that owns focus management and dialog transition completion.
 *
 * In `media-dialog` and `media-alert-dialog`, a direct `<template>` child holds contents that exist only while the
 * dialog is open; `media-error-dialog` leaves it unrendered. The contents are cloned in after the template before
 * `open-change` fires, or as soon as the popup connects when the dialog starts open, and removed after
 * `open-change-complete` reports the close. Media inside starts fresh on each open and stops once the dialog closes.
 * Reopening during the close transition keeps the current contents.
 */
export class DialogPopupElement extends ContextPartElement<DialogState> {
  static readonly tagName = 'media-dialog-popup';

  protected readonly consumer = new ContextConsumer(this, { context: dialogContext, subscribe: true });

  #dialog: DialogApi | null = null;
  #setContent: DialogContextValue['setPopupContent'] | null = null;
  #renderedNodes: ChildNode[] = [];

  readonly #content: DialogPopupContent = {
    render: () => this.#renderTemplate(),
    release: () => this.#releaseTemplate(),
  };

  override disconnectedCallback(): void {
    this.#dialog?.setPopupElement(null);
    this.#dialog = null;
    this.#setContent?.(null);
    this.#setContent = null;
    super.disconnectedCallback();
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const ctx = this.consumer.value;
    if (!ctx) return;

    if (this.#dialog !== ctx.dialog) {
      this.#dialog?.setPopupElement(null);
      this.#setContent?.(null);
      this.#dialog = ctx.dialog;
      this.#setContent = ctx.setPopupContent;
      this.#dialog.setPopupElement(this);
      this.#setContent?.(this.#content);
    }

    applyElementProps(this, {
      id: ctx.popupId,
      tabIndex: -1,
      ...ctx.popupAttrs,
    });
  }

  #renderTemplate(): void {
    if (this.#renderedNodes.length > 0) return;

    const template = this.querySelector<HTMLTemplateElement>(':scope > template');
    if (!template) return;

    // `importNode` creates the clone in this document, so custom elements inside upgrade before insertion.
    const fragment = this.ownerDocument.importNode(template.content, true);

    this.#renderedNodes = Array.from(fragment.childNodes);
    template.after(fragment);
  }

  #releaseTemplate(): void {
    for (const node of this.#renderedNodes) node.remove();

    this.#renderedNodes = [];
  }
}
