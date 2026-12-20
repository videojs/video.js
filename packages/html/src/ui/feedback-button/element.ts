import { FeedbackButtonCore, FeedbackButtonDataAttrs, type FeedbackButtonState } from '@videojs/core';
import {
  applyElementProps,
  applyStateDataAttrs,
  createButton,
  getMenuItemRoleAttrs,
  getPlayerFeedbackDetails,
  openFeedbackForm,
} from '@videojs/core/dom';
import { type Text, translateText } from '@videojs/core/i18n';
import type { PropertyDeclarationMap, PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';
import type { State } from '@videojs/store';

import { i18nContext } from '../../i18n/context';
import { I18nController } from '../../i18n/controller';
import { mediaContext, playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { VERSION } from '../../version';
import { UIElement } from '../ui-element';

/**
 * A button that opens the Video.js feedback form in a new tab, with details about the player in the link: its version,
 * media engine and type, playback state and position, error code, locale, and the page's origin. The details are read
 * when the button is pressed, so they describe the player as it was when the viewer chose to send feedback.
 *
 * Doesn't extend `MediaButtonElement` because that base couples a button to a single feature selector, and subscribes
 * to it. This button reads several features once, when pressed.
 *
 * @experimental
 */
export class FeedbackButtonElement extends UIElement {
  static readonly tagName = 'media-feedback-button';

  static override properties: PropertyDeclarationMap = {
    label: { type: String },
    disabled: { type: Boolean },
  };

  disabled = false;
  label: Text | string = '';

  /** @internal */
  protected readonly core = new FeedbackButtonCore();

  // Without a selector, the controller returns the store and doesn't re-render the button as the player changes.
  readonly #player = new PlayerController(this, playerContext);
  readonly #media = new ContextConsumer(this, { context: mediaContext, subscribe: true });
  readonly #i18n = new I18nController(this, i18nContext);
  #disconnect: AbortController | null = null;

  get $state(): State<FeedbackButtonState> {
    return this.core.state;
  }

  override connectedCallback(): void {
    super.connectedCallback();

    if (this.destroyed) return;

    this.#disconnect = new AbortController();

    const { role, ...buttonProps } = createButton({
      onActivate: () => this.#open(),
      isDisabled: () => this.disabled || !this.#player.value,
    });

    // Keep an author's role, such as `menuitem` for a button in a menu.
    applyElementProps(
      this,
      { ...(!this.hasAttribute('role') && { role }), ...buttonProps },
      { signal: this.#disconnect.signal }
    );
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#disconnect?.abort();
    this.#disconnect = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.core.setProps(this);
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const state = this.core.getState();
    const attrs = this.core.getAttrs(state);
    const menuItemAttrs = getMenuItemRoleAttrs(this.getAttribute('role'), undefined);

    applyElementProps(this, {
      ...attrs,
      // A menu item is named by its text, which the author writes to match the menu, unless it has a `label`.
      'aria-label':
        menuItemAttrs && !this.core.hasCustomLabel() ? undefined : translateText(attrs['aria-label'], this.#i18n.value),
      ...menuItemAttrs,
    });
    applyStateDataAttrs(this, state, FeedbackButtonDataAttrs);
  }

  #open(): void {
    const store = this.#player.value;
    if (!store) return;

    const details = getPlayerFeedbackDetails(store.state, {
      version: VERSION,
      platform: 'html',
      media: this.#media.value?.media,
      locale: this.#i18n.locale,
    });

    openFeedbackForm(this.core.getHref(details));
  }
}
