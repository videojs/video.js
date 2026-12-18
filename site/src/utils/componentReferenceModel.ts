import type { ComponentReference, PartReference } from '@/types/component-reference';
import { isWebFramework, SUPPORTED_FRAMEWORKS, type SupportedFramework, WEB_FRAMEWORKS } from '@/types/docs';

export interface ApiReferenceSection {
  key: string;
  title: string;
  id: string;
  depth: number;
  frameworks?: SupportedFramework[];
  tocKind?: string;
}

export interface PartModel {
  id: string;
  name: string;
  /**
   * The HTML element's own description when it has one; otherwise the web frameworks share the React part's. React
   * Native has only its own, because the React wording describes DOM output.
   */
  descriptionByFramework: Record<SupportedFramework, string | undefined>;
  componentName: string;
  labelByFramework: Record<SupportedFramework, string>;
  frameworks: SupportedFramework[];
  sections: ApiReferenceSection[];
  data: PartReference;
}

interface ComponentReferenceModelBase {
  componentName: string;
  heading: { id: string; depth: number; text: string };
  data: ComponentReference;
}

export interface MultiPartModel extends ComponentReferenceModelBase {
  hasParts: true;
  sections: [];
  parts: PartModel[];
}

export interface SingleModel extends ComponentReferenceModelBase {
  hasParts: false;
  sections: ApiReferenceSection[];
  parts: [];
}

export type ComponentReferenceModel = MultiPartModel | SingleModel;

export interface TocHeading {
  depth: number;
  text: string;
  slug: string;
  frameworks?: SupportedFramework[];
  tocKind?: string;
}

type SubsectionKey = 'props' | 'state' | 'dataAttributes' | 'cssCustomProperties';

interface SubsectionDef {
  key: SubsectionKey;
  title: string;
  singleId: string;
  suffix: string;
  /** Set for a section only some frameworks have. Data attributes and CSS custom properties exist in the DOM alone. */
  frameworks?: readonly SupportedFramework[];
}

const API_REFERENCE_SUBSECTIONS: readonly SubsectionDef[] = Object.freeze([
  { key: 'props', title: 'Props', singleId: 'props', suffix: 'props' },
  { key: 'state', title: 'State', singleId: 'state', suffix: 'state' },
  {
    key: 'dataAttributes',
    title: 'Data attributes',
    singleId: 'data-attributes',
    suffix: 'data-attributes',
    frameworks: WEB_FRAMEWORKS,
  },
  {
    key: 'cssCustomProperties',
    title: 'CSS custom properties',
    singleId: 'css-custom-properties',
    suffix: 'css-custom-properties',
    frameworks: WEB_FRAMEWORKS,
  },
]);

export const API_REFERENCE_SUBSECTION_TITLES = Object.freeze(API_REFERENCE_SUBSECTIONS.map((section) => section.title));

function hasEntries(value: Record<string, unknown> | undefined): boolean {
  return Object.keys(value ?? {}).length > 0;
}

/**
 * Frameworks a component or part is built for: the web ones, plus any other framework the builder recorded a platform
 * for.
 */
function availableFrameworks(source: PartReference | ComponentReference): SupportedFramework[] {
  return SUPPORTED_FRAMEWORKS.filter((framework) => isWebFramework(framework) || Boolean(source.platforms[framework]));
}

/** Frameworks a props table has rows for. A prop without `frameworks` belongs to every available framework. */
function propFrameworks(source: PartReference | ComponentReference): SupportedFramework[] {
  const available = availableFrameworks(source);
  const used = new Set(
    Object.values(source.props).flatMap((prop) => [
      ...(prop.frameworks ?? available),
      // A prop React Native declares with its own type has a row there too.
      ...(prop.reactNative ? (['react-native'] as const) : []),
    ])
  );

  return available.filter((framework) => used.has(framework));
}

/**
 * Frameworks a State table applies to. The web frameworks always expose the core state, through render props and data
 * attributes. A React Native component exposes it only when the builder found `State` in its namespace.
 */
function stateFrameworks(source: PartReference | ComponentReference): SupportedFramework[] {
  const available = availableFrameworks(source);

  return source.platforms['react-native']?.exposesState
    ? available
    : available.filter((framework) => framework !== 'react-native');
}

function sectionFrameworks(
  definition: SubsectionDef,
  source: PartReference | ComponentReference
): readonly SupportedFramework[] | undefined {
  if (definition.key === 'props') return propFrameworks(source);

  if (definition.key === 'state') return stateFrameworks(source);

  return definition.frameworks;
}

