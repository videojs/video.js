import { createRequire } from 'node:module';
import { dirname } from 'node:path';

import v8Package from 'video.js-v8/package.json' with { type: 'json' };
import { defineConfig } from 'vite-plus';
import type { UserConfig as PackUserConfig } from 'vite-plus/pack';

import { isDevBuildMode, type PackageBuildMode, packageBuildConfig, packageBuildModes } from '../../build/pack.ts';
import { copyCssPlugin } from '../../build/plugins/copy-css-plugin.ts';
import { cachedTaskInputs, packageTestTask, workspaceTaskDependencies } from '../../build/task.ts';
import { legacyCdnPlugin } from './scripts/legacy-cdn-plugin.ts';

const createPackConfig = (mode: PackageBuildMode): PackUserConfig => ({
  ...packageBuildConfig(mode, 'browser'),
  entry: {
    index: './src/index.ts',
    'errors/index': './src/errors/index.ts',
  },
  plugins: isDevBuildMode(mode)
    ? []
    : [
        copyCssPlugin({
          outDir: 'dist',
          pattern: 'src/legacy/video-js.css',
          inline: false,
          rename: () => 'legacy/video-js.css',
        }),
        legacyCdnPlugin({
          outDir: 'dist',
          sourceDir: dirname(createRequire(import.meta.url).resolve('video.js-v8/package.json')),
          version: v8Package.version,
        }),
      ],
});

export default defineConfig({
  run: {
    tasks: {
      build: {
        command: 'vp pack',
        dependsOn: workspaceTaskDependencies(),
        cache: {
          input: cachedTaskInputs,
          output: ['dist/**'],
        },
      },
      'test:ci': packageTestTask(),
    },
  },
  define: {
    __DEV__: 'true',
  },
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
    // The stub tests call `videojs()` with a `<video>` element, as v8 snippets do.
    environment: 'happy-dom',
  },
  pack: packageBuildModes.map(createPackConfig),
});
