import type { TextCueInit } from '@videojs/react';

/**
 * Every card in the Wrapped composition, in play order. Copy and numbers live here so a review pass only touches this
 * file; `chapter` doubles as the card's chapter title on the time slider.
 */
export const WRAPPED_CARDS = [
  {
    id: 'intro',
    chapter: 'Intro',
    duration: 5,
    eyebrow: '2026 Wrapped',
    title: 'Video.js',
    body: 'Press play. (Yes, this is the player.)',
  },

  // Part 1: who showed up. The public response leads, because it is the hook.
  {
    id: 'act-1',
    chapter: 'Part 1',
    duration: 2.5,
    eyebrow: 'Part 1',
    title: 'Who showed up',
  },
  {
    id: 'downloads',
    chapter: 'Downloads',
    duration: 5,
    eyebrow: 'jsDelivr served Video.js 10',
    value: 10.6,
    unit: 'billion times',
    body: 'Plus npm downloads:',
    secondary: '4.9 million',
  },
  {
    id: 'stars',
    chapter: 'Stars',
    duration: 4.5,
    eyebrow: 'We crossed',
    value: 40000,
    from: 39070,
    unit: 'stars',
    body: 'in October.',
  },
  {
    id: 'hacker-news',
    chapter: 'Hacker News',
    duration: 5,
    eyebrow: 'March 24',
    value: 648,
    unit: 'points on Hacker News',
    body: 'Our best day for new stars came next.',
  },
  {
    id: 'documentary',
    chapter: 'Documentary',
    duration: 4,
    eyebrow: 'We got a movie',
    title: 'Video.js: The Documentary',
    body: 'Premiered November 5',
  },

  // Part 2: what we built.
  {
    id: 'act-2',
    chapter: 'Part 2',
    duration: 2.5,
    eyebrow: 'Part 2',
    title: 'What we built',
  },
  {
    id: 'version',
    chapter: 'A new number',
    duration: 5,
    eyebrow: 'We got a new number',
    value: 10,
    steps: ['10 previews', '11 alphas', '32 betas', '5 release candidates', '10.0.0, on October 1'],
  },
  {
    id: 'five-players',
    chapter: 'Five players',
    duration: 5.5,
    eyebrow: 'One rebuild, five players',
    players: ['Video.js', 'Plyr', 'Vidstack', 'Media Chrome', 'Mux Player'],
    note: 'Their engineers built it together.',
  },
  {
    id: 'adapters',
    chapter: 'New instruments',
    duration: 5.5,
    eyebrow: 'We learned',
    value: 18,
    unit: 'new ways to play',
    adapters: [
      'YouTube',
      'Vimeo',
      'Twitch',
      'TikTok',
      'Spotify',
      'SoundCloud',
      'Mixcloud',
      'Wistia',
      'Dailymotion',
      'Cloudflare Stream',
      'Shaka',
      'DASH',
      'hls.js',
      'Native HLS',
      'Mux Video',
      'Mux Audio',
      'Player.js',
    ],
    highlight: 'HyperFrames',
    highlightNote: '(that’s how you’re watching this)',
  },
  {
    id: 'languages',
    chapter: 'Languages',
    duration: 5.5,
    eyebrow: 'The player speaks',
    title: '54 languages',
    body: 'On September 16, 48 commits retranslated it.',
    note: 'That was our busiest day of the year.',
    greetings: [
      'Labas',
      'Hola',
      'Bonjour',
      'Hallo',
      'Merhaba',
      'Hej',
      'Ahoj',
      'Cześć',
      'こんにちは',
      'Привіт',
      'Xin chào',
      'Shwmae',
    ],
  },
  {
    id: 'tests',
    chapter: 'Tests',
    duration: 5.5,
    eyebrow: 'We wrote',
    value: 9230,
    unit: 'tests',
    body: 'In the streaming engine, there’s more test code than code.',
    bars: [
      { label: 'Code', value: 24.3 },
      { label: 'Tests', value: 32.7 },
    ],
    barUnit: 'k lines',
    note: 'And enough docs to print a 900-page book.',
  },
  {
    id: 'commits',
    chapter: 'Commits',
    duration: 5.5,
    eyebrow: 'We shipped',
    value: 1675,
    unit: 'commits',
    body: 'A million lines in. Twice what v1–v8 added in 16 years.',
    months: [
      { label: 'J', value: 68 },
      { label: 'F', value: 165 },
      { label: 'M', value: 280, peak: 'Beta' },
      { label: 'A', value: 142 },
      { label: 'M', value: 41 },
      { label: 'J', value: 68 },
      { label: 'J', value: 56 },
      { label: 'A', value: 311, peak: 'RC push' },
      { label: 'S', value: 250 },
      { label: 'O', value: 168 },
      { label: 'N', value: 104 },
      { label: 'D', value: 22 },
    ],
  },

  // Part 3: behind the scenes. Team-level totals only; no per-person numbers.
  {
    id: 'act-3',
    chapter: 'Part 3',
    duration: 2.5,
    eyebrow: 'Part 3',
    title: 'Behind the scenes',
  },
  {
    id: 'pace',
    chapter: 'Pull requests',
    duration: 5,
    eyebrow: '36 people merged',
    value: 1603,
    unit: 'pull requests',
    body: 'About one every five hours.',
    note: 'Since October, most merged within a day.',
  },
  {
    id: 'collaborator',
    chapter: 'Collaborator',
    duration: 6,
    eyebrow: 'Our most-played collaborator',
    title: 'Claude',
    body: 'About 1 in 4 commits had a Claude co-author. 1 in 3 since October.',
    note: '38 agent skills. 7 agent workflows.',
    share: 0.25,
  },
  {
    id: 'channel',
    chapter: 'The channel',
    duration: 5,
    eyebrow: '#project-vjs10',
    value: 17337,
    unit: 'messages',
    body: 'Our loudest day: March 9, the eve of beta.',
  },
  {
    id: 'meetings',
    chapter: 'Meetings',
    duration: 5,
    eyebrow: 'We met for about',
    value: 8000,
    unit: 'minutes',
    body: '129 meetings. The 55-minute ones averaged 76.',
  },

  {
    id: 'outro',
    chapter: 'Outro',
    duration: 7,
    title: 'Thanks for listening.',
    summary: [
      { label: 'New number', value: '10.0.0' },
      { label: 'Pull requests', value: '1,603' },
      { label: 'Messages', value: '17,337' },
      { label: 'Tests', value: '9,230' },
      { label: 'Languages', value: '54' },
      { label: 'Stars', value: '40,000+' },
    ],
    credit: 'Made with HTML. Played by Video.js.',
    signoff: 'See you in 2027.',
  },
] as const;

export type WrappedCard = (typeof WRAPPED_CARDS)[number];

export type WrappedCardId = WrappedCard['id'];

export type TimedCard<Card extends { duration: number } = WrappedCard> = Card & { start: number };

/** Lay cards end to end, so each starts where the one before it ends. */
export function getCardTimings<Card extends { duration: number }>(cards: readonly Card[]): TimedCard<Card>[] {
  let start = 0;

  return cards.map((card) => {
    const timed = { ...card, start };

    start += card.duration;
    return timed;
  });
}

/** One chapter cue per card, so the time slider names each card. */
export function getChapterCues(cards: readonly { chapter: string; duration: number }[]): TextCueInit[] {
  return getCardTimings(cards).map(({ chapter, start, duration }) => ({
    startTime: start,
    endTime: start + duration,
    text: chapter,
  }));
}

/** Where a card starts, in seconds. */
export function getCardStart(id: WrappedCardId): number {
  return getCardTimings(WRAPPED_CARDS).find((card) => card.id === id)!.start;
}

export const WRAPPED_DURATION = WRAPPED_CARDS.reduce((total, card) => total + card.duration, 0);
