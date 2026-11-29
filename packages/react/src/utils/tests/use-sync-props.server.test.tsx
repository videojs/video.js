// @vitest-environment node
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';

import { useSyncProps } from '../use-sync-props';

interface TargetProps {
  src: string;
}

const defaults: TargetProps = { src: '' };

describe('useSyncProps on the server', () => {
  it('does not write props onto the target during a server render', () => {
    const target: TargetProps = { ...defaults };

    function Media() {
      const rest = useSyncProps(target, { src: 'video.mp4', id: 'player' }, defaults);

      return createElement('div', { id: rest.id });
    }

    const html = renderToString(createElement(Media));

    expect(html).toContain('id="player"');
    expect(target.src).toBe('');
  });
});
