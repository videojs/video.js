import { act, cleanup, render } from '@testing-library/react';
import { registerI18n, resetI18nRegistry } from '@videojs/core/i18n';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { useTranslator } from '../context';

describe('useTranslator', () => {
  afterEach(() => {
    cleanup();
    resetI18nRegistry();
  });

  it('keeps the fallback translator when an unrelated locale registers', () => {
    const translators: unknown[] = [];

    function Capture(): null {
      translators.push(useTranslator());
      return null;
    }

    render(<Capture />);
    act(() => registerI18n('fr', { 'buttons.play': 'Lire' }));

    expect(new Set(translators).size).toBe(1);
  });
});
