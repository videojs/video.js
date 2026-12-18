export type {
  FlatTranslations,
  Locale,
  TextParams,
  TranslationParams,
  Translations,
  Translator,
} from '@videojs/core/i18n';

export {
  createTranslator,
  findLocaleKeys,
  getI18nTranslations,
  getLocaleKey,
  hasRegisteredLocale,
  isText,
  LOCALES,
  loadLocale,
  onI18nRegistryChange,
  registerI18n,
  resolveTranslation,
  translateText,
} from '@videojs/core/i18n';

export { I18nContext, useLocale, useTranslator } from './context';
export type { I18nContextValue } from './context';
export type { CreateI18nOptions, CreateI18nResult, I18nProviderProps } from './create-i18n';
export { createI18n } from './create-i18n';
export { I18nProvider } from './provider';
export { Text, type TextProps } from './text';
