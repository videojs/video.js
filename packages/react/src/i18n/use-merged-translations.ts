'use client';

import { type FlatTranslations, flattenTranslations, type Locale, type Translations } from '@videojs/core/i18n';
import { useMemo } from 'react';

import { useRegistryTranslations } from './use-registry-translations';

export function useMergedTranslations(
  resolvedLocale: Locale,
  lazyLayer: Partial<FlatTranslations>,
  translationsProp?: Partial<Translations>
): FlatTranslations {
  const registryLayer = useRegistryTranslations(resolvedLocale);

  return useMemo(
    () =>
      ({
        ...lazyLayer,
        ...registryLayer,
        ...flattenTranslations(translationsProp ?? {}),
      }) as FlatTranslations,
    [lazyLayer, registryLayer, translationsProp]
  );
}
