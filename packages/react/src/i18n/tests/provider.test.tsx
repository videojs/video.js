import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { loadLocale, resetI18nRegistry } from '@videojs/core/i18n';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { useTranslator } from '../context';
import { I18nProvider } from '../provider';

describe('I18nProvider', () => {
  afterEach(() => {
    cleanup();
    resetI18nRegistry();
  });

  it('loads built-in locale packs', async () => {
    const expected = (await loadLocale('fr'))?.['buttons.play'];

    expect(expected).toBeDefined();

    function Probe(): ReactElement {
      const t = useTranslator();

      return <span data-testid="label">{t('buttons.play')}</span>;
    }

    render(
      <I18nProvider locale="fr">
        <Probe />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('label').textContent).toBe(expected);
    });
  });
});
