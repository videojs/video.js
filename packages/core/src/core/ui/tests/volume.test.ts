import { describe, expect, it } from 'vite-plus/test';

import { isEffectivelyMuted } from '../volume';

describe('isEffectivelyMuted', () => {
  it('counts muted audio and volume 0 as muted', () => {
    expect(isEffectivelyMuted({ muted: true, volume: 0.5 })).toBe(true);
    expect(isEffectivelyMuted({ muted: false, volume: 0 })).toBe(true);
    expect(isEffectivelyMuted({ muted: false, volume: 0.5 })).toBe(false);
  });
});
