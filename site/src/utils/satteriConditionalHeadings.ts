import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import GithubSlugger from 'github-slugger';
import type { MdastPluginInput, MdxJsxFlowElement } from 'satteri';
import { defineMdastPlugin } from 'satteri';

import { SUPPORTED_FRAMEWORKS } from '../types/docs';
// Astro evaluates this module while Vite+ is still loading the task graph, so
// the built workspace package is not available yet.
import { resolveReferenceSlug } from './api-reference-overrides';
import { buildComponentReferenceTocHeadings, createComponentReferenceModel } from './componentReferenceModel';
import { buildFeatureReferenceTocHeadings, createFeatureReferenceModel } from './featureReferenceModel';
import { buildMediaReferenceTocHeadings, createMediaReferenceModel } from './mediaReferenceModel';
import { buildPlayerStoreReferenceTocHeadings, createPlayerStoreReferenceModel } from './playerStoreReferenceModel';
import { getAstroFrontmatter, type MdastVisitorContext } from './satteriAstroData';
import { buildUtilReferenceTocHeadings, createUtilReferenceModel } from './utilReferenceModel';
import { utilReferenceApplies, utilReferenceSlugCandidates } from './utilReferenceSlug';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = path.resolve(__dirname, '../content');

/** Directories of generated reference JSON, one per collection the plugin reads. */
interface ReferenceDirs {
  component: string;
  feature: string;
  util: string;
  media: string;
  preset: string;
}

function referenceDirs(contentDir: string): ReferenceDirs {
  return {
    component: path.join(contentDir, 'generated-component-reference'),
    feature: path.join(contentDir, 'generated-feature-reference'),
    util: path.join(contentDir, 'generated-util-reference'),
    media: path.join(contentDir, 'generated-media-reference'),
    preset: path.join(contentDir, 'generated-preset-reference'),
  };
}

export interface ConditionalHeadingsOptions {
  /**
   * Directory holding the `generated-*-reference` folders. Defaults to the site's content directory; tests point it at
   * a temporary one so they never write beside a running build.
   */
  contentDir?: string;
}

interface ConditionalHeading {
  depth: number;
  text: string;
  slug: string;
  frameworks?: string[];
  styles?: string[];
  tocKind?: string;
}

/**
 * Builds the conditional-heading list used for the docs table of contents.
 *
 * - Tracks which `<FrameworkCase>` / `<StyleCase>` a heading lives in (walking ancestors) and attaches that context.
 * - Reads `<ComponentReference>` / `<FeatureReference>` / `<UtilReference>` / `<MediaReference>` props (and
 *   `<PlayerStoreReference>`, which reads every feature and preset), loads the generated JSON, and injects heading
 *   entries so API-reference sections appear in the TOC.
 *
 * Markdown headings are slugged with a plain GithubSlugger in document order so the slugs match the element ids the
 * markdown-satteri `heading-ids` plugin generates (otherwise TOC anchors would not resolve). API-reference headings
 * keep their model-generated slugs, which match the ids their components render.
 *
 * A factory resets the per-document slugger and heading list. Sätteri has no end hook, so we publish the
 * (mutated-in-place) array reference onto the frontmatter once and keep pushing to it.
 */
