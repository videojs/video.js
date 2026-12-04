import {
  INSTALLATION_FRAMEWORKS,
  INSTALLATION_METHODS,
  installationMethodsForFramework,
  type InstallationFramework,
  type InstallationMethod,
} from '@videojs/installation';

import type { SupportedFramework } from '../../types/docs.ts';

export const INSTALLATION_ROUTE_SEGMENTS = ['react', 'html', 'vue', 'svelte', 'shadcn', 'cdn'] as const;
export type InstallationRouteSegment = (typeof INSTALLATION_ROUTE_SEGMENTS)[number];

export interface InstallationRouteConfig {
  description: string;
  framework: SupportedFramework;
  frameworks: readonly SupportedFramework[];
  /** The installation method every selection on this route uses. */
  method: InstallationMethod;
  /** The framework the route selects; on the Shadcn route, the default of its `framework` query parameter. */
  pickerFramework: InstallationFramework;
  slug: string;
}

/** Public installation routes and the source document each route renders. */
export const INSTALLATION_ROUTES = {
  react: {
    description:
      'Install Video.js in React and build an accessible, customizable video player with composable controls',
    framework: 'react',
    frameworks: ['react'],
    method: 'packaged',
    pickerFramework: 'react',
    slug: 'guides/installation',
  },
  html: {
    description: 'Install Video.js with HTML custom elements and build an accessible, customizable video player',
    framework: 'html',
    frameworks: ['html'],
    method: 'packaged',
    pickerFramework: 'html',
    slug: 'guides/installation',
  },
  vue: {
    description: 'Install Video.js in Vue or Nuxt and build a video player with HTML custom elements',
    framework: 'html',
    frameworks: ['html'],
    method: 'packaged',
    pickerFramework: 'vue',
    slug: 'guides/installation-vue',
  },
  svelte: {
    description: 'Install Video.js in Svelte or SvelteKit and build a video player with HTML custom elements',
    framework: 'html',
    frameworks: ['html'],
    method: 'packaged',
    pickerFramework: 'svelte',
    slug: 'guides/installation-svelte',
  },
  shadcn: {
    description: 'Add editable React or HTML skin source with the Shadcn registry',
    framework: 'react',
    frameworks: ['react', 'html'],
    method: 'shadcn',
    pickerFramework: 'react',
    slug: 'guides/installation-shadcn',
  },
  cdn: {
    description: 'Load Video.js from jsDelivr and build an HTML video player without installing Video.js packages',
    framework: 'html',
    frameworks: ['html'],
    method: 'cdn',
    pickerFramework: 'html',
    slug: 'guides/installation-cdn',
  },
} as const satisfies Record<InstallationRouteSegment, InstallationRouteConfig>;

export interface StaticInstallationRouteConfig {
  description: string;
  framework: SupportedFramework;
  slug: string;
}

/**
 * Installation guides written by hand, for frameworks that are not in `@videojs/installation` yet. They share the
 * installation URL and the framework cards with the routes above and nothing else: no pickers, generated code, query
 * state, agent prompt, or CLI support, so `getInstallationRouteSegment` does not match them.
 *
 * This is a temporary exception. A framework moves from here to `INSTALLATION_ROUTES` when it joins that package, which
 * is also the requirement for it to leave alpha. `site/AGENTS.md` lists everything the exception covers.
 */
export const STATIC_INSTALLATION_ROUTES = {
  'react-native': {
    description: 'Run the alpha Video.js player for React Native in the example app in the Video.js repository',
    framework: 'react-native',
    slug: 'guides/installation-react-native',
  },
} as const satisfies Record<string, StaticInstallationRouteConfig>;

export type StaticInstallationRouteSegment = keyof typeof STATIC_INSTALLATION_ROUTES;

export const STATIC_INSTALLATION_ROUTE_SEGMENTS = Object.keys(
  STATIC_INSTALLATION_ROUTES
) as StaticInstallationRouteSegment[];

export function isStaticInstallationRouteSegment(value: string | undefined): value is StaticInstallationRouteSegment {
  return STATIC_INSTALLATION_ROUTE_SEGMENTS.some((route) => route === value);
}

export const CANONICAL_INSTALLATION_SLUGS: ReadonlySet<string> = new Set(
  [...Object.values(INSTALLATION_ROUTES), ...Object.values(STATIC_INSTALLATION_ROUTES)].map(({ slug }) => slug)
);

export function isInstallationRouteSegment(value: string | undefined): value is InstallationRouteSegment {
  return INSTALLATION_ROUTE_SEGMENTS.some((route) => route === value);
}

/** Parent path of every installation guide; it redirects to the reader's framework. */
export const INSTALLATION_ROUTE_PREFIX = '/docs/guides/installation';

