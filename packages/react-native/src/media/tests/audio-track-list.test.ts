import { describe, expect, it, vi } from 'vite-plus/test';

import { NativeAudioTrackList } from '../audio-track-list';
import type { PlayerAudioTrack } from '../NativeEngineStore';

function track(language: string, enabled = false): PlayerAudioTrack {
  return { id: language, kind: 'main', label: language.toUpperCase(), language, enabled };
}

/** A list over a fake native snapshot whose selection command writes the snapshot, as native does. */
function createList(initial: PlayerAudioTrack[]) {
  let snapshot = initial;
  const select = vi.fn((index: number) => {
    snapshot = snapshot.map((item, i) => ({ ...item, enabled: i === index }));
  });

  return { list: new NativeAudioTrackList(() => snapshot, select), select };
}

describe('NativeAudioTrackList', () => {
  it('reads the tracks from the snapshot on refresh', () => {
    const { list } = createList([track('en', true), track('de')]);

    list.refresh();

    expect(list.length).toBe(2);
    expect(list[1]?.language).toBe('de');
    expect(list.getTrackById('en')?.enabled).toBe(true);
  });

  it('switches tracks through native when one is enabled, and announces the change', () => {
    const { list, select } = createList([track('en', true), track('de')]);
    const onChange = vi.fn();

    list.refresh();
    list.addEventListener('change', onChange);
    list[1]!.enabled = true;

    expect(select).toHaveBeenCalledWith(1);
    expect([...list].map((item) => item.enabled)).toEqual([false, true]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('ignores enabling the track already playing and disabling any track', () => {
    const { list, select } = createList([track('en', true), track('de')]);

    list.refresh();
    list[0]!.enabled = true;
    list[0]!.enabled = false;

    expect(select).not.toHaveBeenCalled();
  });
});