export function satteriConditionalHeadings(options: ConditionalHeadingsOptions = {}): MdastPluginInput {
  const dirs = referenceDirs(options.contentDir ?? CONTENT_DIR);

  return () => {
    const headings: ConditionalHeading[] = [];
    const slugger = new GithubSlugger();
    let published = false;

    const publish = (ctx: MdastVisitorContext) => {
      if (published) return;

      const frontmatter = getAstroFrontmatter(ctx);
      if (!frontmatter) return;

      frontmatter.conditionalHeadings = headings;
      published = true;
    };

    return defineMdastPlugin({
      name: 'astro-conditional-headings',

      heading: (node, ctx) => {
        publish(ctx);

        const text = ctx.textContent(node);
        const heading: ConditionalHeading = {
          depth: node.depth,
          text,
          slug: slugger.slug(text),
        };

        const { frameworks, styles } = resolveCaseContext(node, ctx);

        if (frameworks) heading.frameworks = frameworks;

        if (styles) heading.styles = styles;

        headings.push(heading);
      },

      mdxJsxFlowElement: (node, ctx) => {
        switch (node.name) {
          case 'ComponentReference':
            publish(ctx);
            injectComponentReferenceHeadings(node, headings, dirs);
            break;
          case 'FeatureReference':
            publish(ctx);
            injectFeatureReferenceHeadings(node, headings, dirs);
            break;
          case 'UtilReference':
            publish(ctx);
            injectUtilReferenceHeadings(node, headings, resolveCaseContext(node, ctx).frameworks, dirs);
            break;
          case 'MediaReference':
            publish(ctx);
            injectMediaReferenceHeadings(node, headings, dirs);
            break;
          case 'PlayerStoreReference':
            publish(ctx);
            injectPlayerStoreReferenceHeadings(headings, dirs);
            break;
          case 'SkinPickerSection':
            publish(ctx);
            headings.push({ depth: 2, text: 'Choose your skin', slug: 'choose-your-skin' });
            break;
          case 'SourceMediaInstall':
            publish(ctx);
            headings.push({
              depth: 2,
              text: 'Install the media adapter',
              slug: 'install-the-media-adapter',
            });
            break;
        }
      },
    });
  };
}

/** Walk ancestors to find the nearest enclosing FrameworkCase / StyleCase. */
function resolveCaseContext(
  node: Parameters<MdastVisitorContext['parent']>[0],
  ctx: MdastVisitorContext
): { frameworks: string[] | null; styles: string[] | null } {
  let frameworks: string[] | null = null;
  let styles: string[] | null = null;

  let current = ctx.parent(node);

  while (current) {
    if (current.type === 'mdxJsxFlowElement') {
      const el = current as MdxJsxFlowElement;

      if (!frameworks && el.name === 'FrameworkCase') {
        frameworks = extractArrayAttr(el, 'frameworks');
      } else if (!styles && el.name === 'StyleCase') {
        styles = extractArrayAttr(el, 'styles');
      }
    }

    current = ctx.parent(current);
  }

  return { frameworks, styles };
}

function getStringAttr(node: MdxJsxFlowElement, name: string): string | null {
  const attr = node.attributes?.find((a) => a.type === 'mdxJsxAttribute' && a.name === name);

  return attr && typeof attr.value === 'string' ? attr.value : null;
}

/** Parse a JSX expression attribute like `frameworks={["react", "html"]}`. */
function extractArrayAttr(node: MdxJsxFlowElement, name: string): string[] | null {
  const attr = node.attributes?.find((a) => a.type === 'mdxJsxAttribute' && a.name === name);
  if (!attr?.value || typeof attr.value === 'string') return null;

  if (attr.value.type !== 'mdxJsxAttributeValueExpression') return null;

  try {
    return JSON.parse(attr.value.value.trim());
  } catch (e) {
    console.warn(`Failed to parse JSX expression: ${attr.value.value}`, e);
    return null;
  }
}

function readRefJson(dir: string, key: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, `${key}.json`), 'utf-8'));
  } catch {
    return null;
  }
}

function readAllRefJson(dir: string): unknown[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((file) => file.endsWith('.json'))
      .map((file) => readRefJson(dir, file.slice(0, -'.json'.length)))
      .filter((json) => json !== null);
  } catch {
    return [];
  }
}

function injectComponentReferenceHeadings(
  node: MdxJsxFlowElement,
  headings: ConditionalHeading[],
  dirs: ReferenceDirs
) {
  const componentName = getStringAttr(node, 'component');
  if (!componentName) return;

  const json = readRefJson(dirs.component, resolveReferenceSlug(componentName));
  if (!json) return;

  const partOrder = extractArrayAttr(node, 'partOrder');
  const model = createComponentReferenceModel(
    componentName,
    json as Parameters<typeof createComponentReferenceModel>[1],
    partOrder ?? undefined
  );

  headings.push(...buildComponentReferenceTocHeadings(model));
}

