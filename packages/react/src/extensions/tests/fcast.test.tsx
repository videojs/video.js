import { render } from '@testing-library/react';
import { FCastExtension } from '@videojs/fcast';
import { describe, expect, it } from 'vite-plus/test';

import { createPlayerWrapper } from '../../testing/mocks';
import { FCast } from '../fcast';

describe('FCast', () => {
  it('synchronizes changed and removed props on one extension until unmount', () => {
    const { extensions, Wrapper } = createPlayerWrapper();
    const { rerender, unmount } = render(<FCast src="/stream" contentType="video/mp4" />, { wrapper: Wrapper });
    const extension = extensions.get(FCastExtension)!;

    expect(extension.src).toBe('/stream');

    rerender(<FCast src="/next.mp4" />);
    expect(extension.src).toBe('/next.mp4');
    expect(extension.contentType).toBeUndefined();
    unmount();
    expect(extensions.get(FCastExtension)).toBeUndefined();
  });
});
