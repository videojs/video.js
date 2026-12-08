import { describe, expect, it, vi } from 'vite-plus/test';

import { ShowControlsButtonCore, type ShowControlsButtonMediaState } from '../core';

function createMedia(overrides: Partial<ShowControlsButtonMediaState> = {}): ShowControlsButtonMediaState {
  return {
    controls: undefined,
    controlsHiddenBeforeStart: false,
    started: true,
    setControls: vi.fn(),
    ...overrides,
  };
}

describe('ShowControlsButtonCore', () => {
  it('reports the controls on until the viewer turns them off', () => {
    const core = new ShowControlsButtonCore();

    core.setMedia(createMedia());
    expect(core.getState()).toMatchObject({ controls: true, label: 'Hide controls', hidden: false });

    core.setMedia(createMedia({ controls: false }));
    expect(core.getState()).toMatchObject({ controls: false, label: 'Show controls' });
  });

  it('reports mixed while the skin hides the controls until playback starts', () => {
    const core = new ShowControlsButtonCore();

    core.setMedia(createMedia({ controlsHiddenBeforeStart: true, started: false }));
    expect(core.getState()).toMatchObject({ controls: 'mixed', label: 'Show controls' });

    core.setMedia(createMedia({ controls: true, controlsHiddenBeforeStart: true, started: false }));
    expect(core.getState().controls).toBe(true);

    core.setMedia(createMedia({ controlsHiddenBeforeStart: true, started: true }));
    expect(core.getState().controls).toBe(true);
  });

  it('hides controls that are on and shows the rest', () => {
    const core = new ShowControlsButtonCore();
    const on = createMedia();
    const mixed = createMedia({ controlsHiddenBeforeStart: true, started: false });
    const off = createMedia({ controls: false });

    core.toggle(on);
    core.toggle(mixed);
    core.toggle(off);

    expect(on.setControls).toHaveBeenCalledWith(false);
    expect(mixed.setControls).toHaveBeenCalledWith(true);
    expect(off.setControls).toHaveBeenCalledWith(true);
  });

  it('is hidden where the player cannot turn its controls on and off', () => {
    const core = new ShowControlsButtonCore();

    const { setControls: _, ...media } = createMedia();

    core.setMedia(media);

    expect(core.getState()).toMatchObject({ hidden: true, disabled: true });
  });
});
