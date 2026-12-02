import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

const packageDir = resolve(import.meta.dirname, '../..');
const distDir = join(packageDir, 'dist');
const require = createRequire(join(packageDir, 'package.json'));

describe('video.js/dist/video-js.css', () => {
  it.each(['video.js/dist/video-js.css', 'video.js/dist/video-js.min.css'])('resolves %s to an empty file', (id) => {
    const file = require.resolve(id);

    expect(file).toBe(join(distDir, 'legacy/video-js.css'));
    expect(readFileSync(file, 'utf-8').trim()).toBe('');
  });

  it('keeps the Video.js 8 stylesheet at the physical path CDNs serve', () => {
    const css = readFileSync(join(distDir, 'video-js.css'), 'utf-8');

    expect(css).toMatch(/^\/\* Video\.js 8\.\d+\.\d+ stylesheet\./);
    expect(css).toContain('.video-js *:not(.vjs-visible-text) > .vjs-control-text');
  });

  it('exports none of the Video.js 8 script files', () => {
    expect(() => require.resolve('video.js/dist/video.min.js')).toThrow();
    expect(() => require.resolve('video.js/dist/lang/es.js')).toThrow();
  });
});

describe('video.js/dist/video.min.js', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(globalThis, 'videojs');
  });

  it('loads a Video.js 8 player and warns once that the URL is unversioned', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    new Function(readFileSync(join(distDir, 'video.min.js'), 'utf-8')).call(globalThis);

    expect(globalThis).toHaveProperty('videojs.VERSION', expect.stringMatching(/^8\./));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('https://unpkg.com/video.js@8/dist/video.min.js');
  });
});
