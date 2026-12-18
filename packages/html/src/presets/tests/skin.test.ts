import { createTemplate } from '@videojs/utils/dom';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import '../../define/ui/feedback-params';
import { UIElement } from '../../ui/ui-element';
import { SkinElement } from '../skin';

let tagId = 0;

const controlTag = 'test-skin-control';

customElements.define(controlTag, class extends UIElement {});

function createSkin(template: HTMLTemplateElement | null = null): SkinElement {
  const tag = `test-skin-${tagId++}`;

  customElements.define(
    tag,
    class extends SkinElement {
      static template = template;
    }
  );
  const skin = document.createElement(tag);
  if (!(skin instanceof SkinElement)) throw new Error(`Failed to create ${tag}`);

  return skin;
}

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  document.getElementById('__media-styles')?.remove();
});

describe('SkinElement', () => {
  it('renders the template into the shadow root', () => {
    const skin = createSkin(createTemplate('<media-container><slot></slot></media-container>'));

    expect(skin.shadowRoot?.querySelector('media-container')).not.toBeNull();
  });

  it('keeps its controls alive across an asynchronous move inside a kept-alive player', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const player = document.createElement('div');
    const skin = createSkin(createTemplate(`<${controlTag}></${controlTag}>`));
    const control = skin.shadowRoot!.querySelector(controlTag) as UIElement;

    player.setAttribute('keep-alive', '');
    player.append(skin);
    document.body.append(player);
    player.remove();

    vi.advanceTimersByTime(100);
    document.body.append(player);

    expect(skin.destroyed).toBe(false);
    expect(control.destroyed).toBe(false);
  });

  describe('feedback', () => {
    const template = () =>
      createTemplate(
        '<div role="menu"><a href="https://videojs.org/feedback" role="menuitem"><media-feedback-params></media-feedback-params>Send feedback</a><a href="https://videojs.org/" role="menuitem">About</a></div>'
      );
    const feedbackItem = (skin: SkinElement) => skin.shadowRoot!.querySelector('a[href$="/feedback"]');

    it('keeps the feedback item by default', async () => {
      const skin = createSkin(template());

      document.body.append(skin);
      await skin.updateComplete;

      expect(feedbackItem(skin)).not.toBeNull();
    });

    it('removes the feedback item when feedback="false"', async () => {
      const skin = createSkin(template());

      skin.setAttribute('feedback', 'false');
      document.body.append(skin);
      await skin.updateComplete;

      expect(feedbackItem(skin)).toBeNull();
      expect(skin.shadowRoot!.querySelectorAll('[role="menuitem"]')).toHaveLength(1);
    });

    it('puts the feedback item back in place when feedback is no longer "false"', async () => {
      const skin = createSkin(template());

      skin.setAttribute('feedback', 'false');
      document.body.append(skin);
      await skin.updateComplete;

      // Leave the item detached long enough for its original controls to be destroyed.
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      skin.removeAttribute('feedback');
      await skin.updateComplete;

      const params = skin.shadowRoot!.querySelector<UIElement>('media-feedback-params')!;

      expect(params.destroyed).toBe(false);

      const items = [...skin.shadowRoot!.querySelectorAll('[role="menuitem"]')];

      expect(items.map((item) => item.textContent)).toEqual(['Send feedback', 'About']);
    });
  });

  it('destroys the controls in its shadow root on destroy()', () => {
    const skin = createSkin(createTemplate(`<${controlTag}></${controlTag}>`));
    const control = skin.shadowRoot!.querySelector(controlTag) as UIElement;

    skin.destroy();

    expect(control.destroyed).toBe(true);
  });
});