function injectFeatureReferenceHeadings(node: MdxJsxFlowElement, headings: ConditionalHeading[], dirs: ReferenceDirs) {
  const featureName = getStringAttr(node, 'feature');
  if (!featureName) return;

  const json = readRefJson(dirs.feature, featureName);
  if (!json) return;

  // SAFETY: This JSON is emitted by the feature-reference builder with the same schema consumed by the site.
  const model = createFeatureReferenceModel(featureName, json as Parameters<typeof createFeatureReferenceModel>[1]);

  headings.push(...buildFeatureReferenceTocHeadings(model));
}

/**
 * `<UtilReference>` picks the reference generated for the page's framework when same-named utils exist, so its headings
 * can differ by framework. Frameworks that resolve to the same file share one set of headings.
 */
function injectUtilReferenceHeadings(
  node: MdxJsxFlowElement,
  headings: ConditionalHeading[],
  caseFrameworks: string[] | null,
  dirs: ReferenceDirs
) {
  const utilName = getStringAttr(node, 'util');
  if (!utilName) return;

  type UtilJson = Parameters<typeof createUtilReferenceModel>[1] & {};

  const slug = getStringAttr(node, 'slug');
  const frameworks: readonly string[] = caseFrameworks ?? SUPPORTED_FRAMEWORKS;
  const variants = new Map<string, { json: UtilJson; frameworks: string[] }>();

  for (const framework of frameworks) {
    for (const candidate of slug ? [slug] : utilReferenceSlugCandidates(utilName, framework)) {
      // SAFETY: This JSON is emitted by the util-reference builder with the same schema consumed by the site.
      const json = variants.get(candidate)?.json ?? (readRefJson(dirs.util, candidate) as UtilJson | null);
      if (!json || (!slug && !utilReferenceApplies(json, framework))) continue;

      const variant = variants.get(candidate) ?? { json, frameworks: [] };

      variant.frameworks.push(framework);
      variants.set(candidate, variant);
      break;
    }
  }

  for (const variant of variants.values()) {
    const model = createUtilReferenceModel(utilName, variant.json);
    // One reference for the whole element needs no condition of its own beyond the enclosing case.
    const scope = variants.size > 1 ? variant.frameworks : caseFrameworks;

    for (const heading of buildUtilReferenceTocHeadings(model)) {
      headings.push(scope ? { ...heading, frameworks: scope } : heading);
    }
  }
}

function injectPlayerStoreReferenceHeadings(headings: ConditionalHeading[], dirs: ReferenceDirs) {
  // SAFETY: These JSON files are emitted by the feature- and preset-reference builders with the schemas the site consumes.
  const model = createPlayerStoreReferenceModel(
    readAllRefJson(dirs.feature) as Parameters<typeof createPlayerStoreReferenceModel>[0],
    readAllRefJson(dirs.preset) as Parameters<typeof createPlayerStoreReferenceModel>[1]
  );

  headings.push(...buildPlayerStoreReferenceTocHeadings(model));
}

function injectMediaReferenceHeadings(node: MdxJsxFlowElement, headings: ConditionalHeading[], dirs: ReferenceDirs) {
  const mediaName = getStringAttr(node, 'media');
  if (!mediaName) return;

  const json = readRefJson(dirs.media, resolveReferenceSlug(mediaName));
  if (!json) return;

  // SAFETY: This JSON is emitted by the media-reference builder with the same schema consumed by the site.
  const model = createMediaReferenceModel(mediaName, json as Parameters<typeof createMediaReferenceModel>[1]);

  headings.push(...buildMediaReferenceTocHeadings(model));
}
