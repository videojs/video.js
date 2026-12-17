import { kebabCase } from 'es-toolkit/string';

import type { UtilOverload, UtilReference } from '@/types/util-reference';

export interface UtilReferenceSection {
  key: 'parameters' | 'returnValue';
  title: string;
  id: string;
  depth: number;
}

export interface OverloadModel {
  id: string;
  label: string | undefined;
  index: number;
  description: string | undefined;
  signature: string | undefined;
  sections: UtilReferenceSection[];
  data: UtilOverload;
}

interface Heading {
  id: string;
  depth: number;
  text: string;
}

export interface SingleOverloadModel {
  name: string;
  description: string | undefined;
  isMultiOverload: false;
  heading: Heading;
  sections: UtilReferenceSection[];
  signature: string | undefined;
  overload: UtilOverload;
}

export interface MultiOverloadModel {
  name: string;
  description: string | undefined;
  isMultiOverload: true;
  heading: Heading;
  overloads: OverloadModel[];
}

export type UtilReferenceModel = SingleOverloadModel | MultiOverloadModel;

export function createUtilReferenceModel(name: string, ref: UtilReference | null): UtilReferenceModel | null {
  if (!ref) {
    return null;
  }

  const isMultiOverload = ref.overloads.length > 1;

  if (isMultiOverload) {
    const overloads = ref.overloads.map((overload, index): OverloadModel => {
      const label = overload.label;
      const overloadId = label ? kebabCase(label) : `overload-${index + 1}`;
      const sections: UtilReferenceSection[] = [];

      if (Object.keys(overload.parameters).length > 0) {
        sections.push({
          key: 'parameters',
          title: 'Parameters',
          id: `${overloadId}-parameters`,
          depth: 4,
        });
      }

      sections.push({
        key: 'returnValue',
        title: 'Return Value',
        id: `${overloadId}-return-value`,
        depth: 4,
      });

      return {
        id: overloadId,
        label,
        index: index + 1,
        description: overload.description,
        signature: formatSignature(name, overload),
        sections,
        data: overload,
      };
    });

    return {
      name,
      description: ref.description,
      isMultiOverload: true,
      heading: {
        id: 'api-reference',
        depth: 2,
        text: 'API Reference',
      },
      overloads,
    };
  }

  const overload = ref.overloads[0]!;
  const sections: UtilReferenceSection[] = [];

  if (Object.keys(overload.parameters).length > 0) {
    sections.push({
      key: 'parameters',
      title: 'Parameters',
      id: 'parameters',
      depth: 3,
    });
  }

  sections.push({
    key: 'returnValue',
    title: 'Return Value',
    id: 'return-value',
    depth: 3,
  });

  return {
    name,
    description: ref.description,
    isMultiOverload: false,
    heading: {
      id: 'api-reference',
      depth: 2,
      text: 'API Reference',
    },
    sections,
    signature: formatSignature(name, overload),
    overload,
  };
}

function formatSignature(name: string, overload: UtilOverload): string | undefined {
  if (!overload.typeParameters) return undefined;

  const typeParameters = overload.typeParameters
    .map((parameter) => {
      const prefix = parameter.const ? 'const ' : '';
      const constraint = parameter.constraint ? ` extends ${parameter.constraint}` : '';
      const fallback = parameter.default ? ` = ${parameter.default}` : '';

      return `${prefix}${parameter.name}${constraint}${fallback}`;
    })
    .join(', ');
  const parameters = Object.entries(overload.parameters)
    .map(([parameter, definition]) => {
      if (definition.rest) return `...${parameter}`;

      return `${parameter}${definition.required ? '' : '?'}`;
    })
    .join(', ');

  const generics = typeParameters ? `<${typeParameters}>` : '';

  // A constructor call yields the instance, so its type follows from the class name.
  if (overload.construct) return `new ${name}${generics}(${parameters})`;

  return `${name}${generics}(${parameters}): ${overload.returnType ?? overload.returnValue.type}`;
}

export function buildUtilReferenceTocHeadings(
  model: UtilReferenceModel | null
): Array<{ depth: number; text: string; slug: string }> {
  if (!model) {
    return [];
  }

  const headings: Array<{ depth: number; text: string; slug: string }> = [
    {
      depth: model.heading.depth,
      text: model.heading.text,
      slug: model.heading.id,
    },
  ];

  if (model.isMultiOverload) {
    for (const overload of model.overloads) {
      headings.push({
        depth: 3,
        text: overload.label ?? `Overload ${overload.index}`,
        slug: overload.id,
      });

      for (const section of overload.sections) {
        headings.push({
          depth: section.depth,
          text: section.title,
          slug: section.id,
        });
      }
    }

    return headings;
  }

  for (const section of model.sections) {
    headings.push({
      depth: section.depth,
      text: section.title,
      slug: section.id,
    });
  }

  return headings;
}

/**
 * Drop named fields from every overload's return table. A page uses this to leave out members its readers should not
 * call, such as plumbing a class exposes for the library's own use. A name no overload returns is an error, so the list
 * cannot outlive the member it hides.
 */
export function omitUtilReturnFields(ref: UtilReference, names: readonly string[] | undefined): UtilReference {
  if (!names || names.length === 0) return ref;

  const found = new Set<string>();
  const overloads = ref.overloads.map((overload) => {
    const { fields } = overload.returnValue;
    if (!fields) return overload;

    const kept = Object.fromEntries(
      Object.entries(fields).filter(([name]) => {
        if (!names.includes(name)) return true;

        found.add(name);
        return false;
      })
    );

    return { ...overload, returnValue: { ...overload.returnValue, fields: kept } };
  });

  const unknown = names.filter((name) => !found.has(name));

  if (unknown.length > 0) {
    throw new Error(`${ref.name} returns no field named ${unknown.map((name) => `"${name}"`).join(', ')}.`);
  }

  return { ...ref, overloads };
}
