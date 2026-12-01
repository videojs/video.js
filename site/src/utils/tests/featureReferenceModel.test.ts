import { describe, expect, it } from 'vite-plus/test';

import type { FeatureReference } from '@/types/feature-reference';

import { applyFeatureDescriptionOverrides } from '../featureReferenceModel';

describe('applyFeatureDescriptionOverrides', () => {
  const ref: FeatureReference = {
    name: 'playback',
    slug: 'playback',
    docsSlug: 'reference/api/feature-playback',
    config: { title: { type: 'string', description: 'Config title.' } },
    state: {
      paused: { type: 'boolean', description: 'Whether playback is paused.' },
      autoplaying: { type: 'boolean', detailedType: 'true | false', description: 'Web wording.' },
    },
    actions: { pause: { type: 'function', description: 'Pauses, and cancels autoplay.' } },
  };

  it('returns the reference itself without overrides, so the default rendering is untouched', () => {
    expect(applyFeatureDescriptionOverrides(ref, undefined)).toBe(ref);
  });

  it('replaces a description and keeps the rest of the row and the row order', () => {
    const result = applyFeatureDescriptionOverrides(ref, { state: { autoplaying: 'Always `false`.' } });

    expect(result.state).toEqual({
      paused: { type: 'boolean', description: 'Whether playback is paused.' },
      autoplaying: { type: 'boolean', detailedType: 'true | false', description: 'Always `false`.' },
    });
    expect(Object.keys(result.state)).toEqual(['paused', 'autoplaying']);
    expect(result.actions).toEqual(ref.actions);
    // The source reference is shared by every framework's page.
    expect(ref.state.autoplaying!.description).toBe('Web wording.');
  });

  it('drops a description with null and leaves the row', () => {
    const result = applyFeatureDescriptionOverrides(ref, { actions: { pause: null }, config: { title: null } });

    expect(result.actions).toEqual({ pause: { type: 'function' } });
    expect(result.config).toEqual({ title: { type: 'string' } });
  });

  it('throws for a row the section does not have', () => {
    expect(() => applyFeatureDescriptionOverrides(ref, { state: { pause: 'Wrong section.' } })).toThrow(
      'The "playback" feature has no state row named "pause".'
    );
  });
});
