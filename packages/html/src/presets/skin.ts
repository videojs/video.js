import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import {
  applyShadowStyles,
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

  /** Feedback items taken out of the shadow root, each with the marker that holds its place. */
  readonly #removedFeedbackItems = new Map<HTMLElement, Comment>();

  constructor() {
    super();

    ensureGlobalStyle(STYLES_ID, globalStyles);

    if (!this.shadowRoot) {
      const ctor = this.constructor as typeof SkinElement;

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
      // Disconnected controls are destroyed after two frames. A fresh copy reconnects to the current player and locale.
      for (const [item, marker] of this.#removedFeedbackItems) marker.replaceWith(item.cloneNode(true));

      this.#removedFeedbackItems.clear();
      return;
    }

    // Removed rather than hidden, so the item also leaves the menu's keyboard navigation.
    for (const params of root.querySelectorAll(FEEDBACK_PARAMS_TAG)) {
      const item = params.closest('a');
      if (!item || this.#removedFeedbackItems.has(item)) continue;

      const marker = document.createComment(' feedback ');

      item.replaceWith(marker);
      this.#removedFeedbackItems.set(item, marker);
    }
  }
}
