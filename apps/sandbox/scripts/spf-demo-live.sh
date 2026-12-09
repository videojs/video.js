#!/usr/bin/env bash
# Demo encoder for /spf-mux-demo/: pushes a test feed to the standard-latency,
# no-slate Mux live stream behind the page's "Standard live (MPEG-TS)" and
# "DVR" entries.
#
#   MUX_STREAM_KEY=<key> apps/sandbox/scripts/spf-demo-live.sh
#
# Keys while it runs:
#   Enter   drop the encoder connection; Enter again reconnects. Reconnecting
#           inside the stream's 60s reconnect window keeps the same recording
#           and makes Mux insert EXT-X-DISCONTINUITY at the splice.
#   Ctrl-C  stop.
#
# The stream key is in the Mux dashboard (live stream
# xgx74JdnTqoE3YCORj9uNSFvMSbjLMucSKTtLLddpsE, passthrough
# spf-discontinuity-probe-noslate). Never commit it.
#
# With MUX_TOKEN_ID and MUX_TOKEN_SECRET also set, the script looks up the
# recording asset once the stream goes active and prints the demo URL with the
# DVR playback ID filled in. Without them, copy the recording's playback ID from
# the dashboard into the page's DVR field.
set -euo pipefail

STREAM_ID='xgx74JdnTqoE3YCORj9uNSFvMSbjLMucSKTtLLddpsE'
DEMO_URL="${DEMO_URL:-http://localhost:5173/spf-mux-demo/}"

key="${MUX_STREAM_KEY:-}"
if [ -z "$key" ]; then
  echo "Set MUX_STREAM_KEY (live stream $STREAM_ID in the Mux dashboard)." >&2
  exit 1
fi

log="${TMPDIR:-/tmp}/spf-demo-live-ffmpeg.log"
ffmpeg_pid=''

start_encoder() {
  # -nostdin keeps ffmpeg off the terminal so Enter reaches this script. The
  # clock overlay makes the reconnect (and any time jump) visible on screen.
  ffmpeg -nostdin -hide_banner -loglevel warning -re \
    -f lavfi -i "testsrc2=size=1280x720:rate=30,drawtext=text='%{localtime\\:%H\\\\\\:%M\\\\\\:%S}':fontsize=96:fontcolor=white:box=1:boxcolor=black@0.6:x=(w-tw)/2:y=h-th-60" \
    -f lavfi -i "sine=frequency=440:sample_rate=48000" \
    -c:v libx264 -preset veryfast -tune zerolatency -g 60 -keyint_min 60 \
    -b:v 3000k -pix_fmt yuv420p \
    -c:a aac -b:a 128k -ar 48000 \
    -f flv "rtmps://global-live.mux.com:443/app/$key" >>"$log" 2>&1 &
  ffmpeg_pid=$!
  echo "▶ encoder connected (pid $ffmpeg_pid, log $log)"
}

# SIGKILL, not SIGTERM: ffmpeg can block on the RTMPS write and ignore a polite stop,
# and an abrupt close is what a real encoder drop looks like to Mux anyway.
stop_encoder() {
  if [ -n "$ffmpeg_pid" ] && kill -0 "$ffmpeg_pid" 2>/dev/null; then
    kill -KILL "$ffmpeg_pid" 2>/dev/null || true
    wait "$ffmpeg_pid" 2>/dev/null || true
  fi
  ffmpeg_pid=''
}

trap 'exit 0' INT TERM
trap 'stop_encoder; echo; echo "stopped"' EXIT

print_dvr_url() {
  [ -n "${MUX_TOKEN_ID:-}" ] && [ -n "${MUX_TOKEN_SECRET:-}" ] || return 0

  local api='https://api.mux.com/video/v1' asset='' playback=''
  for _ in $(seq 1 30); do
    asset=$(curl -fsS -u "$MUX_TOKEN_ID:$MUX_TOKEN_SECRET" "$api/live-streams/$STREAM_ID" | jq -r '.data.active_asset_id // empty')
    [ -n "$asset" ] && break
    sleep 2
  done
  if [ -z "$asset" ]; then
    echo "  (stream not active yet; no recording to point DVR at)"
    return 0
  fi

  playback=$(curl -fsS -u "$MUX_TOKEN_ID:$MUX_TOKEN_SECRET" "$api/assets/$asset" | jq -r '.data.playback_ids[0].id // empty')
  echo "  DVR playback ID: $playback"
  echo "  open: ${DEMO_URL}?dvr=$playback#dvr"
}

echo "Live (TS):  ${DEMO_URL}#live-ts"
start_encoder
print_dvr_url &

while true; do
  read -r -p "Enter = drop the connection " _ || exit 0
  stop_encoder
  echo "■ dropped at $(date +%H:%M:%S). Reconnect within 60s to splice the same recording."
  read -r -p "Enter = reconnect " _ || exit 0
  start_encoder
done
