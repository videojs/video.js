/**
 * Copy the built `react-native-svg` icons into `lib/vendor/icons`.
 *
 * `@videojs/icons` is private, so `babel.config.cjs` rewrites its imports to this copy rather than leaving a runtime
 * import consumers cannot install. Runs as a bob `custom` target, concurrently with the others, so it writes outside
 * `lib/module`, which the `module` target cleans. Declarations are not copied: the published types do not reference the
 * icons.
 *
 * Prerequisites: `@videojs/icons`'s `build`.
 */

import { cpSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const PACKAGE_DIR = resolve(import.meta.dirname, '..');
const ICONS_DIR = resolve(PACKAGE_DIR, '../icons/dist/react-native');
const OUTPUT_DIR = resolve(PACKAGE_DIR, 'lib/vendor/icons');

if (!existsSync(ICONS_DIR)) {
  console.error(`Built icons not found at ${ICONS_DIR}. Run \`vp run @videojs/icons#build\` first.`);
  process.exit(1);
}

rmSync(OUTPUT_DIR, { recursive: true, force: true });
cpSync(ICONS_DIR, OUTPUT_DIR, { recursive: true, filter: (source) => !source.endsWith('.d.ts') });
