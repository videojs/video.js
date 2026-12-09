import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import en from '../locales/en';
import { registerI18n, resetI18nRegistry } from '../registry';
import { warnUnloadedLocalePack } from '../warn-unloaded-locale-pack';

// Warnings are deduplicated per locale for the module's lifetime, so each test uses its own locale.
describe('warnUnloadedLocalePack', () => {
  afterEach(() => {
    resetI18nRegistry();
    vi.restoreAllMocks();
  });

  it('warns once for a locale only a built-in pack covers', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    warnUnloadedLocalePack('fr-CA');
    warnUnloadedLocalePack('fr');

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('"fr"');
  });

  it('warns when translations leave labels missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    warnUnloadedLocalePack('it', { buttons: { play: 'Riproduci' } });

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('stays silent when translations cover every label, and still warns later without them', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    warnUnloadedLocalePack('es', en);
    warnUnloadedLocalePack('es');

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('stays silent when the locale is registered', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    registerI18n('de', { 'buttons.play': 'Abspielen' });
    warnUnloadedLocalePack('de-AT');

    expect(warn).not.toHaveBeenCalled();
  });

  it('stays silent for English and locales without a built-in pack', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    warnUnloadedLocalePack('en-GB');
    warnUnloadedLocalePack('xx');

    expect(warn).not.toHaveBeenCalled();
  });
});
