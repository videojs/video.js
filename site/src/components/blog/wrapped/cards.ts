import type { TextCueInit } from '@videojs/react';

/**
 * Every card in the Wrapped composition, in play order. Copy and numbers live here so a review pass only touches this
 * file; `chapter` doubles as the card's chapter title on the time slider.
 */
export const WRAPPED_CARDS = [
  {
    id: 'intro',
    chapter: 'Intro',
    duration: 6,
    eyebrow: '2026 Wrapped',
    title: 'Video.js',
    body: 'Press play. (Yes, this is the player.)',
  },
  {
    id: 'version',
    chapter: 'A new number',
    duration: 6,
    eyebrow: 'You got a new number',
    value: 10,
    steps: ['11 alphas', '32 betas', '5 release candidates', '10.0.0, on October 1'],
  },
  {
    id: 'commits',
    chapter: 'Commits',
    duration: 7,
    eyebrow: 'You shipped',
    value: 1701,
    unit: 'commits',
    body: 'and added over a million lines',
    note: 'Two peaks: the beta in March, the push to GA in August.',
    months: [
      { label: 'J', value: 75 },
      { label: 'F', value: 169 },
      { label: 'M', value: 282, peak: 'Beta' },
      { label: 'A', value: 142 },
      { label: 'M', value: 41 },
      { label: 'J', value: 73 },
      { label: 'J', value: 56 },
      { label: 'A', value: 317, peak: 'GA push' },
      { label: 'S', value: 254 },
      { label: 'O', value: 168 },
      { label: 'N', value: 104 },
      { label: 'D', value: 20 },
    ],
  },
  {
    id: 'busiest-day',
    chapter: 'Busiest day',
    duration: 6,
    eyebrow: 'Your busiest day',
    title: 'September 16',
    body: '66 commits. 50 of them retranslated the player, one language at a time.',
    note: 'You speak 54 languages now.',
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
    id: 'genre',
    chapter: 'Top genre',
    duration: 6,
    eyebrow: 'Your top genre',
    title: 'Docs',
    genres: [
      { label: 'Docs', value: 27.5 },
      { label: 'Core & UI', value: 22.9 },
      { label: 'Skins', value: 12.4 },
      { label: 'Tooling', value: 10.5 },
      { label: 'Adapters', value: 9.8 },
    ],
  },
  {
    id: 'adapters',
    chapter: 'New instruments',
    duration: 6,
    eyebrow: 'You learned',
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
    id: 'collaborator',
    chapter: 'Collaborator',
    duration: 6,
    eyebrow: 'Your most-played collaborator',
    title: 'Claude',
    body: 'About 1 in 4 commits had a Claude co-author.',
    share: 0.25,
  },
  {
    id: 'hacker-news',
    chapter: 'Hacker News',
    duration: 6,
    eyebrow: 'March 24',
    value: 648,
    unit: 'points on Hacker News',
    body: 'The next day was your biggest day for new stars all year.',
  },
  {
    id: 'stars',
    chapter: 'Stars',
    duration: 5,
    eyebrow: 'You crossed',
    value: 40000,
    from: 39070,
    unit: 'stars',
    body: 'in October.',
  },
  {
    id: 'downloads',
    chapter: 'Downloads',
    duration: 6,
    eyebrow: 'Video.js 10 was downloaded',
    value: 4.9,
    unit: 'million times on npm',
    body: 'and jsDelivr served it',
    secondary: '10.6 billion times',
  },
  {
    id: 'moving-day',
    chapter: 'Moving day',
    duration: 6,
    eyebrow: 'October 6',
    title: 'You moved home.',
    from: 'videojs/v10',
    to: 'videojs/video.js',
    body: 'One PR. 1,744 commits.',
  },
  {
    id: 'friends',
    chapter: 'Friends',
    duration: 6,
    eyebrow: 'Your friends sent people your way',
    friends: ['Plyr', 'Vidstack', 'Media Chrome', 'Mux'],
  },
  {
    id: 'documentary',
    chapter: 'Documentary',
    duration: 5,
    eyebrow: 'You got a movie',
    title: 'Video.js: The Documentary',
    body: 'Premiered November 5',
  },
  {
    id: 'ship-day',
    chapter: 'Ship day',
    duration: 6,
    eyebrow: 'Your favorite day to ship',
    title: 'Wednesday',
    days: [
      { label: 'Mon', value: 253 },
      { label: 'Tue', value: 334 },
      { label: 'Wed', value: 429 },
      { label: 'Thu', value: 364 },
      { label: 'Fri', value: 254 },
      { label: 'Sat', value: 42 },
      { label: 'Sun', value: 25 },
    ],
  },
  {
    id: 'outro',
    chapter: 'Outro',
    duration: 8,
    title: 'Thanks for listening.',
    summary: [
      { label: 'New number', value: '10.0.0' },
      { label: 'Commits', value: '1,701' },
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
