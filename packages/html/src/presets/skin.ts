import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import {
  applyShadowStyles,
  cloneTemplateRoot,
  createShadowStyle,
  ensureGlobalStyle,
  renderTemplate,
  type ShadowStyle,
} from '@videojs/utils/dom';

import { UIElement } from '../ui/ui-element';

import globalStyles from '../define/global.css?inline';
import shadowStyles from '../define/shadow.css?inline';

const STYLES_ID = '__media-styles';

/** Marks the context menu item that opens the Video.js feedback form; the item is the link around it. */
const FEEDBACK_PARAMS_TAG = 'media-feedback-params';
const shadowSheet = createShadowStyle(shadowStyles);

/**
 * Base element for skin definitions. Attaches a shadow root, clones `static template` into it, and applies shared +
 * per-skin styles via `adoptedStyleSheets` (or `<style>` fallback). Destroying it also destroys the controls in its
 * shadow root.
 */
export class SkinElement extends UIElement {
  static shadowRootOptions: ShadowRootInit = { mode: 'open' };
  static styles?: ShadowStyle;
  static template?: HTMLTemplateElement | null;

  static override properties: PropertyDeclarationMap = {
    feedback: { type: String },
  };

  /**
   * Set to `"false"` to remove the "Send feedback" item from the context menu. By default, the item opens the Video.js
   * feedback form with details about the player.
   *
   * @example
   *   ```html
   *   <video-skin feedback="false"></video-skin>
   *   ```;
   */
  feedback: string | null = null;

  /** Each marker holds the place of a feedback item from the skin template. */
  readonly #removedFeedbackItems = new Map<Comment, HTMLElement>();

  constructor() {
    super();

    ensureGlobalStyle(STYLES_ID, globalStyles);

    if (!this.shadowRoot) {
      const ctor = new.target;

      this.attachShadow(ctor.shadowRootOptions);

      if (ctor.template) {
        renderTemplate(this.shadowRoot!, ctor.template);
      }

      const sheets: ShadowStyle[] = [shadowSheet];

      if (ctor.styles) {
        sheets.push(ctor.styles);
      }

      applyShadowStyles(this.shadowRoot!, sheets);
    }
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    if (changed.has('feedback')) this.#syncFeedback();
  }

  #syncFeedback(): void {
    const root = this.shadowRoot;
    if (!root) return;

    if (this.feedback !== 'false') {
      for (const [marker, item] of this.#removedFeedbackItems) {
        marker.replaceWith(cloneTemplateRoot(item, this.ownerDocument));
      }

      this.#removedFeedbackItems.clear();
      return;
    }

    // Restore from the template so translated labels never become the new fallback text.
    // SAFETY: Each skin inherits the static template from SkinElement or supplies its own.
    const template = (this.constructor as typeof SkinElement).template;
    const originals = template?.content.querySelectorAll(FEEDBACK_PARAMS_TAG);

    for (const [index, params] of root.querySelectorAll(FEEDBACK_PARAMS_TAG).entries()) {
      const item = params.closest('a');
      if (!item) continue;

      const marker = document.createComment(' feedback ');

      item.replaceWith(marker);
      this.#removedFeedbackItems.set(marker, originals?.[index]?.closest('a') ?? item);
    }
  }
}
