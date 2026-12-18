import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it, vi } from 'vite-plus/test';

const registered = new Set<string>();

// Record registrations instead of making them: the custom element registry is shared by every entry loaded here, so it
// cannot tell which entry registered a tag.
vi.mock('../../registration/safe-define', () => ({
  safeDefine: (element: { tagName: string }, tagName = element.tagName) => registered.add(tagName),
}));

const defineDir = resolve(import.meta.dirname, '..');
const presets = readdirSync(defineDir).filter((name) => existsSync(resolve(defineDir, name, 'ui.ts')));
const cases = presets.flatMap((preset) =>
  readdirSync(resolve(defineDir, preset))
    .filter((file) => /^(.+-)?skin\.ts$/.test(file))
    .map((file) => ({ ui: `${preset}/ui`, skin: `${preset}/${file.replace('.ts', '')}` }))
);

async function registrations(entry: string): Promise<string[]> {
  vi.resetModules();
  registered.clear();
  await import(/* @vite-ignore */ resolve(defineDir, `${entry}.ts`));

  return [...registered];
}

describe('<preset>/ui', () => {
  it('finds the four skins of each of the four presets', () => {
    expect(cases).toHaveLength(16);
  });

  it.each(cases)('$ui registers every element $skin uses', async ({ ui, skin }) => {
    const skinTags = (await registrations(skin)).filter((tag) => !tag.endsWith('-skin'));
    const uiTags = await registrations(ui);

    expect(skinTags).toContain('media-container');
    expect(skinTags.filter((tag) => !uiTags.includes(tag))).toEqual([]);
  });
});
