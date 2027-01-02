import { INSTALLATION_DEMO_SOURCES } from './defaults';

/** A code block that illustrates a note. It is an example to adapt, not an edit to apply. */
export interface InstallationNoteExample {
  readonly language: string;
  readonly code: string;
}

/**
 * Guidance the generated code cannot carry. `text` is Markdown with inline formatting only, so every surface renders
 * it.
 */
export interface InstallationNote {
  readonly text: string;
  readonly examples?: readonly InstallationNoteExample[];
}

/**
 * Notes that follow a renderer's generated player code, such as other ways to supply its media. HTML notes also serve
 * Vue and Svelte, which render the same custom elements.
 */
export interface InstallationRendererNotes {
  readonly html: readonly InstallationNote[];
  readonly react: readonly InstallationNote[];
  /** The docs slug of the page that covers the media in full, linked after the notes. */
  readonly reference: string;
}

export interface InstallationRendererDefinition {
  readonly label: string;
  readonly article: 'a' | 'an';
  readonly adapterPackage: `@videojs/${string}` | null;
  readonly mediaSubpath: string | null;
  readonly htmlTag: string;
  readonly reactComponent: string;
  readonly defaultSource: string;
  readonly playsInline: boolean;
  /** Whether a skin may cover the media. An embed whose terms forbid covering its player renders without one. */
  readonly skin: boolean;
  /** Whether the media needs `controls` to show its widget, such as an embed that only renders with them. */
  readonly controls: boolean;
  readonly preset: boolean;
  readonly muxData: boolean;
  readonly notes?: InstallationRendererNotes;
}

const HYPERFRAMES_TIMELINE =
  "gsap.timeline().from(root.querySelector('.title'), { y: 80, opacity: 0, duration: 1 }, 0)";
const HYPERFRAMES_STYLE = '.title { position: absolute; top: 320px; left: 160px; font-size: 140px; color: #fff; }';
const HYPERFRAMES_CORS_NOTE: InstallationNote = {
  text: '`src` is fetched, so a composition file on another origin must be served with CORS headers, such as `Access-Control-Allow-Origin`. Same-origin files and inline compositions need none.',
};

/**
 * Everything the installation flow needs to know about one selectable media renderer.
 *
 * Presets decide which renderers are compatible. This catalog owns how each renderer is described, installed, imported,
 * and rendered so the site, Markdown renderer, and package CLI cannot drift between parallel maps.
 */
