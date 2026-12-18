import { createFeedbackHref, FeedbackParamsDataAttrs } from '@videojs/core';
import { applyStateDataAttrs, selectError, selectPlayback, selectSource, selectTime } from '@videojs/core/dom';
import type { PropertyValues } from '@videojs/element';
import { ContextConsumer } from '@videojs/element/context';
import { getMediaEngineName } from '@videojs/media/dom';

import { i18nContext } from '../../i18n/context';
import { I18nController } from '../../i18n/controller';
import { mediaContext, playerContext } from '../../player/context';
import { PlayerController } from '../../player/controller';
import { VERSION } from '../../version';
import { menuContext } from '../menu/context';
import { UIElement } from '../ui-element';
import { feedbackContext } from './context';

/**
 * Adds details about the player to the link it's in, for an item that opens the Video.js feedback form. It refreshes
 * them each time the menu it's in opens, and when the link is hovered, focused, or followed, so they describe the
 * player as it was when the viewer chose to send feedback. Marks the link `unavailable` when the skin it's in has
 * `disable-feedback`, so the menu hides it and skips it. Renders nothing.
 *
 * @internal
 */
export class FeedbackParamsElement extends UIElement {
  static readonly tagName = 'media-feedback-params';

  readonly #menu = new ContextConsumer(this, { context: menuContext, subscribe: true });
  readonly #feedback = new ContextConsumer(this, { context: feedbackContext, subscribe: true });
  readonly #media = new ContextConsumer(this, { context: mediaContext, subscribe: true });
  readonly #player = new PlayerController(this, playerContext);
  readonly #i18n = new I18nController(this, i18nContext);

  #open = false;
  #disconnect: AbortController | null = null;

  override connectedCallback(): void {
    super.connectedCallback();

    const link = this.closest('a');
    if (!link) return;

    this.#disconnect = new AbortController();

    const options = { signal: this.#disconnect.signal };
    const apply = () => this.#apply(link);

    link.addEventListener('pointerenter', apply, options);
    link.addEventListener('focus', apply, options);
    // Runs before the browser follows the link, so the new tab gets the details as they are now.
    link.addEventListener('click', apply, options);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#disconnect?.abort();
    this.#disconnect = null;
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);

    const state = this.#menu.value?.state;
    // A menu reopened while it's still closing goes from `ending` straight to `starting`, with `open` true throughout.
    const open = !!state?.open && state.status !== 'ending';
    const link = this.closest('a');

    if (link) {
      applyStateDataAttrs(
        link,
        { availability: this.#feedback.value?.disabled ? 'unavailable' : 'available' },
        FeedbackParamsDataAttrs
      );
    }

    if (open && !this.#open && link) this.#apply(link);

    this.#open = open;
  }

  #apply(link: HTMLAnchorElement): void {
    const state = this.#player.value?.state;
    const media = this.#media.value?.media;

    link.href = createFeedbackHref(link.href, {
      version: VERSION,
      platform: 'html',
      media,
      engine: getMediaEngineName(media),
      currentSrc: state && selectSource(state)?.currentSrc,
      playback: state && selectPlayback(state),
      time: state && selectTime(state),
      error: state && selectError(state)?.error,
      locale: this.#i18n.locale,
      origin: location.origin,
    });
  }
}
