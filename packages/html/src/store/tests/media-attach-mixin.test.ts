import { backgroundFeatures } from '@videojs/core/dom';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createPlayer } from '../../player/create-player';
import { MediaAttachMixin } from '../media-attach-mixin';

let tagCounter = 0;

function defineTestElement<Element extends CustomElementConstructor>(Base: Element): string {
  const tagName = `test-media-attach-${tagCounter++}`;

  customElements.define(tagName, Base);
  return tagName;
}

describe('MediaAttachMixin', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('registers parser-created custom media that upgrades before its player', async () => {
    const { PlayerElement } = createPlayer({ features: backgroundFeatures });
    const playerTag = `test-late-player-${tagCounter++}`;
    const mediaTag = defineTestElement(MediaAttachMixin(HTMLElement));

    document.body.innerHTML = `<${playerTag}><${mediaTag}></${mediaTag}></${playerTag}>`;

    const media = document.body.querySelector(mediaTag);

    customElements.define(playerTag, PlayerElement);

    // SAFETY: The tag was registered with PlayerElement immediately above.
    const player = document.body.querySelector(playerTag) as InstanceType<typeof PlayerElement>;

    await vi.waitFor(() => expect(player.store.target?.media).toBe(media));
  });
});