function createSections(
  source: PartReference | ComponentReference,
  options: { forPart: true; partId: string } | { forPart: false }
): ApiReferenceSection[] {
  const sections: ApiReferenceSection[] = API_REFERENCE_SUBSECTIONS.flatMap((definition) => {
    if (!hasEntries(source[definition.key])) {
      return [];
    }

    const frameworks = sectionFrameworks(definition, source);
    // A section every available framework has needs no restriction.
    const restricts = frameworks && frameworks.length < availableFrameworks(source).length;
    const frameworkRestriction = restricts ? { frameworks: [...frameworks] } : {};

    if (options.forPart) {
      return [
        {
          key: definition.key,
          title: definition.title,
          id: `${options.partId}-${definition.suffix}`,
          depth: 4,
          tocKind: 'api-reference-subsection',
          ...frameworkRestriction,
        },
      ];
    }

    return [
      {
        key: definition.key,
        title: definition.title,
        id: definition.singleId,
        depth: 3,
        ...frameworkRestriction,
      },
    ];
  });

  if (source.platforms.html?.events?.length) {
    const section: ApiReferenceSection = {
      key: 'events',
      title: 'Events',
      id: options.forPart ? `${options.partId}-events` : 'events',
      depth: options.forPart ? 4 : 3,
      frameworks: ['html'],
    };

    if (options.forPart) section.tocKind = 'api-reference-subsection';

    sections.push(section);
  }

  return sections;
}

export function createComponentReferenceModel(
  componentName: string,
  apiReference: ComponentReference | null,
  partOrder?: string[]
): ComponentReferenceModel | null {
  if (!apiReference) {
    return null;
  }

  const hasParts = Boolean(apiReference.parts && Object.keys(apiReference.parts).length > 0);

  if (hasParts) {
    let partEntries = Object.entries(apiReference.parts!);

    if (partOrder) {
      const orderMap = new Map(partOrder.map((id, i) => [id, i]));

      partEntries = partEntries.slice().sort((a, b) => {
        const ai = orderMap.has(a[0]) ? orderMap.get(a[0])! : Number.MAX_SAFE_INTEGER;
        const bi = orderMap.has(b[0]) ? orderMap.get(b[0])! : Number.MAX_SAFE_INTEGER;

        return ai - bi;
      });
    }

    const parts: PartModel[] = partEntries.map(([partId, part]) => ({
      id: partId,
      name: part.name,
      descriptionByFramework: {
        react: part.description,
        html: part.platforms?.html?.description ?? part.description,
        'react-native': part.platforms?.['react-native']?.description,
      },
      componentName: `${componentName}.${part.name}`,
      labelByFramework: {
        react: part.name,
        html: part.platforms?.html?.tagName ?? part.name,
        'react-native': part.platforms?.['react-native']?.name ?? part.name,
      },
      frameworks: SUPPORTED_FRAMEWORKS.filter((framework) => Boolean(part.platforms?.[framework])),
      sections: createSections(part, { forPart: true, partId }),
      data: part,
    }));

    return {
      componentName,
      hasParts: true,
      heading: {
        id: 'api-reference',
        depth: 2,
        text: 'API Reference',
      },
      sections: [],
      parts,
      data: apiReference,
    };
  }

  return {
    componentName,
    hasParts: false,
    heading: {
      id: 'api-reference',
      depth: 2,
      text: 'API Reference',
    },
    sections: createSections(apiReference, { forPart: false }),
    parts: [],
    data: apiReference,
  };
}

/**
 * Whether a single-part reference has a table to show for a framework. A React Native component that takes only its
 * host view's props, and hands no state out, has none; its page documents those props in prose instead.
 */
export function hasSectionsForFramework(model: SingleModel, framework: SupportedFramework): boolean {
  // The web frameworks keep their heading whatever the tables hold.
  if (isWebFramework(framework)) return true;

  return model.sections.some((section) => !section.frameworks || section.frameworks.includes(framework));
}

export function buildComponentReferenceTocHeadings(apiReferenceModel: ComponentReferenceModel | null): TocHeading[] {
  if (!apiReferenceModel) {
    return [];
  }

  // A framework with no table gets no "API Reference" heading either.
  const headingFrameworks = apiReferenceModel.hasParts
    ? SUPPORTED_FRAMEWORKS
    : SUPPORTED_FRAMEWORKS.filter((framework) => hasSectionsForFramework(apiReferenceModel, framework));

  const headings: TocHeading[] = [
    {
      depth: apiReferenceModel.heading.depth,
      text: apiReferenceModel.heading.text,
      slug: apiReferenceModel.heading.id,
      ...(headingFrameworks.length < SUPPORTED_FRAMEWORKS.length ? { frameworks: [...headingFrameworks] } : {}),
    },
  ];

  if (apiReferenceModel.hasParts) {
    for (const part of apiReferenceModel.parts) {
      // Only emit headings for frameworks the part supports
      for (const framework of SUPPORTED_FRAMEWORKS) {
        if (!part.frameworks.includes(framework)) continue;

        headings.push({
          depth: 3,
          text: part.labelByFramework[framework],
          slug: part.id,
          frameworks: [framework],
        });
      }

      for (const section of part.sections) {
        const frameworks = section.frameworks
          ? part.frameworks.filter((framework) => section.frameworks!.includes(framework))
          : part.frameworks;

        headings.push({
          depth: section.depth,
          text: section.title,
          slug: section.id,
          tocKind: section.tocKind,
          ...(frameworks.length < SUPPORTED_FRAMEWORKS.length ? { frameworks } : {}),
        });
      }
    }

    return headings;
  }

  for (const section of apiReferenceModel.sections) {
    headings.push({
      depth: section.depth,
      text: section.title,
      slug: section.id,
      ...(section.frameworks ? { frameworks: section.frameworks } : {}),
    });
  }

  return headings;
}
