import { FCastExtension as Base } from '@videojs/fcast';
import { describe, expect, it } from 'vite-plus/test';

import { FCastExtension } from '../fcast';
import { TestExtensionProvider } from './test-utils';

customElements.define('test-fcast-provider', TestExtensionProvider);
customElements.define('test-fcast', FCastExtension);

describe('FCastExtension', () => {
  it('registers receiver source attributes and releases the extension on removal', () => {
    const provider = new TestExtensionProvider();
    const element = new FCastExtension();

    provider.append(element);
    document.body.append(provider);

    element.setAttribute('src', '/stream');
    element.setAttribute('content-type', 'video/mp4');
    expect(provider.extensions.get(Base)).toMatchObject({ src: '/stream', contentType: 'video/mp4' });

    element.remove();
    expect(provider.extensions.get(Base)).toBeUndefined();
    provider.remove();
  });
});
