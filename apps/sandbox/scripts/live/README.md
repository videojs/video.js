# Live test streams

Local-only tools for exercising live playback in the sandbox. Both push ffmpeg's
test pattern, so they need `ffmpeg` on `PATH` and a running `pnpm dev`.
Deployed sandboxes can't run them: there, the always-on LL-HLS stream (`hls-live`)
and the recorded reconnects (`hls-reconnect-*`) cover live and discontinuities.

## Mux live stream — `mux-live.sh`

Drives the "Standard live (MPEG-TS)" and "DVR" entries on `/spf-mux-demo/`. It
pushes to an existing standard-latency, no-slate Mux live stream, so playback is
MPEG-TS and an encoder reconnect inside the 60s reconnect window produces
`EXT-X-DISCONTINUITY`.

```sh
MUX_STREAM_KEY=<key> apps/sandbox/scripts/live/mux-live.sh
```

- **Enter** drops the encoder connection; **Enter** again reconnects.
- **Ctrl-C** stops it.
- The stream key comes from the Mux dashboard (the stream ID is in the script).
  Pass it through the environment and never commit it.
- Each broadcast records to a new asset, which is the DVR source (an EVENT
  playlist that grows from the start). With `MUX_TOKEN_ID`/`MUX_TOKEN_SECRET`
  set, the script prints a demo URL with that playback ID filled in; otherwise
  copy it from the dashboard into the page's DVR field.

### Your own stream

The default stream's key is only in Mux's account. To use your own, create a
live stream with `latency_mode: "standard"`, no reconnect slate, a public
playback ID, and a `reconnect_window` (60s matches the default), on the plus or
basic tier so Mux serves MPEG-TS. Then:

```sh
MUX_STREAM_KEY=<key> MUX_STREAM_ID=<stream id> MUX_LIVE_PLAYBACK_ID=<playback id> \
  apps/sandbox/scripts/live/mux-live.sh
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
