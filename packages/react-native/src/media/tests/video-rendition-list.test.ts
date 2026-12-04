import { describe, expect, it, vi } from 'vite-plus/test';

import type { PlayerVideoRendition } from '../NativeEngineStore';
import { NativeVideoRenditionList } from '../video-rendition-list';

function rendition(id: string, overrides: Partial<PlayerVideoRendition> = {}): PlayerVideoRendition {
  return { id, height: Number(id), selected: false, active: false, ...overrides };
}

/** A list over a fake native snapshot whose selection command writes the snapshot, as native does. */
function createList(initial: PlayerVideoRendition[]) {
  let snapshot = initial;
  const select = vi.fn((index: number) => {
    snapshot = snapshot.map((item, i) => ({ ...item, selected: i === index }));
  });
  const list = new NativeVideoRenditionList(() => snapshot, select);

  return {
    list,
    select,
    setSnapshot(next: PlayerVideoRendition[]) {
      snapshot = next;
    },
  };
}

describe('NativeVideoRenditionList', () => {
  it('is empty until refreshed from the snapshot', () => {
    const { list } = createList([rendition('720'), rendition('1080')]);

    expect(list.length).toBe(0);

    list.refresh();

    expect(list.length).toBe(2);
    expect(list[1]?.height).toBe(1080);
    expect([...list].map((item) => item.id)).toEqual(['720', '1080']);
  });

  it('drops indices past the new length on refresh', () => {
    const { list, setSnapshot } = createList([rendition('720'), rendition('1080')]);

    list.refresh();
    setSnapshot([rendition('480')]);
    list.refresh();

    expect(list.length).toBe(1);
    expect(list[1]).toBeUndefined();
  });

  it('selects through native, reads the selection back, and announces the change', () => {
    const { list, select } = createList([rendition('720'), rendition('1080')]);
    const onChange = vi.fn();

    list.refresh();
    list.addEventListener('change', onChange);
    list.selectedIndex = 1;

    expect(select).toHaveBeenCalledWith(1);
    expect(list.selectedIndex).toBe(1);
    expect(list[1]?.selected).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('returns to automatic selection when the selected rendition is deselected', () => {
    const { list, select } = createList([rendition('720', { selected: true }), rendition('1080')]);

    list.refresh();
    list[0]!.selected = false;

    expect(select).toHaveBeenCalledWith(-1);
    expect(list.selectedIndex).toBe(-1);
  });

  it('reports the active rendition native last reported on sync', () => {
    const { list, setSnapshot } = createList([rendition('720'), rendition('1080')]);
    const onActiveChange = vi.fn();

    list.refresh();
    list.addEventListener('activechange', onActiveChange);
    setSnapshot([rendition('720'), rendition('1080', { active: true })]);
    list.sync('activechange');

    expect([...list].find((item) => item.active)?.id).toBe('1080');
    expect(onActiveChange).toHaveBeenCalledTimes(1);
  });

  it('stops notifying a listener once its signal aborts', () => {
    const { list } = createList([rendition('720')]);
    const controller = new AbortController();
    const onChange = vi.fn();

    list.addEventListener('change', onChange, { signal: controller.signal });
    controller.abort();
    list.sync('change');

    expect(onChange).not.toHaveBeenCalled();
  });
});
