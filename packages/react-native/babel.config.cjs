const path = require('node:path');

const videojsBobPreset = require('./babel-preset.cjs');

const ICONS_PACKAGE = '@videojs/icons/react-native';
// `src/` compiles to `lib/module/`, so this package root stands in for `lib/`: the path below resolves to
// `lib/vendor/icons`, where `scripts/vendor-icons.ts` copies the built icons.
const VENDORED_ICONS_DIR = path.join(__dirname, 'vendor/icons');

/**
 * `@videojs/icons` is private and `bob build` does not bundle, so each `@videojs/icons/react-native[/<family>]` import
 * is rewritten to the copy vendored into `lib/vendor`. Only this package's build reads this file; the example app's
 * Metro keeps resolving the workspace package.
 */
function vendorIconsPlugin({ types: t }) {
  const rewrite = (source, filename) => {
    const specifier = source.node?.value;
    if (specifier !== ICONS_PACKAGE && !specifier?.startsWith(`${ICONS_PACKAGE}/`)) return;

    const family = specifier.slice(ICONS_PACKAGE.length + 1) || 'default';
    const target = path.relative(path.dirname(filename), path.join(VENDORED_ICONS_DIR, family, 'index.js'));

    source.replaceWith(t.stringLiteral(target.startsWith('.') ? target : `./${target}`));
  };

  return {
    name: 'videojs-vendor-icons',
    visitor: {
      'ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration'(nodePath, state) {
        rewrite(nodePath.get('source'), state.filename);
      },
    },
  };
}

module.exports = {
  overrides: [
    {
      exclude: /\/node_modules\//,
      presets: [videojsBobPreset],
      plugins: [vendorIconsPlugin],
    },
    {
      include: /\/node_modules\//,
      presets: ['module:@react-native/babel-preset'],
    },
  ],
};
