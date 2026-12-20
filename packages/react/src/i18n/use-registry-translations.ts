'use client';

import {
  type FlatTranslations,
  getI18nTranslationsSnapshot,
  type Locale,
  onI18nRegistryChange,
} from '@videojs/core/i18n';
import { useSyncExternalStore } from 'react';

/** Reads the registered translations for `locale`, re-rendering when a layer in its lookup chain changes. */
export function useRegistryTranslations(locale: Locale): FlatTranslations {
  const getSnapshot = () => getI18nTranslationsSnapshot(locale);

  return useSyncExternalStore(onI18nRegistryChange, getSnapshot, getSnapshot);
}
