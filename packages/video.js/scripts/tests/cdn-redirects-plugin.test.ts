import { describe, expect, it } from 'vite-plus/test';

import { PATH_TOKEN, scriptRedirect, stylesheetRedirect } from '../cdn-redirects-plugin';

describe('scriptRedirect', () => {
  const template = `/*! banner */\n// maintainer note\n(function () {\n  var path = '${PATH_TOKEN}';\n  // inline note\n})();\n`;

  it('fills in the path and drops whole-line comments', () => {
    expect(scriptRedirect(template, 'lang/es.js')).toBe(
      "/*! banner */\n(function () {\n  var path = 'lang/es.js';\n})();\n"
    );
  });

  it('rejects a template without the path token', () => {
    expect(() => scriptRedirect('(function () {})();', 'video.min.js')).toThrow(PATH_TOKEN);
  });
});

describe('stylesheetRedirect', () => {
  const cases = [
    [
      'video-js.css',
      'https://unpkg.com/video.js@10.7.1/dist/video-js.css',
      'https://unpkg.com/video.js@8/dist/video-js.css',
    ],
    [
      'video-js.min.css',
      'https://cdn.jsdelivr.net/npm/video.js/dist/video-js.min.css',
      'https://cdn.jsdelivr.net/npm/video.js@8/dist/video-js.min.css',
    ],
    [
      'alt/video-js-cdn.css',
      'https://cdn.jsdelivr.net/npm/video.js@latest/dist/alt/video-js-cdn.css',
      'https://cdn.jsdelivr.net/npm/video.js@8/dist/alt/video-js-cdn.css',
    ],
  ] as const;

  it.each(cases)('imports %s from video.js@8 on the CDN that served it', (path, servedFrom, expected) => {
    const url = /@import url\("([^"]+)"\);/.exec(stylesheetRedirect(path))?.[1];

    expect(url).toBeDefined();
    expect(new URL(url ?? '', servedFrom).href).toBe(expected);
  });
});
