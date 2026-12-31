import type { Sidebar } from '@/types/docs';

// Every entry states its frameworks. These are explicit lists, not "everything supported", so adding a framework
// never changes where an existing page appears.
const WEB = ['react', 'html'] as const;
const ALL = ['react', 'html', 'react-native'] as const;

/**
 * Top-level sections render as tabs at the top of the docs sidebar ("Guide", "Components"). Everything below a tab
 * renders flat: second-level sections are headings, third-level sections are sub-headings. There is nothing to expand
 * or collapse.
 */
export const sidebar: Sidebar = [
  {
    sidebarLabel: 'Guides',
    frameworks: ALL,
    llmsDescription: {
      react: 'Installation, migration, concepts, playback guides, customization, and tooling for Video.js.',
      html: 'Installation, migration, concepts, playback guides, customization, and tooling for Video.js.',
      'react-native':
        'Alpha guides for Video.js in React Native: installation, architecture, concepts, and TypeScript. Most web guides have no React Native version.',
    },
    contents: [
      {
        sidebarLabel: 'Getting Started',
        frameworks: ALL,
        llmsDescription: {
          react:
            'Install Video.js, customize a skin, understand its main pieces, check browser and AI tool support, and contribute.',
          html: 'Install Video.js, customize a skin, understand its main pieces, check browser and AI tool support, and contribute.',
          'react-native':
            'Install the alpha React Native package, see what it supports so far, understand its main pieces, and check the roadmap.',
        },
        contents: [
          { slug: 'guides/installation', sidebarLabel: 'Installation', frameworks: WEB },
          { slug: 'guides/installation-react-native', sidebarLabel: 'Installation', frameworks: ['react-native'] },
          { slug: 'guides/installation-vue', sidebarLabel: 'Install with Vue', frameworks: ['html'], hidden: true },
          {
            slug: 'guides/installation-svelte',
            sidebarLabel: 'Install with Svelte',
            frameworks: ['html'],
            hidden: true,
          },
          { slug: 'guides/installation-shadcn', sidebarLabel: 'Install with Shadcn', hidden: true, frameworks: WEB },
          { slug: 'guides/installation-cdn', sidebarLabel: 'Install from CDN', frameworks: ['html'], hidden: true },
          {
            slug: 'guides/build-your-own-component',
            sidebarLabel: 'Build a component',
            hidden: true,
            frameworks: WEB,
            // The lifecycle page folded into this guide's cleanup advice.
          },
          { slug: 'guides/architecture', frameworks: ALL },
          { slug: 'guides/customize-skins', sidebarLabel: 'Customize skins', frameworks: WEB },
          { slug: 'guides/build-your-own-skin', sidebarLabel: 'Build your own skin', frameworks: WEB },
          { slug: 'guides/why-videojs', frameworks: WEB },
          { slug: 'guides/browser-support', frameworks: WEB },
          { slug: 'guides/build-with-ai', frameworks: WEB },
          { slug: 'guides/v10-roadmap', sidebarLabel: 'Roadmap', frameworks: ALL },
          {
            href: 'https://github.com/videojs/video.js/blob/main/CONTRIBUTING.md',
            sidebarLabel: 'Contribute to Video.js',
            frameworks: WEB,
          },
        ],
      },
      {
        sidebarLabel: 'Frameworks',
        frameworks: ['html'],
        llmsDescription: 'Guides for using the HTML version of Video.js with Vue, Nuxt, Svelte, or SvelteKit.',
        contents: [
          { slug: 'guides/vue', frameworks: ['html'] },
          { slug: 'guides/svelte', frameworks: ['html'] },
        ],
      },
      {
        sidebarLabel: 'Environment',
        frameworks: ALL,
        llmsDescription: {
          react: 'TypeScript, bundlers, and Content Security Policy.',
          html: 'TypeScript, bundlers, the CDN, self-hosting, and Content Security Policy.',
          'react-native': 'TypeScript requirements for the alpha React Native package.',
        },
        contents: [
          { slug: 'guides/typescript', frameworks: ALL },
          { slug: 'guides/bundlers', frameworks: WEB },
          { slug: 'guides/cdn', frameworks: ['html'] },
          {
            slug: 'guides/self-hosting',
            sidebarLabel: 'Self-hosting',
            frameworks: ['html'],
          },
          {
            slug: 'guides/content-security-policy',
            frameworks: WEB,
          },
        ],
      },
      {
        sidebarLabel: 'Concepts',
        frameworks: ALL,
        llmsDescription: {
          react:
            'Understanding-oriented pages that explain how and why things work. Read these to build a mental model of the library.',
          html: 'Understanding-oriented pages that explain how and why things work. Read these to build a mental model of the library.',
          'react-native':
            'Understanding-oriented pages on features, skins, and presets, and how each applies to the alpha React Native player.',
        },
        contents: [
          { slug: 'guides/features', frameworks: ALL },
          { slug: 'guides/skins', frameworks: ALL },
          { slug: 'guides/presets', frameworks: ALL },
          { slug: 'guides/ui-components', frameworks: WEB },
          { slug: 'guides/accessibility', frameworks: WEB },
          { slug: 'guides/media-sources', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Playback',
        frameworks: WEB,
        llmsDescription:
          'Guides for one player capability each: the recommended setup, how it works, browser constraints, variations, and troubleshooting.',
        contents: [
          { slug: 'guides/autoplay', sidebarLabel: 'Autoplay', frameworks: WEB },
          { slug: 'guides/controls', sidebarLabel: 'Controls', frameworks: WEB },
          {
            slug: 'guides/poster',
            sidebarLabel: 'Poster and placeholder',
            frameworks: WEB,
          },
          {
            slug: 'guides/captions',
            sidebarLabel: 'Captions and subtitles',
            frameworks: WEB,
          },
          {
            slug: 'guides/timed-metadata',
            sidebarLabel: 'Timed metadata',
            frameworks: WEB,
          },
          {
            slug: 'guides/keyboard-shortcuts',
            sidebarLabel: 'Keyboard shortcuts and gestures',
            frameworks: WEB,
          },
          { slug: 'guides/live-streams', sidebarLabel: 'Live streams', frameworks: WEB },
          { slug: 'guides/quality', sidebarLabel: 'Quality selector', frameworks: WEB },
          {
            slug: 'guides/fullscreen',
            sidebarLabel: 'Fullscreen and orientation',
            frameworks: WEB,
          },
          {
            slug: 'guides/picture-in-picture',
            sidebarLabel: 'Picture-in-picture',
            frameworks: WEB,
          },
          {
            slug: 'guides/thumbnails',
            sidebarLabel: 'Thumbnail previews',
            frameworks: WEB,
          },
          {
            slug: 'guides/casting',
            sidebarLabel: 'AirPlay and Chromecast',
            frameworks: WEB,
          },
          {
            slug: 'guides/playback-errors',
            sidebarLabel: 'Playback errors',
            frameworks: WEB,
          },
          {
            slug: 'guides/user-preferences',
            sidebarLabel: 'User preferences',
            frameworks: WEB,
          },
          {
            slug: 'guides/background-video',
            sidebarLabel: 'Background video',
            frameworks: WEB,
          },
          {
            slug: 'guides/internationalization',
            sidebarLabel: 'Internationalization',
            frameworks: WEB,
          },
          {
            slug: 'guides/google-analytics',
            sidebarLabel: 'Google Analytics',
            frameworks: WEB,
          },
          {
            slug: 'guides/mux-data',
            sidebarLabel: 'Mux Data',
            frameworks: WEB,
          },
        ],
      },
      {
        sidebarLabel: 'Migrate',
        frameworks: WEB,
        llmsDescription:
          'Guides for moving an existing player integration to Video.js v10, one per player you might be coming from.',
        contents: [
          { slug: 'guides/migrate', sidebarLabel: 'Overview', frameworks: WEB },
          { slug: 'guides/migrate-from-video-js-8', sidebarLabel: 'Video.js 8', frameworks: WEB },
          { slug: 'guides/migrate-from-mux-player', sidebarLabel: 'Mux Player', frameworks: WEB },
          { slug: 'guides/migrate-from-plyr', sidebarLabel: 'Plyr', frameworks: WEB },
          { slug: 'guides/migrate-from-media-chrome', sidebarLabel: 'Media Chrome', frameworks: WEB },
          { slug: 'guides/migrate-from-vidstack', sidebarLabel: 'Vidstack', frameworks: WEB },
          { slug: 'guides/migrate-from-video-react', sidebarLabel: 'Video-React', frameworks: ['react'] },
        ],
      },
    ],
  },
  {
    sidebarLabel: 'Components',
    frameworks: ALL,
    llmsDescription: {
      react: 'API reference for skins, media components, extensions, and interface components.',
      html: 'API reference for skins, media components, extensions, and interface components.',
      'react-native': 'API reference for the alpha React Native components.',
    },
    contents: [
      {
        sidebarLabel: 'Layout',
        frameworks: ALL,
        llmsDescription: {
          react: 'API reference for the components that establish a player and lay out its interface.',
          html: 'API reference for the components that establish a player and lay out its interface.',
          'react-native':
            'API reference for the player provider, the container view that holds its media and controls, and the view that shows and hides the controls.',
        },
        contents: [
          { slug: 'reference/components/player', frameworks: ALL },
          { slug: 'reference/components/player-container', frameworks: ALL },
          { slug: 'reference/components/controls', frameworks: ALL },
        ],
      },
      {
        sidebarLabel: 'Skins',
        frameworks: ALL,
        llmsDescription: {
          react: 'API reference for the packaged skins each preset ships.',
          html: 'API reference for the packaged skins each preset ships.',
          'react-native':
            'API reference for VideoSkin, the alpha React Native version of the default video skin, with a settings sheet and a theme, plus NeutralVideoSkin and ScaffoldVideoSkin.',
        },
        contents: [
          { slug: 'reference/components/video-skin', frameworks: ALL },
          { slug: 'reference/components/video-neutral-skin', frameworks: WEB },
          { slug: 'reference/components/video-compat-skin', frameworks: WEB },
          { slug: 'reference/components/video-scaffold-skin', frameworks: WEB },
          { slug: 'reference/components/audio-skin', frameworks: WEB },
          { slug: 'reference/components/audio-neutral-skin', frameworks: WEB },
          { slug: 'reference/components/audio-compat-skin', frameworks: WEB },
          { slug: 'reference/components/audio-scaffold-skin', frameworks: WEB },
          { slug: 'reference/components/live-video-skin', frameworks: WEB },
          { slug: 'reference/components/live-video-neutral-skin', frameworks: WEB },
          { slug: 'reference/components/live-video-compat-skin', frameworks: WEB },
          { slug: 'reference/components/live-video-scaffold-skin', frameworks: WEB },
          { slug: 'reference/components/live-audio-skin', frameworks: WEB },
          { slug: 'reference/components/live-audio-neutral-skin', frameworks: WEB },
          { slug: 'reference/components/live-audio-compat-skin', frameworks: WEB },
          { slug: 'reference/components/live-audio-scaffold-skin', frameworks: WEB },
          { slug: 'reference/components/background-video-skin', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Media',
        frameworks: ALL,
        llmsDescription: {
          react: 'API reference for media components that handle streaming protocols and playback.',
          html: 'API reference for media components that handle streaming protocols and playback.',
          'react-native': 'API reference for Video, the one media component in the alpha React Native package.',
        },
        contents: [
          { slug: 'reference/components/audio', frameworks: WEB },
          { slug: 'reference/components/background-video', frameworks: WEB },
          { slug: 'reference/components/cloudflare-video', frameworks: WEB },
          { slug: 'reference/components/dailymotion-video', frameworks: WEB },
          { slug: 'reference/components/dash-video', frameworks: WEB },
          { slug: 'reference/components/hls-audio', frameworks: WEB },
          { slug: 'reference/components/hls-background-video', frameworks: WEB },
          { slug: 'reference/components/hls-video', frameworks: WEB },
          { slug: 'reference/components/hlsjs-video', frameworks: WEB },
          { slug: 'reference/components/hyperframes-video', frameworks: WEB },
          { slug: 'reference/components/lazy-audio', frameworks: WEB },
          { slug: 'reference/components/lazy-video', frameworks: WEB },
          { slug: 'reference/components/mixcloud-audio', frameworks: WEB },
          { slug: 'reference/components/mux-audio', frameworks: WEB },
          { slug: 'reference/components/mux-background-video', frameworks: WEB },
          { slug: 'reference/components/mux-video', frameworks: WEB },
          { slug: 'reference/components/native-hls-video', frameworks: WEB },
          { slug: 'reference/components/playerjs-video', frameworks: WEB },
          { slug: 'reference/components/shaka-video', frameworks: WEB },
          { slug: 'reference/components/soundcloud-audio', frameworks: WEB },
          { slug: 'reference/components/spotify-audio', frameworks: WEB },
          { slug: 'reference/components/tiktok-video', frameworks: WEB },
          { slug: 'reference/components/twitch-video', frameworks: WEB },
          { slug: 'reference/components/video', frameworks: ALL },
          { slug: 'reference/components/vidyard-video', frameworks: WEB },
          { slug: 'reference/components/vimeo-video', frameworks: WEB },
          { slug: 'reference/components/wistia-video', frameworks: WEB },
          { slug: 'reference/components/youtube-video', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Extensions',
        frameworks: WEB,
        llmsDescription: 'API reference for extensions that connect external services to the player.',
        contents: [
          { slug: 'reference/components/google-analytics', frameworks: WEB },
          { slug: 'reference/components/google-cast', frameworks: WEB },
          { slug: 'reference/components/mux-data', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Buttons',
        frameworks: ALL,
        llmsDescription: {
          react: 'API reference for the button components that trigger playback actions.',
          html: 'API reference for the button components that trigger playback actions.',
          'react-native':
            'API reference for PlayButton, SeekButton, and ContextMenuButton, the buttons in the alpha React Native package.',
        },
        contents: [
          { slug: 'reference/components/play-button', frameworks: ALL },
          { slug: 'reference/components/mute-button', frameworks: WEB },
          { slug: 'reference/components/seek-button', frameworks: ALL },
          { slug: 'reference/components/context-menu-button', frameworks: ['react-native'] },
          { slug: 'reference/components/fullscreen-button', frameworks: WEB },
          { slug: 'reference/components/pip-button', frameworks: WEB },
          { slug: 'reference/components/captions-button', frameworks: WEB },
          { slug: 'reference/components/playback-rate-button', frameworks: WEB },
          { slug: 'reference/components/loop-button', frameworks: WEB },
          { slug: 'reference/components/show-controls-button', frameworks: WEB },
          { slug: 'reference/components/stats-button', frameworks: WEB },
          { slug: 'reference/components/live-button', frameworks: WEB },
          { slug: 'reference/components/feedback-button', frameworks: WEB },
          { slug: 'reference/components/airplay-button', frameworks: WEB },
          { slug: 'reference/components/cast-button', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Sliders',
        frameworks: ALL,
        llmsDescription: {
          react: 'API reference for the slider components that scrub time and adjust volume.',
          html: 'API reference for the slider components that scrub time and adjust volume.',
          'react-native': 'API reference for TimeSlider, the touch slider that seeks through playback time.',
        },
        contents: [
          { slug: 'reference/components/slider', frameworks: WEB },
          { slug: 'reference/components/time-slider', frameworks: ALL },
          { slug: 'reference/components/time-slider-markers', frameworks: WEB },
          { slug: 'reference/components/volume-slider', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Menus',
        frameworks: WEB,
        llmsDescription:
          'API reference for menus, the context menu, popovers, and the radio groups that pick tracks, quality, and speed.',
        contents: [
          { slug: 'reference/components/menu', frameworks: WEB },
          { slug: 'reference/components/context-menu', frameworks: WEB },
          { slug: 'reference/components/popover', frameworks: WEB },
          { slug: 'reference/components/volume-popover', frameworks: WEB },
          { slug: 'reference/components/audio-track-radio-group', frameworks: WEB },
          { slug: 'reference/components/captions-radio-group', frameworks: WEB },
          { slug: 'reference/components/playback-rate-radio-group', frameworks: WEB },
          { slug: 'reference/components/quality-radio-group', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Display',
        frameworks: ALL,
        llmsDescription: {
          react: 'API reference for components that display player state, media metadata, and previews.',
          html: 'API reference for components that display player state, media metadata, and previews.',
          'react-native':
            'API reference for the components that display the time, title, poster, buffering state, and playback errors.',
        },
        contents: [
          { slug: 'reference/components/time', frameworks: ALL },
          { slug: 'reference/components/title', frameworks: ALL },
          { slug: 'reference/components/poster', frameworks: ALL },
          { slug: 'reference/components/thumbnail', frameworks: WEB },
          { slug: 'reference/components/tooltip', frameworks: WEB },
          { slug: 'reference/components/buffering-indicator', frameworks: ALL },
          { slug: 'reference/components/inline-error', frameworks: ['react-native'] },
          { slug: 'reference/components/seek-indicator', frameworks: WEB },
          { slug: 'reference/components/stats', frameworks: WEB },
          { slug: 'reference/components/stats-panel', frameworks: WEB },
          { slug: 'reference/components/status-indicator', frameworks: WEB },
          { slug: 'reference/components/volume-indicator', frameworks: WEB },
          { slug: 'reference/components/videojs-version', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Dialogs',
        frameworks: WEB,
        llmsDescription: 'API reference for modal dialogs, alerts, and playback error surfaces.',
        contents: [
          { slug: 'reference/components/dialog', frameworks: WEB },
          { slug: 'reference/components/alert-dialog', frameworks: WEB },
          { slug: 'reference/components/error-dialog', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Behavior',
        frameworks: WEB,
        llmsDescription: 'API reference for the non-visual components that add gestures, hotkeys, and announcements.',
        contents: [
          { slug: 'reference/components/gesture', frameworks: WEB },
          { slug: 'reference/components/hotkey', frameworks: WEB },
          { slug: 'reference/components/status-announcer', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Icons',
        frameworks: WEB,
        llmsDescription: 'API reference for the icon sets the skins use, available for your own controls.',
        contents: [{ slug: 'reference/components/icons', frameworks: WEB }],
      },
    ],
  },
  {
    sidebarLabel: 'API',
    frameworks: ALL,
    llmsDescription: {
      react:
        'API reference for the player factory, presets, store, features, text tracks, menus, gestures, translation tools, and utilities.',
      html: 'API reference for the player factory, presets, store controllers, features, text tracks, translation tools, and utilities.',
      'react-native':
        'API reference for the player factory, hooks, video preset, and features of the alpha React Native player.',
    },
    contents: [
      {
        sidebarLabel: 'Player',
        frameworks: ALL,
        llmsDescription: {
          react: 'API reference for creating a player and reaching it and its container from your own code.',
          html: 'API reference for creating a player and reaching it and its container from your own code.',
          'react-native': 'API reference for creating a player and reaching its store and media from your own code.',
        },
        contents: [
          { slug: 'reference/api/create-player', frameworks: ['react', 'react-native'] },
          { slug: 'reference/api/html-create-player', sidebarLabel: 'createPlayer', frameworks: ['html'] },
          { slug: 'reference/api/player-controller', frameworks: ['html'] },
          { slug: 'reference/api/ui-element', sidebarLabel: 'UIElement', frameworks: ['html'] },
          { slug: 'reference/api/use-player', frameworks: ['react', 'react-native'] },
          { slug: 'reference/api/use-optional-player', frameworks: ['react'] },
          { slug: 'reference/api/use-media', frameworks: ['react', 'react-native'] },
          { slug: 'reference/api/use-container', frameworks: ['react'] },
          { slug: 'reference/api/use-optional-container', frameworks: ['react'] },
          { slug: 'reference/api/use-container-attach', frameworks: ['react'] },
          { slug: 'reference/api/media-capabilities', sidebarLabel: 'Media capability guards', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Presets',
        frameworks: ALL,
        llmsDescription: {
          react:
            'API reference for the presets: each bundles a player, feature bundle, skins, and media for one use case.',
          html: 'API reference for the presets: each bundles a player, feature bundle, skins, and media for one use case.',
          'react-native':
            'API reference for the video preset, the one preset in the alpha React Native package, exported from the package root.',
        },
        contents: [
          { slug: 'reference/api/preset-video', sidebarLabel: 'Video', frameworks: ALL },
          { slug: 'reference/api/preset-audio', sidebarLabel: 'Audio', frameworks: WEB },
          { slug: 'reference/api/preset-live-video', sidebarLabel: 'Live video', frameworks: WEB },
          { slug: 'reference/api/preset-live-audio', sidebarLabel: 'Live audio', frameworks: WEB },
          { slug: 'reference/api/preset-background', sidebarLabel: 'Background', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Store',
        frameworks: WEB,
        llmsDescription: {
          react:
            'API reference for reading and subscribing to player state: selectors, the store hooks, and snapshots.',
          html: 'API reference for reading and subscribing to player state: selectors and the store controllers.',
        },
        contents: [
          { slug: 'reference/api/player-store', sidebarLabel: 'Overview', frameworks: WEB },
          { slug: 'reference/api/create-selector', frameworks: WEB },
          { slug: 'reference/api/use-store', frameworks: ['react'] },
          { slug: 'reference/api/use-selector', frameworks: ['react'] },
          { slug: 'reference/api/use-snapshot', frameworks: ['react'] },
          { slug: 'reference/api/store-controller', frameworks: ['html'] },
          { slug: 'reference/api/snapshot-controller', frameworks: ['html'] },
          { slug: 'reference/api/subscription-controller', frameworks: ['html'] },
        ],
      },
      {
        sidebarLabel: 'Features',
        frameworks: ALL,
        llmsDescription: {
          react:
            'API reference for the feature modules passed to createPlayer, which provide player capabilities and state.',
          html: 'API reference for the feature modules passed to createPlayer, which provide player capabilities and state.',
          'react-native':
            'API reference for the nine features of the alpha React Native player, available only together as the nativeVideoFeatures bundle.',
        },
        contents: [
          { slug: 'reference/api/feature-buffer', frameworks: ALL },
          { slug: 'reference/api/feature-controls', frameworks: ALL },
          { slug: 'reference/api/feature-error', frameworks: ALL },
          { slug: 'reference/api/feature-fullscreen', frameworks: WEB },
          { slug: 'reference/api/feature-live', frameworks: WEB },
          { slug: 'reference/api/feature-metadata', frameworks: ALL },
          { slug: 'reference/api/feature-orientation-lock', frameworks: WEB },
          { slug: 'reference/api/feature-pip', sidebarLabel: 'Picture-in-picture', frameworks: WEB },
          { slug: 'reference/api/feature-playback', frameworks: ALL },
          { slug: 'reference/api/feature-playback-rate', frameworks: ALL },
          { slug: 'reference/api/feature-quality', frameworks: ALL },
          { slug: 'reference/api/feature-audio-track', frameworks: ALL },
          { slug: 'reference/api/feature-remote-playback', frameworks: WEB },
          { slug: 'reference/api/feature-source', frameworks: WEB },
          { slug: 'reference/api/feature-stats', frameworks: WEB },
          { slug: 'reference/api/feature-stream-type', frameworks: WEB },
          { slug: 'reference/api/feature-text-cues', frameworks: WEB },
          { slug: 'reference/api/feature-text-tracks', frameworks: WEB },
          { slug: 'reference/api/feature-time', frameworks: ALL },
          { slug: 'reference/api/feature-volume', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Text tracks',
        frameworks: WEB,
        llmsDescription: {
          react:
            'API reference for adding text tracks to the player and reading their cues: track definitions, readers, and hooks.',
          html: 'API reference for reading text tracks and their cues: track definitions and readers.',
        },
        contents: [
          { slug: 'reference/api/define-text-track', frameworks: WEB },
          { slug: 'reference/api/use-create-text-track', frameworks: ['react'] },
          { slug: 'reference/api/use-text-tracks', frameworks: ['react'] },
          { slug: 'reference/api/use-text-cues', frameworks: ['react'] },
          { slug: 'reference/api/use-active-text-cues', frameworks: ['react'] },
          { slug: 'reference/api/get-text-tracks', frameworks: WEB },
          { slug: 'reference/api/get-text-cues', frameworks: WEB },
          { slug: 'reference/api/get-active-text-cues', frameworks: WEB },
          { slug: 'reference/api/chapters-track', frameworks: WEB },
          { slug: 'reference/api/hls-metadata-track', frameworks: WEB },
          { slug: 'reference/api/mux-storyboard', frameworks: WEB },
        ],
      },
      {
        sidebarLabel: 'Menu',
        frameworks: ['react'],
        llmsDescription: 'API reference for the option lists behind the track, quality, and speed menus.',
        contents: [
          { slug: 'reference/api/use-audio-track-options', frameworks: ['react'] },
          { slug: 'reference/api/use-captions-options', frameworks: ['react'] },
          { slug: 'reference/api/use-playback-rate-options', frameworks: ['react'] },
          { slug: 'reference/api/use-quality-options', frameworks: ['react'] },
        ],
      },
      {
        sidebarLabel: 'Gestures',
        frameworks: ['react'],
        llmsDescription: 'API reference for tap and double-tap gestures and keyboard hotkeys.',
        contents: [
          { slug: 'reference/api/use-tap-gesture', frameworks: ['react'] },
          { slug: 'reference/api/use-double-tap-gesture', frameworks: ['react'] },
          { slug: 'reference/api/use-hotkey', frameworks: ['react'] },
          { slug: 'reference/api/use-hotkey-shortcut', frameworks: ['react'] },
        ],
      },
      {
        sidebarLabel: 'i18n',
        frameworks: WEB,
        llmsDescription: {
          react: 'API reference for translating the player: the provider, hooks, and the phrase registry.',
          html: 'API reference for translating the player: the i18n elements, controller, and the phrase registry.',
        },
        contents: [
          { slug: 'reference/api/i18n-provider', frameworks: ['react'] },
          { slug: 'reference/api/create-i18n', frameworks: WEB },
          { slug: 'reference/api/use-translator', frameworks: ['react'] },
          { slug: 'reference/api/use-locale', frameworks: ['react'] },
          { slug: 'reference/api/media-i18n', sidebarLabel: 'media-i18n', frameworks: ['html'] },
          { slug: 'reference/api/media-text', sidebarLabel: 'media-text', frameworks: ['html'] },
          { slug: 'reference/api/translation-phrases', frameworks: WEB },
          { slug: 'reference/api/register-i18n', sidebarLabel: 'registerI18n', frameworks: WEB },
          { slug: 'reference/api/get-i18n-translations', sidebarLabel: 'getI18nTranslations', frameworks: WEB },
          { slug: 'reference/api/has-registered-locale', sidebarLabel: 'hasRegisteredLocale', frameworks: WEB },
          { slug: 'reference/api/on-i18n-registry-change', sidebarLabel: 'onI18nRegistryChange', frameworks: WEB },
          { slug: 'reference/api/create-translator', sidebarLabel: 'createTranslator', frameworks: WEB },
          { slug: 'reference/api/translate-text', sidebarLabel: 'translateText', frameworks: WEB },
          { slug: 'reference/api/resolve-translation', sidebarLabel: 'resolveTranslation', frameworks: WEB },
          { slug: 'reference/api/is-text', sidebarLabel: 'isText', frameworks: WEB },
          { slug: 'reference/api/load-locale', sidebarLabel: 'loadLocale', frameworks: WEB },
          { slug: 'reference/api/get-locale-key', sidebarLabel: 'getLocaleKey', frameworks: WEB },
          { slug: 'reference/api/find-locale-keys', sidebarLabel: 'findLocaleKeys', frameworks: WEB },
          { slug: 'reference/api/i18n-controller', sidebarLabel: 'I18nController', frameworks: ['html'] },
        ],
      },
      {
        sidebarLabel: 'Utils',
        frameworks: WEB,
        llmsDescription: {
          react:
            'Lower-level building blocks: adapter and MIME type resolution, and refs, buttons, sliders, and rendering for custom components.',
          html: 'Lower-level building blocks: adapter and MIME type resolution, and the keyboard shortcut controller for custom components.',
        },
        contents: [
          { slug: 'reference/api/resolve-adapter-type', sidebarLabel: 'resolveAdapterType', frameworks: WEB },
          { slug: 'reference/api/resolve-mime-type', sidebarLabel: 'resolveMimeType', frameworks: WEB },
          { slug: 'reference/api/use-button', frameworks: ['react'] },
          { slug: 'reference/api/use-slider', frameworks: ['react'] },
          { slug: 'reference/api/use-composed-refs', frameworks: ['react'] },
          { slug: 'reference/api/use-latest-ref', frameworks: ['react'] },
          { slug: 'reference/api/use-destroy', frameworks: ['react'] },
          { slug: 'reference/api/merge-props', frameworks: ['react'] },
          { slug: 'reference/api/render-element', frameworks: ['react'] },
          { slug: 'reference/api/aria-key-shortcuts-controller', frameworks: ['html'] },
        ],
      },
      {
        sidebarLabel: 'Error codes',
        frameworks: WEB,
        llmsDescription: 'Reference for codes thrown when Video.js 8 APIs are used with the Video.js 10 package.',
        contents: [
          { slug: 'reference/api/error-codes', sidebarLabel: 'Overview', frameworks: WEB },
          { slug: 'reference/api/vjs8-legacy-init', sidebarLabel: 'VJS8_LEGACY_INIT', frameworks: WEB },
          { slug: 'reference/api/vjs8-legacy-plugin', sidebarLabel: 'VJS8_LEGACY_PLUGIN', frameworks: WEB },
          { slug: 'reference/api/vjs8-legacy-component', sidebarLabel: 'VJS8_LEGACY_COMPONENT', frameworks: WEB },
          { slug: 'reference/api/vjs8-legacy-get-player', sidebarLabel: 'VJS8_LEGACY_GET_PLAYER', frameworks: WEB },
          { slug: 'reference/api/vjs8-legacy-options', sidebarLabel: 'VJS8_LEGACY_OPTIONS', frameworks: WEB },
        ],
      },
    ],
  },
  {
    sidebarLabel: 'Writing Style',
    frameworks: WEB,
    devOnly: true,
    llmsDescription: 'Guides for people writing this documentation site.',
    contents: [
      {
        sidebarLabel: 'Authoring',
        frameworks: WEB,
        contents: [
          { slug: 'writing-style/write-guides', sidebarLabel: 'Writing guides', frameworks: WEB },
          { slug: 'writing-style/write-references', sidebarLabel: 'Writing references', frameworks: WEB },
        ],
      },
    ],
  },
];
