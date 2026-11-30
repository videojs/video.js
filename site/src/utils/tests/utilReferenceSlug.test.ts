import { describe, expect, it } from 'vite-plus/test';

import {
  frameworkUtilReferenceSlug,
  utilReferenceApplies,
  utilReferenceSlug,
  utilReferenceSlugCandidates,
} from '../utilReferenceSlug';

describe('utilReferenceSlug', () => {
  it('uses normal kebab slugs by default', () => {
    expect(utilReferenceSlug('usePlayerContext')).toBe('use-player-context');
  });

  it('keeps i18n abbreviations together', () => {
    expect(utilReferenceSlug('registerI18n')).toBe('register-i18n');
    expect(utilReferenceSlug('I18nProvider')).toBe('i18n-provider');
    expect(utilReferenceSlug('I18nController')).toBe('i18n-controller');
  });
});

describe('frameworkUtilReferenceSlug', () => {
  it('prefixes the slug with the framework', () => {
    expect(frameworkUtilReferenceSlug('create-player', 'react-native')).toBe('react-native-create-player');
  });
});

describe('utilReferenceSlugCandidates', () => {
  it("tries the framework's own variant before the bare slug", () => {
    expect(utilReferenceSlugCandidates('createPlayer', 'react-native')).toEqual([
      'react-native-create-player',
      'create-player',
    ]);
  });

  it('tries only the bare slug without a framework', () => {
    expect(utilReferenceSlugCandidates('createPlayer', null)).toEqual(['create-player']);
  });
});

describe('utilReferenceApplies', () => {
  it('applies an untagged reference to every framework', () => {
    expect(utilReferenceApplies({}, 'react-native')).toBe(true);
  });

  it('applies a tagged reference only to its frameworks', () => {
    expect(utilReferenceApplies({ frameworks: ['react'] }, 'react')).toBe(true);
    expect(utilReferenceApplies({ frameworks: ['react'] }, 'react-native')).toBe(false);
  });
});
