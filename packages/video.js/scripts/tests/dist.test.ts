import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vite-plus/test';

import { PATH_TOKEN, V8_SCRIPTS, V8_STYLESHEETS } from '../cdn-redirects-plugin';

const packageDir = resolve(import.meta.dirname, '../..');
const distDir = join(packageDir, 'dist');
const require = createRequire(join(packageDir, 'package.json'));

function withoutComments(css: string): string {
  return css.replaceAll(/\/\*[\s\S]*?\*\//g, '').trim();
}

describe('video.js/dist/video-js.css', () => {
  it.each(['video.js/dist/video-js.css', 'video.js/dist/video-js.min.css'])('resolves %s to an empty file', (id) => {
    const file = require.resolve(id);

    expect(file).toBe(join(distDir, 'empty.css'));
    expect(withoutComments(readFileSync(file, 'utf-8'))).toBe('');
  });

  it('exports none of the Video.js 8 redirect scripts', () => {
    expect(() => require.resolve('video.js/dist/video.min.js')).toThrow();
    expect(() => require.resolve('video.js/dist/lang/es.js')).toThrow();
  });
});

describe('Video.js 8 CDN paths', () => {
  it.each(V8_STYLESHEETS)('%s imports the Video.js 8 stylesheet and nothing else', (path) => {
    expect(withoutComments(readFileSync(join(distDir, path), 'utf-8'))).toBe(
      `@import url("${'../'.repeat(path.split('/').length + 1)}video.js@8/dist/${path}");`
    );
  });

  it.each(V8_SCRIPTS)('%s is a small redirect to its own path', (path) => {
    const script = readFileSync(join(distDir, path), 'utf-8');

    expect(script).toContain(`var path = '${path}';`);
    expect(script).not.toContain(PATH_TOKEN);
    expect(statSync(join(distDir, path)).size).toBeLessThan(4096);
  });
});
