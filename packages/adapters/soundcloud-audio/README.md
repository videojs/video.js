# @videojs/soundcloud-audio

[SoundCloud Widget](https://developers.soundcloud.com/docs/api/html5-widget) playback adapter for Video.js. It plays
SoundCloud tracks and sets, public or private, and exposes the adapter, its props, and defaults; the HTML and React
façades live in `@videojs/html` and `@videojs/react`.

```bash
pnpm add @videojs/html @videojs/soundcloud-audio
# or
pnpm add @videojs/react @videojs/soundcloud-audio
```

## AI Quickstart

Using an AI coding agent? Install the [Video.js skill](https://github.com/videojs/skills) so it reads the docs that
match this package version before writing code. Then print installation instructions with this adapter selected:

```sh
npx @videojs/cli agents init --framework react --preset audio --media soundcloud
npx @videojs/cli agents init --framework html --preset audio --media soundcloud
```

## Usage

```ts
import '@videojs/html/media/soundcloud-audio';
```

```html
<soundcloud-audio src="https://soundcloud.com/forss/flickermood"></soundcloud-audio>
```

## License

[Apache-2.0](../../../LICENSE)
