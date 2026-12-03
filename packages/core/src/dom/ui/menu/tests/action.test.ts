import { describe, expect, it, vi } from 'vite-plus/test';

import type { AnyPlayerStore } from '../../../player';
import { getMenuActionItemState, runMenuAction } from '../action';

function createState(overrides: Record<string, unknown> = {}) {
  return {
    paused: true,
    autoplaying: false,
    loop: false,
    setLoop: vi.fn(),
    play: vi.fn(async () => {}),
    pause: vi.fn(),
    muted: false,
    volume: 1,
    mutedAvailability: 'available',
    setMuted: vi.fn(),
    textTrackList: [],
    subtitlesShowing: false,
    toggleSubtitles: vi.fn(),
    ...overrides,
  };
}

function createStore(state: object): AnyPlayerStore {
  return { state } as unknown as AnyPlayerStore;
}

describe('getMenuActionItemState', () => {
  it('reports play/pause active while playing or autoplaying', () => {
    expect(getMenuActionItemState('togglePaused', createState({ paused: false })).active).toBe(true);
    expect(getMenuActionItemState('togglePaused', createState({ autoplaying: true })).active).toBe(true);
    expect(getMenuActionItemState('togglePaused', createState()).active).toBe(false);
  });

  it('reports mute active at volume zero', () => {
    expect(getMenuActionItemState('toggleMuted', createState({ volume: 0 })).active).toBe(true);
  });

  it('reports captions unavailable without a caption or subtitle track', () => {
    expect(getMenuActionItemState('toggleSubtitles', createState()).availability).toBe('unavailable');
  });

  it('reports an action unsupported when the player lacks its feature', () => {
    expect(getMenuActionItemState('togglePictureInPicture', createState())).toEqual({
      action: 'togglePictureInPicture',
      active: false,
      availability: 'unsupported',
      disabled: false,
    });
  });
});

describe('runMenuAction', () => {
  it('toggles loop', () => {
    const state = createState({ loop: true });

    runMenuAction('toggleLoop', createStore(state));

    expect(state.setLoop).toHaveBeenCalledWith(false);
  });

  it('toggles captions', () => {
    const state = createState();

    runMenuAction('toggleSubtitles', createStore(state));

    expect(state.toggleSubtitles).toHaveBeenCalled();
  });

  it('runs the shared media actions', () => {
    const state = createState();

    runMenuAction('togglePaused', createStore(state));
    runMenuAction('toggleMuted', createStore(state));

    expect(state.play).toHaveBeenCalled();
    expect(state.setMuted).toHaveBeenCalledWith(true);
  });
});
