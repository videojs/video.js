import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import v8Package from 'video.js-v8/package.json' with { type: 'json' };
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import {
  legacyCdnPlugin,
  pinnedV8Url,
  unversionedMessage,
  unversionedNotice,
  unversionedWarning,
} from '../legacy-cdn-plugin';

const sourceDir = dirname(createRequire(import.meta.url).resolve('video.js-v8/package.json'));
const sourceDist = join(sourceDir, 'dist');
const { version } = v8Package;
const V8_BANNER = `/**\n * @license\n * Video.js ${version} <http://videojs.com/>`;

describe('unversionedWarning', () => {
  it('warns once with the pinned URL of its file', () => {
    const console = { warn: vi.fn() };

    new Function('console', unversionedWarning('video.min.js', version))(console);

    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(unversionedMessage('video.min.js', version));
    expect(unversionedMessage('video.min.js', version)).toContain(pinnedV8Url('video.min.js'));
  });

  it('does nothing without a console', () => {
    expect(() => new Function('console', unversionedWarning('video.min.js', version))(undefined)).not.toThrow();
  });
});

describe('legacyCdnPlugin', () => {
  let outDir: string | undefined;

  afterEach(() => {
    if (outDir) rmSync(outDir, { recursive: true, force: true });

    outDir = undefined;
  });

  function build() {
    outDir = mkdtempSync(join(tmpdir(), 'video.js-legacy-cdn-'));
    legacyCdnPlugin({ outDir, sourceDir, version }).writeBundle?.();

    return outDir;
  }

  it('writes the minified Video.js 8 script after its license banner, then the warning', () => {
    const dir = build();
    const output = readFileSync(join(dir, 'video.min.js'), 'utf-8');

    expect(output.startsWith(V8_BANNER)).toBe(true);
    expect(output).toBe(
      readFileSync(join(sourceDist, 'video.min.js'), 'utf-8') + unversionedWarning('video.min.js', version)
    );
  });

  it('skips the unminified Video.js 8 script', () => {
    expect(existsSync(join(build(), 'video.js'))).toBe(false);
  });

  it('writes the Video.js 8 stylesheets after a notice', () => {
    const dir = build();

    for (const file of ['video-js.css', 'video-js.min.css']) {
      expect(readFileSync(join(dir, file), 'utf-8')).toBe(
        unversionedNotice(file, version) + readFileSync(join(sourceDist, file), 'utf-8')
      );
    }
  });

  it('copies every Video.js 8 language file unchanged', () => {
    const dir = build();
    const languages = readdirSync(join(sourceDist, 'lang')).filter((file) => /\.(js|json)$/.test(file));

    expect(readdirSync(join(dir, 'lang')).sort()).toEqual(languages.sort());

    for (const file of languages) {
      expect(readFileSync(join(dir, 'lang', file), 'utf-8')).toBe(
        readFileSync(join(sourceDist, 'lang', file), 'utf-8')
      );
    }
  });
});
