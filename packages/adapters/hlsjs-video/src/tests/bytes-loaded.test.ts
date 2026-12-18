import Hls from 'hls.js';
import { describe, expect, it } from 'vite-plus/test';

import { countBytesLoaded } from '../bytes-loaded';

describe('countBytesLoaded', () => {
  it('adds up loaded fragments and parts, and starts over with a new manifest', () => {
    const hls = new Hls();
    const counter = countBytesLoaded(hls);
    const loaded = (bytes: number) => ({ stats: { loaded: bytes } });

    hls.trigger(Hls.Events.FRAG_LOADED, { frag: loaded(100), part: null } as never);
    hls.trigger(Hls.Events.FRAG_LOADED, { frag: loaded(999), part: loaded(50) } as never);

    expect(counter.bytes).toBe(150);

    hls.trigger(Hls.Events.MANIFEST_LOADING, { url: 'b.m3u8' } as never);

    expect(counter.bytes).toBe(0);

    hls.destroy();
  });
});
