/** Stable demo sources used by generated installation examples. */
export const INSTALLATION_DEMO_SOURCES = {
  audio: 'https://stream.mux.com/BV3YZtogl89mg9VcNBhhnHm02Y34zI1nlMuMQfAbl3dM/audio.m4a',
  cloudflare: 'https://watch.videodelivery.net/bfbd585059e33391d67b0f1d15fe6ea4',
  // A player embed URL rather than a video page: it names the player configuration Dailymotion refuses to embed without.
  dailymotion: 'https://geo.dailymotion.com/player/x8lr5.html?video=x84sh87',
  dash: 'https://dash.akamaized.net/akamai/streamroot/050714/Spring_4Ktest.mpd',
  // A composition document videojs.org serves with CORS, since `<hyperframes-video src>` fetches it.
  hyperframes: 'https://videojs.org/docs/demos/hyperframes-video/intro.html',
  live: 'https://stream.mux.com/v69RSHhFelSm4701snP22dYz2jICy4E4FUyk02rW4gxRM.m3u8',
  // Mixcloud's own Widget docs use this show as their example key.
  mixcloud: 'https://www.mixcloud.com/spartacus/lambiance/',
  // SoundCloud's own docs embed from this account, so its tracks stay public.
  soundcloud: 'https://soundcloud.com/forss/flickermood',
  spotify: 'https://open.spotify.com/episode/6I3ZzCxRhRkNqnQNo8AZPV',
  tiktok: 'https://www.tiktok.com/@_luwes/video/7527476667770522893',
  twitch: 'https://www.twitch.tv/videos/106400740',
  videoHls: 'https://stream.mux.com/BV3YZtogl89mg9VcNBhhnHm02Y34zI1nlMuMQfAbl3dM.m3u8',
  videoMp4: 'https://stream.mux.com/BV3YZtogl89mg9VcNBhhnHm02Y34zI1nlMuMQfAbl3dM/highest.mp4',
  vimeo: 'https://vimeo.com/76979871',
  wistia: 'https://wesleyluyten.wistia.com/medias/oifkgmxnkb',
  youtube: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
} as const;

/** The `--source-url` value that explicitly selects the demo source for the selected media. */
export const INSTALLATION_DEMO_SOURCE_URL = 'demo';

/** The hand-written React Native installation guide. Its Markdown twin for coding agents is the same URL plus `.md`. */
export const REACT_NATIVE_INSTALLATION_GUIDE_URL = 'https://videojs.org/docs/guides/installation/react-native';

/**
 * Why React Native has no generated instructions, and where to go instead. React Native is not an installation
 * framework yet, so this is all the CLI can say about it.
 */
export const REACT_NATIVE_INSTALLATION_POINTER = `React Native is in alpha and is not yet supported by the CLI. \`@videojs/react\` is for the web and will not work in a React Native app. Follow the React Native installation guide at ${REACT_NATIVE_INSTALLATION_GUIDE_URL} (Markdown for coding agents: ${REACT_NATIVE_INSTALLATION_GUIDE_URL}.md).`;

/** Media subpaths currently published by `@videojs/cdn`. */
export const CDN_MEDIA_SUBPATHS = [
  'background-video',
  'cloudflare-video',
  'dailymotion-video',
  'dash-video',
  'hls-audio',
  'hls-background-video',
  'hls-video',
  'hlsjs-video',
  'hyperframes-video',
  'lazy-audio',
  'lazy-video',
  'mixcloud-audio',
  'mux-audio',
  'mux-audio/hls-js',
  'mux-audio/spf',
  'mux-background-video',
  'mux-video',
  'mux-video/hls-js',
  'mux-video/spf',
  'native-hls-video',
  'playerjs-video',
  'shaka-video',
  'soundcloud-audio',
  'spotify-audio',
  'tiktok-video',
  'twitch-video',
  'vidyard-video',
  'vimeo-video',
  'wistia-video',
  'youtube-video',
] as const;

export function cdnBaseForVersion(version = 'latest'): string {
  return `https://cdn.jsdelivr.net/npm/@videojs/cdn@${version}`;
}
