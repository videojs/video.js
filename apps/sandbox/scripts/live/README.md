# Live test streams

Tools for exercising live playback in the sandbox. Both run ffmpeg's test
pattern on your machine, so they need `ffmpeg` on `PATH`. `mux-live.sh` pushes to
Mux, so any copy of the page can play it, local or deployed; `local-live.sh`
serves from localhost. Without them, the always-on LL-HLS stream (`hls-live`) and
the recorded reconnects (`hls-reconnect-*`) cover live and discontinuities.

## Mux live stream — `mux-live.sh`

Drives the "Standard live (MPEG-TS)" and "DVR" entries on `/spf-mux-demo/`. It
pushes to an existing standard-latency, no-slate Mux live stream, so playback is
MPEG-TS and an encoder reconnect inside the 60s reconnect window produces
`EXT-X-DISCONTINUITY`.

One-time setup: copy `.env.example` to `.env` here (gitignored) and fill in the
stream key from the Mux dashboard (the stream ID is in the script). An API
access token there too lets the script find the DVR recording, and `DEMO_URL`
picks the page the link points at (a PR's sandbox preview, say; empty means local dev).

```sh
pnpm -F @videojs/sandbox live:mux            # links to DEMO_URL
pnpm -F @videojs/sandbox live:mux --local    # links to the local dev server
```

It connects the encoder, waits until Mux is serving the stream, and prints a
link to "Standard live" with the DVR recording already filled in.

- **Enter** drops the encoder connection; **Enter** again reconnects.
- **Ctrl-C** stops it.
- Each broadcast records to a new asset, the DVR source (an EVENT playlist that
  grows from the start). Without an access token, copy its playback ID from the
  dashboard into the page's DVR field.

### Your own stream

The default stream's key is only in Mux's account. To use your own, create a
live stream with `latency_mode: "standard"`, no reconnect slate, a public
playback ID, and a `reconnect_window` (60s matches the default), on the plus or
basic tier so Mux serves MPEG-TS. Put its key in `.env`, then:

```sh
MUX_STREAM_ID=<stream id> MUX_LIVE_PLAYBACK_ID=<playback id> pnpm -F @videojs/sandbox live:mux
```

The printed links carry `?liveTs=<playback id>`, which the page remembers. The
sidebar's Live playback ID field sets it too; clearing it goes back to the
default stream.

While nobody is pushing, the stream's playlist answers 412 and the demo page
says the stream is idle instead of trying to play it.

## Local source (no Mux, no creds)

For a sliding-window live source without a Mux account, `local-live.sh` uses
ffmpeg's own HLS muxer to write **demuxed CMAF/fMP4** (master + audio group +
fMP4 init/segments) to a temp dir, served with CORS and **no caching**:

```sh
./local-live.sh                # serves http://localhost:5399/master.m3u8
# then open the sandbox at that src (start `pnpm dev` first):
open "http://localhost:5173/spf-mux-demo/?src=http://localhost:5399/master.m3u8&live#byo"
```

The no-cache part is load-bearing (`http-server -c-1`): a live playlist served
with a positive `max-age` makes reloads return a stale media-sequence, so the
client's window never advances and playback stalls — a server misconfiguration,
not a player bug. Mux gets this right; a plain static file server does not by
default. (This doesn't model DVR/EVENT or Mux's MPEG-TS packaging; use `mux-live.sh`
for those.)

Two things the script corrects in ffmpeg's output, both explained inline in
`local-live.sh`: `-maxrate` is set so `BANDWIDTH` reflects the video (pure CRF
leaves it advertising only the audio bitrate), and the served `master.m3u8` is
republished from ffmpeg's own `ffmpeg-master.m3u8` with `AVERAGE-BANDWIDTH` set
equal to `BANDWIDTH` — ffmpeg emits uninitialized memory there on the live path,
and equal is what Mux emits, so the fixture matches the real source's shape.
