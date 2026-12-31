# @videojs/fcast

Send URL-based media to an [FCast v4](https://docs.fcast.org/protocol/v4/) receiver from a Video.js 10 player. The extension is experimental.

## Try it locally

The [standalone bridge demo](../../../apps/sandbox/fcast-bridge) uses the official .NET sender SDK. With workspace dependencies and the .NET 10 SDK or newer installed, run these commands from the repository root.

```sh
pnpm exec vp run @videojs/html#build
pnpm exec vp build apps/sandbox/fcast-bridge
dotnet run --project apps/sandbox/fcast-bridge
```

Open <http://127.0.0.1:4178/>. Start playback, press Cast, and choose a receiver. Press Cast again to stop. If you cast while paused, press Play to start the receiver. The receiver must be able to fetch the media URL.

The demo accepts same-origin WebSocket connections on loopback. It discovers FCast receivers advertising v4 and a public-key fingerprint over mDNS. Use discovery only on a trusted network. To pin a known receiver directly, set `FCAST_IPV4` and `FCAST_FP` before launching the bridge. Use its IPv4 address and the base64 SHA-256 SPKI fingerprint from its trusted connection details. Manual mode uses port 46899 and skips discovery.

## Integrate a sender

Install `@videojs/fcast` alongside `@videojs/html` or `@videojs/react`. Use one remote playback extension per player. The existing Cast button opens the sender's picker across browsers.

```html
<video-player>
  <video-skin>
    <video src="https://example.com/movie.mp4"></video>
  </video-skin>
  <fcast-extension></fcast-extension>
</video-player>
```

```ts
import '@videojs/html/extensions/fcast';

document.querySelector('fcast-extension')!.sender = sender;
```

```tsx
import { FCast } from '@videojs/react/extensions/fcast';

<VideoPlayer>
  <VideoSkin>
    <Video src="https://example.com/movie.mp4" />
  </VideoSkin>
  <FCast sender={sender} />
</VideoPlayer>
```

Supply an application-owned [FCastSender](src/sender.ts). Browsers cannot upgrade raw TCP to pinned TLS. The [demo client](../../../apps/sandbox/fcast-bridge/main.ts) uses a local [native host](../../../apps/sandbox/fcast-bridge/Program.cs) for that work. No host runs inside the published player.

Set `src` for embeds or browser-only URLs and `contentType` (HTML `content-type`) for extensionless URLs. The receiver gets the media URL, including its query string, so use a URL you intend to share. Playback, position, rate, volume and mute follow receiver updates. A zero volume represents mute. Listen for `fcasterror` on the media for asynchronous failures. The application owns sender discovery and disposal.
