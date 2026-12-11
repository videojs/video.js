import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { BuildPlugin } from '../../../build/plugins/types.ts';

export interface CdnRedirectsPluginOptions {
  outDir: string;
  /** Classic-script template. `__VIDEOJS_8_DIST_PATH__` becomes each file's path under `dist/`. */
  template: string;
}

export const PATH_TOKEN = '__VIDEOJS_8_DIST_PATH__';

const V8_LANGUAGES = (
  'ar az ba bg bn ca cs cy da de el en en-GB es et eu fa fi fr gd gl he hi hr hu it ja ko lv mr nb nl nn np oc pl ' +
  'pt-BR pt-PT ro ru sk sl sr sv te th tr uk vi zh-CN zh-Hans zh-Hant zh-TW'
).split(' ');

/**
 * The Video.js 8 `dist/` files that pages load with `<script>` tags, as of 8.24. The bundler builds, `video.cjs.js` and
 * `video.es.js`, are left out: bundlers resolve `video.js` through `exports`, never through these paths.
 */
export const V8_SCRIPTS = [
  'video.js',
  'video.min.js',
  'alt/video.core.js',
  'alt/video.core.min.js',
  'alt/video.core.novtt.js',
  'alt/video.core.novtt.min.js',
  'alt/video.debug.js',
  'alt/video.novtt.js',
  'alt/video.novtt.min.js',
  ...V8_LANGUAGES.map((language) => `lang/${language}.js`),
];

/** The Video.js 8 `dist/` stylesheets, as of 8.24. */
export const V8_STYLESHEETS = ['video-js.css', 'video-js.min.css', 'alt/video-js-cdn.css', 'alt/video-js-cdn.min.css'];

/** A redirect script for `path`, with the template's whole-line `//` comments removed. */
export function scriptRedirect(template: string, path: string): string {
  if (!template.includes(PATH_TOKEN)) throw new Error(`The CDN redirect template is missing ${PATH_TOKEN}.`);

  return template.replaceAll(/^[ \t]*\/\/.*\n/gm, '').replaceAll(PATH_TOKEN, path);
}

/** A stylesheet that imports `path` from video.js@8, relative to its own URL so it stays on the CDN that served it. */
export function stylesheetRedirect(path: string): string {
  // `/video.js@10.0.0/dist/alt/` climbs to `/`, and jsDelivr's `/npm/video.js/dist/` climbs to `/npm/`.
  const root = '../'.repeat(path.split('/').length + 1);

  return (
    '/* video.js@10 has no player. This loads the Video.js 8 stylesheet from video.js@8. Pin video.js@8 in your CDN ' +
    `URLs. */\n@import url("${root}video.js@8/dist/${path}");\n`
  );
}

/**
 * Writes a redirect at every Video.js 8 CDN path, so unversioned CDN URLs that now resolve to `video.js@10` keep
 * loading Video.js 8 from `video.js@8` on the same CDN.
 */
export function cdnRedirectsPlugin(options: CdnRedirectsPluginOptions): BuildPlugin {
  const { outDir, template } = options;

  function write(path: string, content: string) {
    const outFile = join(outDir, path);

    mkdirSync(dirname(outFile), { recursive: true });
    writeFileSync(outFile, content);
  }

  return {
    name: 'video-js-cdn-redirects',
    writeBundle() {
      const script = readFileSync(template, 'utf-8');

      for (const path of V8_SCRIPTS) write(path, scriptRedirect(script, path));

      for (const path of V8_STYLESHEETS) write(path, stylesheetRedirect(path));
    },
  };
}
