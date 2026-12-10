import { describe, expect, it } from 'vite-plus/test';

import { getChapterCues, WRAPPED_CARDS, WRAPPED_DURATION } from '../cards';

describe('getChapterCues', () => {
  it('gives each card a chapter that starts where the previous one ends', () => {
    const cues = getChapterCues([
      { chapter: 'Intro', duration: 6 },
      { chapter: 'Commits', duration: 7 },
      { chapter: 'Outro', duration: 8 },
    ]);

    expect(cues).toEqual([
      { startTime: 0, endTime: 6, text: 'Intro' },
      { startTime: 6, endTime: 13, text: 'Commits' },
      { startTime: 13, endTime: 21, text: 'Outro' },
    ]);
  });

  it('covers the whole composition, so the time slider has no gap after the last card', () => {
    const cues = getChapterCues(WRAPPED_CARDS);

    expect(cues).toHaveLength(WRAPPED_CARDS.length);
    expect(cues.at(-1)?.endTime).toBe(WRAPPED_DURATION);
  });
});