export const INSTALLATION_RENDERERS = {
  'background-video': {
    label: 'Background Video',
    article: 'a',
    adapterPackage: null,
    mediaSubpath: null,
    htmlTag: 'background-video',
    reactComponent: 'BackgroundVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.videoMp4,
    playsInline: true,
    skin: true,
    controls: false,
    preset: true,
    muxData: false,
  },
  'hls-background-video': {
    label: 'HLS Background Video',
    article: 'an',
    adapterPackage: null,
    mediaSubpath: 'hls-background-video',
    htmlTag: 'hls-background-video',
    reactComponent: 'HlsBackgroundVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.videoHls,
    playsInline: true,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  cloudflare: {
    label: 'Cloudflare Stream',
    article: 'a',
    adapterPackage: '@videojs/cloudflare-video',
    mediaSubpath: 'cloudflare-video',
    htmlTag: 'cloudflare-video',
    reactComponent: 'CloudflareVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.cloudflare,
    playsInline: false,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  dailymotion: {
    label: 'Dailymotion',
    article: 'a',
    adapterPackage: '@videojs/dailymotion-video',
    mediaSubpath: 'dailymotion-video',
    htmlTag: 'dailymotion-video',
    reactComponent: 'DailymotionVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.dailymotion,
    playsInline: false,
    skin: false,
    controls: false,
    preset: false,
    muxData: false,
  },
  dash: {
    label: 'DASH',
    article: 'a',
    adapterPackage: '@videojs/dash-video',
    mediaSubpath: 'dash-video',
    htmlTag: 'dash-video',
    reactComponent: 'DashVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.dash,
    playsInline: true,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  hls: {
    label: 'HLS',
    article: 'an',
    adapterPackage: '@videojs/hlsjs-video',
    mediaSubpath: 'hlsjs-video',
    htmlTag: 'hlsjs-video',
    reactComponent: 'HlsJsVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.videoHls,
    playsInline: true,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  'hls-audio': {
    label: 'HLS',
    article: 'an',
    adapterPackage: null,
    mediaSubpath: 'hls-audio',
    htmlTag: 'hls-audio',
    reactComponent: 'HlsAudio',
    defaultSource: INSTALLATION_DEMO_SOURCES.videoHls,
    playsInline: false,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  hyperframes: {
    label: 'HyperFrames',
    article: 'a',
    adapterPackage: '@videojs/hyperframes-video',
    mediaSubpath: 'hyperframes-video',
    htmlTag: 'hyperframes-video',
    reactComponent: 'HyperFramesVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.hyperframes,
    playsInline: true,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
    notes: {
      html: [
        {
          text: "Most compositions are written inline rather than loaded from a file. Remove `src`, which outranks inline markup, write the composition as a `<template>` child, and set the element's `timeline` property to a function that receives the composition root and returns a [GSAP](https://gsap.com/docs/v3/GSAP/Timelines/) timeline. Scope selectors to `root`. The markup renders inside the composition frame, where page styles don't reach, so carry its styles with it. The script assumes `gsap` is imported from the `gsap` package.",
          examples: [
            {
              language: 'html',
              code: `<hyperframes-video>
  <template>
    <style>
      ${HYPERFRAMES_STYLE}
    </style>
    <h1 class="clip title" data-start="0" data-duration="5" data-track-index="1">Hello</h1>
  </template>
</hyperframes-video>`,
            },
            {
              language: 'ts',
              code: `const media = document.querySelector('hyperframes-video');
media.timeline = (root) =>
  ${HYPERFRAMES_TIMELINE};`,
            },
          ],
        },
        HYPERFRAMES_CORS_NOTE,
      ],
      react: [
        {
          text: "Most compositions are written inline rather than loaded from a file. Replace `src` with the composition as children, and pass a `timeline` function that receives the composition root and returns a [GSAP](https://gsap.com/docs/v3/GSAP/Timelines/) timeline. Scope selectors to `root`. The children render inside the composition frame, where page styles don't reach, so carry their styles with them. The example assumes `gsap` is imported from the `gsap` package.",
          examples: [
            {
              language: 'tsx',
              code: `<HyperFramesVideo
  timeline={(root) =>
    ${HYPERFRAMES_TIMELINE}
  }
>
  <style>{\`${HYPERFRAMES_STYLE}\`}</style>
  <h1 className="clip title" data-start="0" data-duration="5" data-track-index="1">
    Hello
  </h1>
</HyperFramesVideo>`,
            },
          ],
        },
        HYPERFRAMES_CORS_NOTE,
      ],
      reference: 'reference/components/hyperframes-video',
    },
  },
  'html5-audio': {
    label: 'HTML5 Audio',
    article: 'an',
    adapterPackage: null,
    mediaSubpath: null,
    htmlTag: 'audio',
    reactComponent: 'Audio',
    defaultSource: INSTALLATION_DEMO_SOURCES.audio,
    playsInline: false,
    skin: true,
    controls: false,
    preset: true,
    muxData: false,
  },
  'html5-video': {
    label: 'HTML5 Video',
    article: 'an',
    adapterPackage: null,
    mediaSubpath: null,
    htmlTag: 'video',
    reactComponent: 'Video',
    defaultSource: INSTALLATION_DEMO_SOURCES.videoMp4,
    playsInline: true,
    skin: true,
    controls: false,
    preset: true,
    muxData: false,
  },
  mixcloud: {
    label: 'Mixcloud',
    article: 'a',
    adapterPackage: '@videojs/mixcloud-audio',
    mediaSubpath: 'mixcloud-audio',
    htmlTag: 'mixcloud-audio',
    reactComponent: 'MixcloudAudio',
    defaultSource: INSTALLATION_DEMO_SOURCES.mixcloud,
    playsInline: false,
    skin: true,
    controls: true,
    preset: false,
    muxData: false,
  },
  'mux-audio': {
    label: 'Mux',
    article: 'a',
    adapterPackage: '@videojs/mux-audio',
    mediaSubpath: 'mux-audio',
    htmlTag: 'mux-audio',
    reactComponent: 'MuxAudio',
    defaultSource: INSTALLATION_DEMO_SOURCES.videoHls,
    playsInline: false,
    skin: true,
    controls: false,
    preset: false,
    muxData: true,
  },
  'mux-background-video': {
    label: 'Mux Background Video',
    article: 'a',
    adapterPackage: null,
    mediaSubpath: 'mux-background-video',
    htmlTag: 'mux-background-video',
    reactComponent: 'MuxBackgroundVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.videoHls,
    playsInline: true,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  'mux-video': {
    label: 'Mux',
    article: 'a',
    adapterPackage: '@videojs/mux-video',
    mediaSubpath: 'mux-video',
    htmlTag: 'mux-video',
    reactComponent: 'MuxVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.videoHls,
    playsInline: true,
    skin: true,
    controls: false,
    preset: false,
    muxData: true,
  },
  soundcloud: {
    label: 'SoundCloud',
    article: 'a',
    adapterPackage: '@videojs/soundcloud-audio',
    mediaSubpath: 'soundcloud-audio',
    htmlTag: 'soundcloud-audio',
    reactComponent: 'SoundCloudAudio',
    defaultSource: INSTALLATION_DEMO_SOURCES.soundcloud,
    playsInline: false,
    skin: true,
    controls: true,
    preset: false,
    muxData: false,
  },
  spotify: {
    label: 'Spotify',
    article: 'a',
    adapterPackage: '@videojs/spotify-audio',
    mediaSubpath: 'spotify-audio',
    htmlTag: 'spotify-audio',
    reactComponent: 'SpotifyAudio',
    defaultSource: INSTALLATION_DEMO_SOURCES.spotify,
    playsInline: false,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  tiktok: {
    label: 'TikTok',
    article: 'a',
    adapterPackage: '@videojs/tiktok-video',
    mediaSubpath: 'tiktok-video',
    htmlTag: 'tiktok-video',
    reactComponent: 'TikTokVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.tiktok,
    playsInline: false,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  twitch: {
    label: 'Twitch',
    article: 'a',
    adapterPackage: '@videojs/twitch-video',
    mediaSubpath: 'twitch-video',
    htmlTag: 'twitch-video',
    reactComponent: 'TwitchVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.twitch,
    playsInline: false,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  vimeo: {
    label: 'Vimeo',
    article: 'a',
    adapterPackage: '@videojs/vimeo-video',
    mediaSubpath: 'vimeo-video',
    htmlTag: 'vimeo-video',
    reactComponent: 'VimeoVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.vimeo,
    playsInline: false,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  wistia: {
    label: 'Wistia',
    article: 'a',
    adapterPackage: '@videojs/wistia-video',
    mediaSubpath: 'wistia-video',
    htmlTag: 'wistia-video',
    reactComponent: 'WistiaVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.wistia,
    playsInline: false,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
  youtube: {
    label: 'YouTube',
    article: 'a',
    adapterPackage: '@videojs/youtube-video',
    mediaSubpath: 'youtube-video',
    htmlTag: 'youtube-video',
    reactComponent: 'YouTubeVideo',
    defaultSource: INSTALLATION_DEMO_SOURCES.youtube,
    playsInline: false,
    skin: true,
    controls: false,
    preset: false,
    muxData: false,
  },
} as const satisfies Record<string, InstallationRendererDefinition>;

export type Renderer = keyof typeof INSTALLATION_RENDERERS;

/** Renderer ids in picker-independent catalog order. Presets own their display order. */
export const RENDERERS: readonly Renderer[] = Object.freeze(Object.keys(INSTALLATION_RENDERERS).filter(isRenderer));

export function getInstallationRenderer(renderer: Renderer): InstallationRendererDefinition {
  return INSTALLATION_RENDERERS[renderer];
}

export function isRenderer(value: string): value is Renderer {
  return Object.hasOwn(INSTALLATION_RENDERERS, value);
}

export function getAdapterPackage(renderer: Renderer): string | null {
  return INSTALLATION_RENDERERS[renderer].adapterPackage;
}

export function getMediaSubpath(renderer: Renderer): string | null {
  return INSTALLATION_RENDERERS[renderer].mediaSubpath;
}

export function isMuxRenderer(renderer: Renderer): boolean {
  return INSTALLATION_RENDERERS[renderer].muxData;
}

export function isPresetRenderer(renderer: Renderer): boolean {
  return INSTALLATION_RENDERERS[renderer].preset;
}

export function isVideoLikeRenderer(renderer: Renderer): boolean {
  return INSTALLATION_RENDERERS[renderer].playsInline;
}

export function rendererAllowsSkin(renderer: Renderer): boolean {
  return INSTALLATION_RENDERERS[renderer].skin;
}

export function rendererRequiresControls(renderer: Renderer): boolean {
  return INSTALLATION_RENDERERS[renderer].controls;
}

export function getRendererNotes(renderer: Renderer): InstallationRendererNotes | null {
  return getInstallationRenderer(renderer).notes ?? null;
}
