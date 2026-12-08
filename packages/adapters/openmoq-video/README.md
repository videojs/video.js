# @videojs/openmoq-video

[OpenMOQ Playa](https://github.com/openmoq/moq-playa) playback adapter for Video.js. It plays a Media over QUIC (MOQT)
broadcast from a relay: CMAF tracks through a `<video>` and LOC tracks onto a `<canvas>` beside it. It exposes the
adapter, its props, and defaults; the HTML and React façades live in `@videojs/html` and `@videojs/react`.

```bash
pnpm add @videojs/html @videojs/openmoq-video
# or
pnpm add @videojs/react @videojs/openmoq-video
```

## Usage

```ts
import '@videojs/html/media/openmoq-video';

document.querySelector('openmoq-video')!.source = {
  url: 'https://relay.example.com/moq',
  namespace: 'live/stream',
};
```

```tsx
import { OpenMoqVideo } from '@videojs/react/media/openmoq-video';

<OpenMoqVideo source={{ url: 'https://relay.example.com/moq', namespace: 'live/stream' }} />;
```

A relay with a self-signed certificate also needs its SHA-256 hash as `certHash`.

Set `source`, not `src`: a stream is identified by its relay URL and its namespace. `src` (and the `src` attribute)
only replaces the relay URL of the current `source`, so on its own it loads nothing; development builds warn about it.

## Requirements

- The browser must support WebTransport.
- A Content Security Policy must allow the relay origin in `connect-src`.

## Status

The engine is pre-release, so `@openmoq/playa` is pinned to an exact version. The adapter cannot seek and has no
captions. Its exports are internal and may change without a major release.

## License

[Apache-2.0](../../../LICENSE)
