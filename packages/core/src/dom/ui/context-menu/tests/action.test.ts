import { describe, expect, it, vi } from 'vite-plus/test';

import type { AnyPlayerStore } from '../../../player';
import { getContextMenuActionItemState, runContextMenuAction } from '../action';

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

describe('getContextMenuActionItemState', () => {
  it('reports play/pause active while playing or autoplaying', () => {
    expect(getContextMenuActionItemState('togglePaused', createState({ paused: false })).active).toBe(true);
    expect(getContextMenuActionItemState('togglePaused', createState({ autoplaying: true })).active).toBe(true);
    expect(getContextMenuActionItemState('togglePaused', createState()).active).toBe(false);
  });

  it('reports mute active at volume zero', () => {
    expect(getContextMenuActionItemState('toggleMuted', createState({ volume: 0 })).active).toBe(true);
  });

  it('reports captions unavailable without a caption or subtitle track', () => {
    expect(getContextMenuActionItemState('toggleSubtitles', createState()).availability).toBe('unavailable');
  });

  it('reports an action unsupported when the player lacks its feature', () => {
    expect(getContextMenuActionItemState('togglePictureInPicture', createState())).toEqual({
      action: 'togglePictureInPicture',
      active: false,
      availability: 'unsupported',
      disabled: false,
    });
  });
});

describe('runContextMenuAction', () => {
  it('toggles loop', () => {
    const state = createState({ loop: true });

    runContextMenuAction('toggleLoop', createStore(state));

    expect(state.setLoop).toHaveBeenCalledWith(false);
  });

  it('toggles captions', () => {
    const state = createState();

    runContextMenuAction('toggleSubtitles', createStore(state));

    expect(state.toggleSubtitles).toHaveBeenCalled();
  });

  it('runs the shared media actions', () => {
    const state = createState();

    runContextMenuAction('togglePaused', createStore(state));
    runContextMenuAction('toggleMuted', createStore(state));

    expect(state.play).toHaveBeenCalled();
    expect(state.setMuted).toHaveBeenCalledWith(true);
  });
});
