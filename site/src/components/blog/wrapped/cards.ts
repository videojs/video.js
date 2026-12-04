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

  // Part 1: who showed up. The public response leads, because it is the hook.
  {
    id: 'act-1',
    chapter: 'Part 1',
    duration: 3.5,
    eyebrow: 'Part 1',
    title: 'Who showed up',
  },
  {
    id: 'downloads',
    chapter: 'Downloads',
    duration: 6,
    eyebrow: 'jsDelivr served Video.js 10',
    value: 10.6,
    unit: 'billion times',
    body: 'Plus npm downloads:',
    secondary: '4.9 million',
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

  // Part 2: what we built.
  {
    id: 'act-2',
    chapter: 'Part 2',
    duration: 3.5,
    eyebrow: 'Part 2',
    title: 'What we built',
  },
  {
    id: 'version',
    chapter: 'A new number',
    duration: 6,
    eyebrow: 'You got a new number',
    value: 10,
    steps: ['10 previews', '11 alphas', '32 betas', '5 release candidates', '10.0.0, on October 1'],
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
    id: 'busiest-day',
    chapter: 'Busiest day',
    duration: 6,
    eyebrow: 'Your busiest day',
    title: 'September 16',
    body: '65 commits. 48 of them retranslated the player, one language at a time.',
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
    id: 'tests',
    chapter: 'Tests',
    duration: 6,
    eyebrow: 'You wrote',
    value: 9230,
    unit: 'tests',
    body: 'In the streaming engine, there’s more test code than code.',
    bars: [
      { label: 'Code', value: 24.3 },
      { label: 'Tests', value: 32.7 },
    ],
    barUnit: 'k lines',
  },
  {
    id: 'docs',
    chapter: 'Docs',
    duration: 6,
    eyebrow: 'Print what you wrote and you get',
    value: 900,
    unit: 'pages',
    body: 'Docs, changelogs, design notes, and agent skills.',
    note: 'The website alone is about as long as Moby-Dick.',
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

  // Part 3: behind the scenes. Team numbers come last, building to the GA button.
  {
    id: 'act-3',
    chapter: 'Part 3',
    duration: 3.5,
    eyebrow: 'Part 3',
    title: 'Behind the scenes',
  },
  {
    id: 'day-zero',
    chapter: 'Day zero',
    duration: 7,
    eyebrow: 'It started with one commit',
    commit: 'initialize Video.js 10 monorepo',
    body: 'July 29, 2025',
    milestones: [
      { day: 0, label: 'Start' },
      { day: 224, label: 'Beta' },
      { day: 406, label: 'RC' },
      { day: 429, label: 'GA' },
    ],
  },
  {
    id: 'pace',
    chapter: 'Pull requests',
    duration: 6,
    eyebrow: '36 people merged',
    value: 1603,
    unit: 'pull requests',
    body: 'About one every five hours.',
  },
  {
    id: 'commits',
    chapter: 'Commits',
    duration: 7,
    eyebrow: 'You shipped',
    value: 1675,
    unit: 'commits',
    body: 'A million lines in. Half a million back out.',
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
  {
    id: 'collaborator',
    chapter: 'Collaborator',
    duration: 7,
    eyebrow: 'Your most-played collaborator',
    title: 'Claude',
    body: 'About 1 in 4 commits had a Claude co-author. 1 in 3 since October.',
    note: '38 agent skills. 7 agent workflows.',
    share: 0.25,
  },
  {
    id: 'ship-day',
    chapter: 'Ship day',
    duration: 6,
    eyebrow: 'Your favorite day to ship',
    title: 'Wednesday',
    note: 'Favorite day to talk about it: Tuesday.',
    days: [
      { label: 'Mon', value: 241 },
      { label: 'Tue', value: 332 },
      { label: 'Wed', value: 424 },
      { label: 'Thu', value: 359 },
      { label: 'Fri', value: 252 },
      { label: 'Sat', value: 42 },
      { label: 'Sun', value: 25 },
    ],
  },
  {
    id: 'channel',
    chapter: 'The channel',
    duration: 6,
    eyebrow: '#project-vjs10',
    value: 17337,
    unit: 'messages',
    body: '5.9× all of 2025.',
  },
  {
    id: 'beta-eve',
    chapter: 'Loudest day',
    duration: 6,
    eyebrow: 'Your loudest day',
    title: 'March 9',
    body: '562 messages. The next morning:',
    stamp: 'Beta is live',
    note: 'GA day got 91.',
  },
  {
    id: 'meetings',
    chapter: 'Meetings',
    duration: 6,
    eyebrow: 'You met',
    value: 129,
    unit: 'times',
    rituals: ['37 Monday kickoffs', '73 Topics', '13 standups', '6 design reviews'],
  },
  {
    id: 'overtime',
    chapter: 'Overtime',
    duration: 7,
    eyebrow: 'Your 55-minute meetings',
    title: 'averaged 76',
    bars: [
      { label: 'Booked', value: 55 },
      { label: 'Actual', value: 76 },
    ],
    note: 'In September, a new block showed up on the calendar:',
    event: '[Hold for overflow]',
  },
  {
    id: 'ga-button',
    chapter: 'The GA button',
    duration: 6,
    eyebrow: 'October 1',
    body: 'You shipped 10.0.0 on a call titled',
    event: '(Optional) Maybe push the GA button together',
    button: 'GA',
  },

  {
    id: 'outro',
    chapter: 'Outro',
    duration: 9,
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