export function getInstallationRoutePath(route: InstallationRouteSegment | StaticInstallationRouteSegment): string {
  return `${INSTALLATION_ROUTE_PREFIX}/${route}`;
}

/** The installation guide a framework's readers start from. */
export function getInstallationRoutePathForFramework(framework: SupportedFramework): string {
  if (isInstallationRouteSegment(framework)) return getInstallationRoutePath(framework);

  const route = STATIC_INSTALLATION_ROUTE_SEGMENTS.find(
    (candidate) => STATIC_INSTALLATION_ROUTES[candidate].framework === framework
  );
  if (!route) throw new Error(`No installation guide is registered for "${framework}".`);

  return getInstallationRoutePath(route);
}

export const SHADCN_INSTALLATION_PATH = getInstallationRoutePath('shadcn');

function installationPathSegment(pathname: string): string | null {
  const normalized = pathname.replace(/\.md$/, '').replace(/\/$/, '');
  const prefix = `${INSTALLATION_ROUTE_PREFIX}/`;

  return normalized.startsWith(prefix) ? normalized.slice(prefix.length) : null;
}

/** Resolve a canonical installation route from its HTML or Markdown pathname. */
export function getInstallationRouteSegment(pathname: string): InstallationRouteSegment | null {
  const route = installationPathSegment(pathname) ?? undefined;

  return isInstallationRouteSegment(route) ? route : null;
}

/** Resolve a hand-written installation route from its HTML or Markdown pathname. */
export function getStaticInstallationRouteSegment(pathname: string): StaticInstallationRouteSegment | null {
  const route = installationPathSegment(pathname) ?? undefined;

  return isStaticInstallationRouteSegment(route) ? route : null;
}

/** The hand-written installation route that renders a guide slug. */
export function getStaticInstallationRouteForSlug(
  slug: string | null | undefined
): StaticInstallationRouteSegment | null {
  return STATIC_INSTALLATION_ROUTE_SEGMENTS.find((route) => STATIC_INSTALLATION_ROUTES[route].slug === slug) ?? null;
}

const INSTALLATION_FRAMEWORK_TITLES = {
  react: 'React',
  html: 'HTML',
  vue: 'Vue',
  svelte: 'Svelte',
} as const satisfies Record<InstallationFramework, string>;

const INSTALLATION_METHOD_TITLES = {
  packaged: 'Packaged modules',
  shadcn: 'Editable Shadcn source',
  cdn: 'CDN',
} as const satisfies Record<InstallationMethod, string>;

export interface InstallationMarkdownGuide {
  label: string;
  /** Root-relative Markdown path, with the query that selects the framework on the Shadcn route. */
  path: string;
}

export interface InstallationMarkdownGuideGroup {
  method: InstallationMethod;
  title: string;
  guides: readonly InstallationMarkdownGuide[];
}

function installationMarkdownGuidesFor(route: InstallationRouteSegment): InstallationMarkdownGuide[] {
  const { method, pickerFramework } = INSTALLATION_ROUTES[route];
  const path = `${getInstallationRoutePath(route)}.md`;

  if (method === 'cdn') return [{ label: 'HTML from jsDelivr', path }];

  if (method === 'packaged') return [{ label: INSTALLATION_FRAMEWORK_TITLES[pickerFramework], path }];

  return INSTALLATION_FRAMEWORKS.filter((framework) => installationMethodsForFramework(framework).includes(method)).map(
    (framework) => ({
      label: `${INSTALLATION_FRAMEWORK_TITLES[framework]} source`,
      path: `${path}?framework=${framework}`,
    })
  );
}

/** The Markdown entry point for every installation route and Shadcn source framework, grouped by method. */
export function installationMarkdownGuides(): InstallationMarkdownGuideGroup[] {
  return INSTALLATION_METHODS.map((method) => ({
    method,
    title: INSTALLATION_METHOD_TITLES[method],
    guides: INSTALLATION_ROUTE_SEGMENTS.filter((route) => INSTALLATION_ROUTES[route].method === method).flatMap(
      installationMarkdownGuidesFor
    ),
  }));
}

export function isShadcnInstallationUrl(url: Pick<URL, 'pathname'>): boolean {
  return getInstallationRouteSegment(url.pathname) === 'shadcn';
}

/**
 * The installation route that renders a guide slug. React and HTML share one document, so `framework` picks between
 * them.
 */
export function getInstallationRouteForSlug(
  slug: string | null | undefined,
  framework: SupportedFramework
): InstallationRouteSegment | null {
  if (isInstallationRouteSegment(framework) && slug === INSTALLATION_ROUTES[framework].slug) return framework;

  return (
    INSTALLATION_ROUTE_SEGMENTS.find(
      (route) => route !== 'react' && route !== 'html' && INSTALLATION_ROUTES[route].slug === slug
    ) ?? null
  );
}
