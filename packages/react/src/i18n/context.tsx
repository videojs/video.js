'use client';

import { createTranslator, DEFAULT_LOCALE, type Locale, type Translations, type Translator } from '@videojs/core/i18n';
import { createContext, useContext, useMemo } from 'react';

import { useRegistryTranslations } from './use-registry-translations';

export type AddLocaleRoot = () => () => void;

export interface I18nContextValue {
  translator: Translator;
  locale: Locale;
  /** True when the locale resolves from an explicit provider prop. */
  localeFromProp: boolean;
  /** @internal True when the nearest provider received an explicit locale prop. */
  localeFromOwnProp?: boolean;
  /** Overrides passed to this provider. */
  translations?: Partial<Translations>;
  /** Callback inherited by nested locale roots. */
  onActiveLocaleChange?: (locale: Locale) => void;
}

/** React context carrying the active translator and locale. @public */
export const I18nContext = createContext<I18nContextValue | null>(null);

export const LocaleRootContext = createContext<AddLocaleRoot | undefined>(undefined);

/**
 * Returns the translator for the nearest `I18nProvider`, or English defaults when none is mounted.
 *
 * @public
 */
export function useTranslator(): Translator {
  const ctx = useContext(I18nContext);
  const registryLayer = useRegistryTranslations(DEFAULT_LOCALE);
  const fallback = useMemo(() => createTranslator(registryLayer, DEFAULT_LOCALE), [registryLayer]);

  if (!ctx) {
    return fallback;
  }

  return ctx.translator;
}

/**
 * Returns the active BCP 47 locale tag from the nearest `I18nProvider`, or `'en'` when none is mounted.
 *
 * @public
 */
export function useLocale(): Locale {
  const ctx = useContext(I18nContext);

  return ctx?.locale ?? DEFAULT_LOCALE;
}
