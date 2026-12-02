import { copyFileSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { BuildPlugin } from '../../../build/plugins/types.ts';

export interface LegacyCdnPluginOptions {
  /** Directory the files are written to, matching their Video.js 8 paths under `dist/`. */
  outDir: string;
  /** Root of the installed Video.js 8 package. */
  sourceDir: string;
  /** Version of that package. */
  version: string;
}

const STYLESHEETS = ['video-js.css', 'video-js.min.css'];
const SCRIPTS = ['video.min.js'];
const LANGUAGES = ['lang/*.js', 'lang/*.json'];

/** The major-pinned unpkg URL that replaces an unversioned Video.js 8 URL for `file`. */
export function pinnedV8Url(file: string): string {
  return `https://unpkg.com/video.js@8/dist/${file}`;
}

/** The message the Video.js 8 script served from this package logs once when it loads. */
export function unversionedMessage(file: string, version: string): string {
  return (
    `Video.js: unversioned video.js CDN URLs now load Video.js 10. This file is a copy of Video.js ${version} ` +
    `that stays only so existing pages keep working. Pin Video.js 8 instead: ${pinnedV8Url(file)}`
  );
}

/** ES5 statement appended to the Video.js 8 script, because the pages that load it can run on old TV engines. */
export function unversionedWarning(file: string, version: string): string {
  const message = JSON.stringify(unversionedMessage(file, version));

  return `\n;(function () { if (typeof console !== 'undefined' && console.warn) { console.warn(${message}); } })();\n`;
}

/** Comment prepended to a Video.js 8 stylesheet served from this package. */
export function unversionedNotice(file: string, version: string): string {
  return (
    `/* Video.js ${version} stylesheet. Unversioned video.js CDN URLs now load Video.js 10, which keeps this copy ` +
    `only so existing pages keep working. Pin Video.js 8 instead: ${pinnedV8Url(file)} */\n`
  );
}

/**
 * Writes the Video.js 8 player, stylesheet, and language files to their v8 paths, so unversioned CDN URLs such as
 * `https://unpkg.com/video.js/dist/video-js.css` keep serving a working v8 player. CDNs serve these files by path.
 * Bundlers never see them: the package `exports` map has no entry for the script and points the stylesheets at an empty
 * file.
 */
export function legacyCdnPlugin(options: LegacyCdnPluginOptions): BuildPlugin {
  const { outDir, sourceDir, version } = options;

  function write() {
    const sourceDist = join(sourceDir, 'dist');

    mkdirSync(outDir, { recursive: true });

    for (const file of STYLESHEETS) {
      writeFileSync(
        join(outDir, file),
        unversionedNotice(file, version) + readFileSync(join(sourceDist, file), 'utf-8')
      );
    }

    for (const file of SCRIPTS) {
      writeFileSync(
        join(outDir, file),
        readFileSync(join(sourceDist, file), 'utf-8') + unversionedWarning(file, version)
      );
    }

    for (const file of globSync(LANGUAGES, { cwd: sourceDist })) {
      const target = join(outDir, file);

      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(join(sourceDist, file), target);
    }
  }

  return {
    name: 'legacy-cdn',
    writeBundle: write,
  };
}
