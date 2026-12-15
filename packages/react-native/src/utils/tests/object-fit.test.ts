import { describe, expect, it } from 'vite-plus/test';

import { resolveObjectFit } from '../object-fit';

describe('resolveObjectFit', () => {
  it.each([
    ['contain', 'contain'],
    ['cover', 'cover'],
    ['stretch', 'fill'],
    ['center', 'scale-down'],
    ['none', 'none'],
  ] as const)('maps resizeMode %s to objectFit %s', (resizeMode, objectFit) => {
    expect(resolveObjectFit(undefined, resizeMode)).toBe(objectFit);
  });

  it('prefers objectFit over resizeMode', () => {
    expect(resolveObjectFit('cover', 'stretch')).toBe('cover');
  });

  it('returns undefined when neither is set', () => {
    expect(resolveObjectFit()).toBeUndefined();
  });
});
