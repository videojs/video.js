#!/usr/bin/env bash
# Demo encoder for /spf-mux-demo/: pushes a test feed to a standard-latency,
# no-slate Mux live stream, the one behind the page's "Standard live (MPEG-TS)"
# and "DVR" entries.
#
#   MUX_STREAM_KEY=<key> apps/sandbox/scripts/live/mux-live.sh
#
# Keys while it runs:
#   Enter   drop the encoder connection; Enter again reconnects. Reconnecting
#           inside the stream's reconnect window keeps the same recording and
#           makes Mux insert EXT-X-DISCONTINUITY at the splice.
#   Ctrl-C  stop.
#
# Environment:
#   MUX_STREAM_KEY        required; from the Mux dashboard. Never commit it.
#   MUX_STREAM_ID         your own live stream instead of the default one.
#   MUX_LIVE_PLAYBACK_ID  that stream's public playback ID, for the printed links.
#   MUX_TOKEN_ID/SECRET   optional API access token: looks up the live playback ID
#                         when it isn't given, and the DVR recording's playback ID.
#   DEMO_URL              where the demo page is served.
set -euo pipefail

DEFAULT_STREAM_ID='xgx74JdnTqoE3YCORj9uNSFvMSbjLMucSKTtLLddpsE'
STREAM_ID="${MUX_STREAM_ID:-$DEFAULT_STREAM_ID}"
API='https://api.mux.com/video/v1'
DEMO_URL="${DEMO_URL:-http://localhost:5173/spf-mux-demo/}"

key="${MUX_STREAM_KEY:-}"
if [ -z "$key" ]; then
  echo "Set MUX_STREAM_KEY (live stream $STREAM_ID in the Mux dashboard)." >&2
  exit 1
fi

log="${TMPDIR:-/tmp}/mux-live-ffmpeg.log"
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

has_token() {
  [ -n "${MUX_TOKEN_ID:-}" ] && [ -n "${MUX_TOKEN_SECRET:-}" ]
}

mux_api() {
  curl -fsS -u "$MUX_TOKEN_ID:$MUX_TOKEN_SECRET" "$API/$1"
}

# The page plays the default stream unless told otherwise, so a link to your own
# stream carries its playback ID.
live_param=''
if [ "$STREAM_ID" != "$DEFAULT_STREAM_ID" ]; then
  live_playback="${MUX_LIVE_PLAYBACK_ID:-}"
  if [ -z "$live_playback" ] && has_token; then
    live_playback=$(mux_api "live-streams/$STREAM_ID" | jq -r '[.data.playback_ids[] | select(.policy == "public")][0].id // empty')
  fi
  if [ -z "$live_playback" ]; then
    echo "Set MUX_LIVE_PLAYBACK_ID (or MUX_TOKEN_ID/SECRET) for stream $STREAM_ID;" >&2
    echo "otherwise paste its playback ID into the page's Live playback ID field." >&2
  else
    live_param="liveTs=$live_playback&"
  fi
fi

print_dvr_url() {
  has_token || return 0

  local asset='' playback=''
  for _ in $(seq 1 30); do
    asset=$(mux_api "live-streams/$STREAM_ID" | jq -r '.data.active_asset_id // empty')
    [ -n "$asset" ] && break
    sleep 2
  done
  if [ -z "$asset" ]; then
    echo "  (stream not active yet; no recording to point DVR at)"
    return 0
  fi

  playback=$(mux_api "assets/$asset" | jq -r '.data.playback_ids[0].id // empty')
  echo "  DVR playback ID: $playback"
  echo "  open: ${DEMO_URL}?${live_param}dvr=$playback#dvr"
}

echo "Live (TS):  ${DEMO_URL}${live_param:+?${live_param%&}}#live-ts"
start_encoder
print_dvr_url &

while true; do
  read -r -p "Enter = drop the connection " _ || exit 0
  stop_encoder
  echo "■ dropped at $(date +%H:%M:%S). Reconnect inside the reconnect window (60s on the default stream) to splice the same recording."
  read -r -p "Enter = reconnect " _ || exit 0
  start_encoder
done
