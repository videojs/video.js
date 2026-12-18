import { hasMissingEnglishTranslations } from './browser-translation';
import { LOCALES, localeAliases } from './locales';
import type { Locale, Translations } from './params';
import { findLocaleKeys, getLocaleKey, hasRegisteredLocale } from './registry';
import { flattenTranslations } from './utils';

let builtInLocaleKeys: Set<string> | undefined;
const warnedLocaleKeys = new Set<string>();

/**
 * Warns once per locale when a provider created without a loader resolves to a locale that a built-in pack covers but
 * no registered locale does, and its own translations leave labels missing. Those labels would otherwise fall back to
 * browser translation or English without any signal. Call it behind `__DEV__`.
 *
 * @param locale - Resolved provider locale.
 * @param translations - The provider's own translations for `locale`. Covering every label means no warning.
 * @internal
 */
export function warnUnloadedLocalePack(locale: Locale, translations?: Partial<Translations>): void {
  builtInLocaleKeys ??= new Set([...LOCALES, ...localeAliases(LOCALES)].map((tag) => getLocaleKey(tag)));

  for (const tag of findLocaleKeys(locale)) {
    if (hasRegisteredLocale(tag)) return;

    const key = getLocaleKey(tag);
    if (!builtInLocaleKeys.has(key)) continue;

    if (warnedLocaleKeys.has(key)) return;

    if (translations && !hasMissingEnglishTranslations(flattenTranslations(translations as Translations))) return;

    warnedLocaleKeys.add(key);

    console.warn(
      `[videojs] createI18n() has no loader, so the built-in "${tag}" locale pack isn't loaded. Labels without a translation fall back to browser translation, where available, or English. Pass \`{ loader: loadLocale }\` to load built-in packs, or register "${tag}" with registerI18n().`
    );

    return;
  }
}
