import { createRequire } from 'node:module';
import { dirname } from 'node:path';

import { defineConfig } from 'vite-plus';

import { workspaceTaskDependencies } from '../../build/task.ts';

const require = createRequire(import.meta.url);
const reactDir = dirname(require.resolve('react/package.json'));
const reactDomDir = dirname(require.resolve('react-dom/package.json'));

export default defineConfig({
  resolve: {
    // `@videojs/store/react` resolves the workspace React 19.3 copy. This package and react-dom
    // are on 19.2, and two Reacts in one renderer break hooks. Pin every import to this package's copy.
    alias: {
      react: reactDir,
      'react-dom': reactDomDir,
    },
  },
  run: {
    tasks: {
      // `bob build` stays the package.json `build` script; tests only need the workspace packages they import.
      'test:ci': {
        command: 'pnpm test',
        cache: false,
        dependsOn: workspaceTaskDependencies(),
      },
    },
  },
  define: {
    __DEV__: 'true',
  },
  test: {
    // Framework-free modules stay on node; the Activity regression lives outside `src` and opts into happy-dom.
    include: ['src/**/tests/*.test.ts', 'tests/**/*.test.tsx'],
  },
});
