// @vitest-environment node
// Sätteri's native binding builds typed-array buffers that fail against jsdom's
// patched ArrayBuffer/DataView globals; run these against the real node realm.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { mdxToJs } from 'satteri';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { satteriConditionalHeadings } from '../satteriConditionalHeadings';

interface Heading {
  depth: number;
  text: string;
  slug: string;
  frameworks?: string[];
  styles?: string[];
}

// Reference fixtures go in a temporary content directory, never the site's own: a dev server or build may be reading
// `src/content/generated-*-reference` while the tests run.
let contentDir: string;

beforeAll(() => {
  contentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'conditional-headings-'));
});

afterAll(() => {
  fs.rmSync(contentDir, { recursive: true, force: true });
});

function writeUtilReference(name: string, json: unknown): void {
  const dir = path.join(contentDir, 'generated-util-reference');

  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), JSON.stringify(json));
}

function collect(source: string): Heading[] {
  const data = {
    astro: {
      frontmatter: {} as Record<string, unknown>,
      headings: [],
      localImagePaths: new Set<string>(),
      remoteImagePaths: new Set<string>(),
    },
  };

  mdxToJs(source, { mdastPlugins: [satteriConditionalHeadings({ contentDir })], data });
  return (data.astro.frontmatter.conditionalHeadings ?? []) as Heading[];
}

describe('satteriConditionalHeadings', () => {
  it('collects headings with github-style slugs in document order', () => {
    const headings = collect('## Hello World\n\n### Nested Heading');

    expect(headings).toEqual([
      { depth: 2, text: 'Hello World', slug: 'hello-world' },
      { depth: 3, text: 'Nested Heading', slug: 'nested-heading' },
    ]);
  });

  it('attaches framework context from an enclosing FrameworkCase', () => {
    const headings = collect(
      '## Shared\n\n<FrameworkCase frameworks={["react"]}>\n\n## React Only\n\n</FrameworkCase>'
    );

    expect(headings).toEqual([
      { depth: 2, text: 'Shared', slug: 'shared' },
      { depth: 2, text: 'React Only', slug: 'react-only', frameworks: ['react'] },
    ]);
  });

  it('attaches style context from an enclosing StyleCase', () => {
    const headings = collect('<StyleCase styles={["css"]}>\n\n## CSS Only\n\n</StyleCase>');

    expect(headings.find((h) => h.text === 'CSS Only')?.styles).toEqual(['css']);
  });

  it('injects i18n utility headings without an explicit slug', () => {
    writeUtilReference('register-i18n.json', {
      name: 'registerI18n',
      overloads: [
        {
          parameters: { locale: { type: 'string', required: true } },
          returnValue: { type: 'void' },
        },
      ],
    });

    const headings = collect('<UtilReference util="registerI18n" />');

    expect(headings).toEqual([
      { depth: 2, text: 'API Reference', slug: 'api-reference' },
      { depth: 3, text: 'Parameters', slug: 'parameters' },
      { depth: 3, text: 'Return Value', slug: 'return-value' },
    ]);
  });

  describe('same-named utils', () => {
    const single = { parameters: { value: { type: 'string', required: true } }, returnValue: { type: 'void' } };

    beforeAll(() => {
      writeUtilReference('use-heading-fixture.json', {
        name: 'useHeadingFixture',
        frameworks: ['react'],
        overloads: [single],
      });
      writeUtilReference('react-native-use-heading-fixture.json', {
        name: 'useHeadingFixture',
        frameworks: ['react-native'],
        overloads: [{ parameters: {}, returnValue: { type: 'void' } }],
      });
    });

    it("conditions each framework's reference headings on that framework", () => {
      expect(collect('<UtilReference util="useHeadingFixture" />')).toEqual([
        { depth: 2, text: 'API Reference', slug: 'api-reference', frameworks: ['react'] },
        { depth: 3, text: 'Parameters', slug: 'parameters', frameworks: ['react'] },
        { depth: 3, text: 'Return Value', slug: 'return-value', frameworks: ['react'] },
        { depth: 2, text: 'API Reference', slug: 'api-reference', frameworks: ['react-native'] },
        { depth: 3, text: 'Return Value', slug: 'return-value', frameworks: ['react-native'] },
      ]);
    });

    it('conditions a pinned reference on its enclosing FrameworkCase', () => {
      const headings = collect(
        '<FrameworkCase frameworks={["react-native"]}>\n\n<UtilReference util="useHeadingFixture" slug="react-native-use-heading-fixture" />\n\n</FrameworkCase>'
      );

      expect(headings).toEqual([
        { depth: 2, text: 'API Reference', slug: 'api-reference', frameworks: ['react-native'] },
        { depth: 3, text: 'Return Value', slug: 'return-value', frameworks: ['react-native'] },
      ]);
    });
  });

  it('injects headings rendered by installation components', () => {
    const headings = collect('<SkinPickerSection />\n\n<SourceMediaInstall client:idle />');

    expect(headings).toEqual([
      { depth: 2, text: 'Choose your skin', slug: 'choose-your-skin' },
      { depth: 2, text: 'Install the media adapter', slug: 'install-the-media-adapter' },
    ]);
  });
});
