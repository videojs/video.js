'use client';

import { loadLocale } from '@videojs/core/i18n';

import { createI18n } from './create-i18n';

/**
 * Resolves locale and supplies a typed translator to descendants, lazy-loading the built-in locale pack for the active
 * locale. Mount this explicitly for translated controls, forced locales, SSR copy, or locale-aware player roots.
 *
 * @public
 */
export const I18nProvider = /* @__PURE__ */ createI18n({ loader: loadLocale }).I18nProvider;
