'use client';

import { createTranslator, type Locale, type Translations, warnUnloadedLocalePack } from '@videojs/core/i18n';
import { effectiveLocale } from '@videojs/utils/dom';
import { type Context, type ReactNode, type RefObject, useContext, useEffect, useMemo } from 'react';

import { I18nContext, type I18nContextValue, LocaleRootContext, useLocale, useTranslator } from './context';
import { getProviderRootProps, type I18nProviderRootProps } from './get-provider-root-props';
import { useAmbientLang } from './use-ambient-lang';
import { useLangRootElement } from './use-lang-root-element';
import { type LocaleLoader, useLazyTranslations } from './use-lazy-translations';
import { useLocaleRootNotifications } from './use-locale-root-notifications';
import { useMergedTranslations } from './use-merged-translations';

export interface CreateI18nOptions {
  /**
   * Loads translations for a locale tag on demand. Pass `loadLocale` to lazy-load the built-in locale packs. Omit to
   * rely only on registered locales and the `translations` prop, so a bundler emits none of the packs.
   */
  loader?: LocaleLoader;
}

export interface I18nProviderProps {
  /**
   * Forces the active locale. Omit to inherit the nearest non-empty `lang` by walking DOM ancestors from
   * {@link langRootRef} when set, otherwise from `document.documentElement` (typically `<html lang>`). Updates when any
   * `lang` attribute changes anywhere under `<html>`, or when subtree moves alter which ancestor supplies `lang`. For
   * SSR, pass `locale` explicitly.
   */
  locale?: Locale;
  /**
   * Element whose ancestor chain is searched for a non-empty `lang` when {@link locale} is omitted—for example a ref to
   * your player shell `HTMLElement`.
   */
  langRootRef?: RefObject<Element | null>;
  /**
   * Per-locale string overrides merged on top of the global registry and any lazy built-in packs for {@link locale}.
   * Applies to translated `aria-label` values and tooltip copy for skin controls wired through `useTranslator`.
   *
   * @example
   *   ```tsx
   *   <I18nProvider locale="ja" translations={{ buttons: { play: '再生', pause: '一時停止' } }}>
   *     <VideoSkin />
   *   </I18nProvider>;
   *   ```;
   */
  translations?: Partial<Translations>;
  children: ReactNode;
  /** Fires when the resolved locale changes (caption selection hooks may use this later). */
  onActiveLocaleChange?: (locale: Locale) => void;
}

export interface CreateI18nResult {
  I18nContext: Context<I18nContextValue | null>;
  I18nProvider: (props: I18nProviderProps) => ReactNode;
  useTranslator: typeof useTranslator;
  useLocale: typeof useLocale;
}

const noLocaleLoader: LocaleLoader = async () => undefined;

/**
 * Creates an i18n provider and hooks for the shared React i18n context. The provider loads no built-in locale packs
 * unless you pass a `loader`, so a bundler emits only the locales you register.
 *
 * @example
 *   ```tsx
 *   import { createI18n, loadLocale } from '@videojs/react/i18n';
 *
 *   // Lazy-load the built-in locale packs, like the default `I18nProvider`.
 *   const { I18nProvider } = createI18n({ loader: loadLocale });
 *   ```;
 *
 * @param options - Optional locale loader.
 * @public
 */
export function createI18n(options?: CreateI18nOptions): CreateI18nResult {
  const loader = options?.loader ?? noLocaleLoader;

  function I18nProviderRoot({
    locale: localeProp,
    langRootRef,
    parentLocale,
    localeFromProp = localeProp !== undefined,
    localeFromOwnProp = localeProp !== undefined,
    translations: translationsProp,
    children,
    onActiveLocaleChange,
    parentAddLocaleRoot,
  }: I18nProviderRootProps): ReactNode {
    const langRootElement = useLangRootElement(langRootRef, parentAddLocaleRoot);
    const ambientLang = useAmbientLang(langRootRef !== undefined, langRootElement);
    const resolvedLocale = useMemo(
      () => effectiveLocale<Locale>(localeProp, ambientLang ?? parentLocale),
      [localeProp, ambientLang, parentLocale]
    );

    const addLocaleRoot = useLocaleRootNotifications(resolvedLocale, onActiveLocaleChange);
    const lazyLayer = useLazyTranslations(resolvedLocale, loader);
    const translations = useMergedTranslations(resolvedLocale, lazyLayer, translationsProp);

    useEffect(() => {
      if (__DEV__ && !options?.loader) warnUnloadedLocalePack(resolvedLocale, translationsProp);
    }, [resolvedLocale, translationsProp]);

    const translator = useMemo(() => createTranslator(translations, resolvedLocale), [translations, resolvedLocale]);

    const value = useMemo<I18nContextValue>(
      () => ({
        translator,
        locale: resolvedLocale,
        localeFromProp,
        localeFromOwnProp,
        ...(translationsProp !== undefined ? { translations: translationsProp } : {}),
        ...(onActiveLocaleChange !== undefined ? { onActiveLocaleChange } : {}),
      }),
      [translator, resolvedLocale, localeFromProp, localeFromOwnProp, translationsProp, onActiveLocaleChange]
    );

    return (
      <LocaleRootContext.Provider value={addLocaleRoot}>
        <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
      </LocaleRootContext.Provider>
    );
  }

  function I18nProvider(props: I18nProviderProps): ReactNode {
    const parent = useContext(I18nContext);
    const parentAddLocaleRoot = useContext(LocaleRootContext);

    const rootProps = getProviderRootProps(props, parent, parentAddLocaleRoot);
    if (!rootProps) return props.children;

    return <I18nProviderRoot {...rootProps} />;
  }

  return { I18nContext, I18nProvider, useTranslator, useLocale };
}
