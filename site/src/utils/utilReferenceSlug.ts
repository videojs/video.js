import { kebabCase } from 'es-toolkit/string';

const UTIL_SLUG_OVERRIDES: Record<string, string> = {
  registerI18n: 'register-i18n',
  getI18nTranslations: 'get-i18n-translations',
  hasRegisteredLocale: 'has-registered-locale',
  onI18nRegistryChange: 'on-i18n-registry-change',
  createI18n: 'create-i18n',
  createTranslator: 'create-translator',
  I18nProvider: 'i18n-provider',
  I18nController: 'i18n-controller',
};

export function utilReferenceSlug(name: string): string {
  return UTIL_SLUG_OVERRIDES[name] ?? kebabCase(name);
}

/**
 * The slug of a util whose bare slug another framework's same-named util already holds, such as
 * `react-native-create-player` beside React's `create-player`.
 */
export function frameworkUtilReferenceSlug(slug: string, framework: string): string {
  return `${framework}-${slug}`;
}

/**
 * The reference slugs to try for a util on one framework's page, most specific first: the framework's own variant, then
 * the bare slug.
 */
export function utilReferenceSlugCandidates(name: string, framework: string | null | undefined): string[] {
  const slug = utilReferenceSlug(name);

  return framework ? [frameworkUtilReferenceSlug(slug, framework), slug] : [slug];
}

/** Whether a reference describes the util a framework's readers import. An untagged reference is shared by all. */
export function utilReferenceApplies(
  reference: { frameworks?: readonly string[] | undefined },
  framework: string | null | undefined
): boolean {
  if (!reference.frameworks || !framework) return true;

  return reference.frameworks.includes(framework);
}
