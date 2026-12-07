# @videojs/wistia-video

The Video.js playback adapter for Wistia. It owns the supported `@wistia/wistia-player` runtime and exposes
`WistiaAdapter` for low-level use.

## Installation

```bash
pnpm add @videojs/html @videojs/wistia-video
# or
pnpm add @videojs/react @videojs/wistia-video
```

## AI Quickstart

Using an AI coding agent? Install the [Video.js skill](https://github.com/videojs/skills) so it reads the docs that
match this package version before writing code. Then print installation instructions with this adapter selected:

```sh
npx @videojs/cli agents init --framework react --media wistia
npx @videojs/cli agents init --framework html --media wistia
```

## Usage

```ts
import '@videojs/html/media/wistia-video';
```

```tsx
import { WistiaVideo } from '@videojs/react/media/wistia-video';
```

## License

[Apache-2.0](../../../LICENSE)
