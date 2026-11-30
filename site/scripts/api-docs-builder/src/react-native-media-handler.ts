/**
 * React Native media component extraction.
 *
 * `@videojs/react-native` exports everything from its root entry and renders a native view, so none of the HTML media
 * element model applies: there is no tag name, attribute, DOM event, or CSS custom property to report. What carries
 * over from the React media components is the authoring convention, and discovery reads only that:
 *
 * - A root value export initialized with `forwardRef<Adapter, Props>(...)`
 * - Whose body calls `useSyncProps(media, props, defaults)`
 *
 * The keys of `defaults` are the props written to the media adapter, and their values are the defaults. Types and
 * descriptions come from the matching members of `Props`. The rest of `Props` is passed to the native view, so it is
 * summarized instead of listed: whether it extends `ViewProps`, and whether it declares `children` as `never`.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

import type { CallExpression, Expression, TSType } from 'oxc-parser';

import { formatProperties } from './formatter.js';
import { objectEntries, resolveDefaultsObject } from './media-element-handler.js';
import {
  OxcProject,
  type ResolvedDeclaration,
  type SourceFile,
  sourceText,
  staticName,
  unwrapExpression,
  unwrapType,
  walkAst,
} from './oxc-project.js';
import type { ReactNativeMediaReference } from './types.js';
import { pascalToKebab } from './utils.js';

export interface ReactNativeMediaResult {
  name: string;
  /** Output file stem: the kebab-cased export name. */
  slug: string;
  reference: ReactNativeMediaReference;
}

/** Generate media component references for the React Native package. Returns nothing when the package is absent. */
export function generateReactNativeMediaReferences(monorepoRoot: string): ReactNativeMediaResult[] {
  const entryPath = path.join(monorepoRoot, 'packages/react-native/src/index.tsx');
  if (!fs.existsSync(entryPath)) return [];

  const project = new OxcProject(monorepoRoot);
  const entry = project.source(entryPath);
  if (!entry) return [];

  const results: ReactNativeMediaResult[] = [];

  for (const name of valueExportNames(entry)) {
    const resolved = project.resolveExport(entryPath, name);
    const reference = resolved ? extractMediaReference(name, resolved, project) : undefined;

    if (reference) results.push({ name, slug: pascalToKebab(name), reference });
  }

  return results.sort((a, b) => a.name.localeCompare(b.name));
}

function valueExportNames(file: SourceFile): string[] {
  const names: string[] = [];

  for (const node of file.program.body) {
    if (node.type !== 'ExportNamedDeclaration' || node.exportKind === 'type') continue;

    for (const specifier of node.specifiers) {
      if (specifier.exportKind === 'type') continue;

      names.push(specifier.exported.type === 'Literal' ? String(specifier.exported.value) : specifier.exported.name);
    }
  }

  return names;
}

function extractMediaReference(
  name: string,
  resolved: ResolvedDeclaration,
  project: OxcProject
): ReactNativeMediaReference | undefined {
  const { file, declaration } = resolved;
  if (declaration.type !== 'VariableDeclarator' || !declaration.init) return undefined;

  const initializer = unwrapExpression(declaration.init);
  if (!isCallTo(initializer, 'forwardRef')) return undefined;

  const propsType = initializer.typeArguments?.params[1];
  const defaultsExpression = findSyncedDefaults(initializer);
  if (!propsType || !defaultsExpression) return undefined;

  const defaults = resolveDefaultsObject(file, defaultsExpression, project);
  if (!defaults) return undefined;

  const members = project.interfaceMembers({ file, type: propsType });
  const documented = formatProperties(project, members);
  const props: ReactNativeMediaReference['props'] = {};

  for (const [prop, value] of [...objectEntries(defaults.object, defaults.file, project, new Set())].sort()) {
    const { required: _required, ...definition } = documented[prop] ?? { type: 'unknown' };

    props[prop] = { ...definition, default: value };
  }

  const acceptsChildren = !members.some(
    ({ member }) =>
      member.type === 'TSPropertySignature' &&
      staticName(member.key) === 'children' &&
      member.typeAnnotation?.typeAnnotation.type === 'TSNeverKeyword'
  );

  return { name, props, acceptsViewProps: extendsViewProps(file, propsType, project), acceptsChildren };
}

function isCallTo(expression: Expression, callee: string): expression is CallExpression {
  return (
    expression.type === 'CallExpression' && expression.callee.type === 'Identifier' && expression.callee.name === callee
  );
}

/** The `defaults` argument of the `useSyncProps(media, props, defaults)` call inside a component. */
function findSyncedDefaults(component: CallExpression): Expression | undefined {
  let defaults: Expression | undefined;

  walkAst(component, (node) => {
    if (node.type !== 'CallExpression' || !isCallTo(node, 'useSyncProps')) return;

    const argument = node.arguments[2];

    if (argument && argument.type !== 'SpreadElement') defaults = argument;
  });

  return defaults;
}

function extendsViewProps(file: SourceFile, propsType: TSType, project: OxcProject): boolean {
  const reference = unwrapType(propsType);
  if (reference.type !== 'TSTypeReference') return false;

  const declaration = project.resolveTypeDeclaration(file.filePath, reference.typeName);
  if (declaration?.declaration.type !== 'TSInterfaceDeclaration') return false;

  return declaration.declaration.extends.some((heritage) =>
    /\bViewProps\b/.test(sourceText(declaration.file, heritage))
  );
}
