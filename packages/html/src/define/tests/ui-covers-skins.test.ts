import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vite-plus/test';

const defineDir = resolve(import.meta.dirname, '..');
const skinsDir = resolve(import.meta.dirname, '../../internal/skins');
const presets = readdirSync(defineDir).filter((name) => existsSync(resolve(defineDir, name, 'ui.ts')));
const skins = readdirSync(skinsDir).filter((name) => existsSync(resolve(skinsDir, name, 'register.ts')));

describe('<preset>/ui', () => {
  it.each(presets)('%s/ui registers every skin of its preset', (preset) => {
    const source = readFileSync(resolve(defineDir, preset, 'ui.ts'), 'utf8');
    const presetSkins = skins.filter((skin) => skin.replace(/^(compat|default|neutral|scaffold)-/, '') === preset);

    expect(presetSkins).toHaveLength(4);

    for (const skin of presetSkins) {
      expect(source).toContain(`import '../../internal/skins/${skin}/register';`);
    }
  });

  it('registers elements that only the default skin uses', async () => {
    await import('../video/ui');

    expect(customElements.get('media-title')).toBeDefined();
    expect(customElements.get('media-volume-popover')).toBeDefined();
  });
});
