import { describe, expect, it, vi } from 'vite-plus/test';

import { StatsButtonCore, type StatsButtonMediaState } from '../core';

function createMedia(statsOpen = false): StatsButtonMediaState {
  return { statsOpen, setStatsOpen: vi.fn() };
}

describe('StatsButtonCore', () => {
  it.each([
    { statsOpen: false, label: 'Show stats for nerds', next: true },
    { statsOpen: true, label: 'Hide stats for nerds', next: false },
  ])('labels and toggles the panel when statsOpen is $statsOpen', ({ statsOpen, label, next }) => {
    const core = new StatsButtonCore();
    const media = createMedia(statsOpen);

    core.setMedia(media);
    core.toggle(media);

    expect(core.getState()).toMatchObject({ open: statsOpen, label });
    expect(media.setStatsOpen).toHaveBeenCalledWith(next);
  });

  it('only opens or only closes when given that action', () => {
    const open = new StatsButtonCore({ action: 'open' });
    const close = new StatsButtonCore({ action: 'close' });
    const openMedia = createMedia(true);
    const closedMedia = createMedia(false);

    open.toggle(openMedia);
    close.toggle(closedMedia);

    // Labeled for what they do, whatever the panel's state.
    expect(open.getState().label).toBe('Show stats for nerds');
    expect(close.getState().label).toBe('Hide stats for nerds');

    expect(openMedia.setStatsOpen).toHaveBeenCalledWith(true);
    expect(closedMedia.setStatsOpen).toHaveBeenCalledWith(false);
  });

  it('does nothing while disabled', () => {
    const core = new StatsButtonCore({ disabled: true });
    const media = createMedia();

    core.toggle(media);

    expect(media.setStatsOpen).not.toHaveBeenCalled();
  });
});
