import { describe, expect, it } from 'vite-plus/test';

import { hasCaptionTracks } from '../text-track';

describe('hasCaptionTracks', () => {
  it('reports whether a captions or subtitles track exists', () => {
    expect(hasCaptionTracks({ textTrackList: [{ kind: 'chapters' }, { kind: 'subtitles' }] })).toBe(true);
    expect(hasCaptionTracks({ textTrackList: [{ kind: 'chapters' }, { kind: 'metadata' }] })).toBe(false);
    expect(hasCaptionTracks({})).toBe(false);
  });
});
