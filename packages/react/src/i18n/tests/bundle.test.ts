// @vitest-environment node

import { resolve } from 'node:path';

import { type OutputChunk, rolldown } from 'rolldown';
import { describe, expect, it } from 'vite-plus/test';

const ENTRY_ID = 'virtual:i18n-entry';
const srcDir = `${resolve(import.meta.dirname, '../..')}/`;

/** Bundles `source` against package source and returns the emitted chunks. */
async function bundle(source: string): Promise<OutputChunk[]> {
  const build = await rolldown({
    input: ENTRY_ID,
    logLevel: 'silent',
    // Workspace packages resolve to their builds; everything else stays external.
    external: (id) => !/^(?:[./]|@\/|@videojs\/|virtual:)/.test(id),
    resolve: { alias: { '@': srcDir } },
    transform: { jsx: 'react-jsx' },
    plugins: [
      {
        name: 'i18n-entry',
        resolveId: (id) => (id === ENTRY_ID ? id : null),
        load: (id) => (id === ENTRY_ID ? source : null),
      },
    ],
  });

  try {
    const { output } = await build.generate({ format: 'esm' });

    return output.filter((item): item is OutputChunk => item.type === 'chunk');
  } finally {
    await build.close();
  }
}

describe('createI18n', () => {
  it('emits no built-in locale packs without a loader', async () => {
    const chunks = await bundle(`
      import { createI18n } from '${srcDir}i18n/index.ts';
      export const i18n = createI18n();
    `);

    expect(chunks).toHaveLength(1);
    expect(chunks[0]!.dynamicImports).toEqual([]);
  });

  it('emits no built-in locale packs with a custom loader', async () => {
    const chunks = await bundle(`
      import { createI18n } from '${srcDir}i18n/index.ts';
      export const i18n = createI18n({ loader: async () => undefined });
    `);

    expect(chunks).toHaveLength(1);
    expect(chunks[0]!.dynamicImports).toEqual([]);
  });
});

describe('I18nProvider', () => {
  it('keeps built-in locale packs reachable', async () => {
    const chunks = await bundle(`
      export { I18nProvider } from '${srcDir}i18n/index.ts';
    `);

    expect(chunks.length).toBeGreaterThan(1);
  });
});
