# Live HLS playlist fixtures

Real media-playlist snapshots captured from public Mux live test streams, used
by `parse-media-playlist.test.ts` to exercise carry-forward, container
detection, and `EXT-X-PROGRAM-DATE-TIME` handling against actual server output
(not just synthetic playlists).

URLs are **sanitized**: signed query strings (`signature`, `expires`, `skid`,
`cdn`, …) are stripped and absolute chunk URLs collapsed to bare filenames, so
no playback tokens live in the repo. Segments resolve against the test's shell
`url`. Tags (`EXTINF`, `PROGRAM-DATE-TIME`, `MEDIA-SEQUENCE`, `EXT-X-MAP`,
`EXT-X-PART`, …) are preserved verbatim.

| Fixture | Source profile | Captured | Notes |
|---|---|---|---|
| `live-ts-video-{1,2,3}.m3u8` | MPEG-TS, HLS v3, non-LL | 2026-06-15 | Three consecutive reloads, media-seq 85→86→88 — a **non-uniform window slide** (gap of 2), which the synthetic carry-forward tests don't cover. |
| `live-cmaf-video.m3u8` | CMAF/fMP4, HLS v7, LL-HLS | 2026-06-15 | `EXT-X-MAP`, `EXT-X-PART`/`PRELOAD-HINT`/`SERVER-CONTROL` (ignored by the parser today), PDT per segment. media-seq 81. |
| `live-cmaf-audio.m3u8` | CMAF/fMP4 demuxed audio | 2026-06-15 | The audio rendition paired with `live-cmaf-video`. media-seq 82 (offset +1 from video) — same segment number shares a PDT across tracks, the cross-track sync anchor. |
| `reconnect-ts-video.m3u8` | MPEG-TS VOD recording of a live stream | 2026-12-07 | Standard-latency encoder reconnect, no slate, 23 s outage. `EXT-X-DISCONTINUITY` before segment 19, whose PDT jumps 23.322 s while the media timestamps run on. Tests replay it as sliding live windows. |
| `reconnect-cmaf-{video,audio}.m3u8` | CMAF/fMP4 VOD recording, demuxed audio | 2026-12-07 | Same reconnect shape, 27 s outage: the PDT jumps 26.62 s before segment 19. Video and audio share segment numbers and PDTs. |

Source streams (live test assets — ephemeral, may not resolve later):

- TS: `https://stream.mux.com/00iwuqnq2leM4ZREDQxLUtH00y86bk6scDbc2yj9YmP00w.m3u8`
- CMAF/LL-HLS: `https://stream.mux.com/1DRguGQyA2K2TIelbV7rU7uePlZXHyYWR1LEMC8iTC4.m3u8`

Reconnect recordings (VOD assets, stable):

- TS, 23 s outage: `https://stream.mux.com/qAV01Zn27UnA02Zmbfrw01UCdxIYc6zaOfUCCXfPSXiacI.m3u8`
- CMAF with demuxed audio, 27 s outage: `https://stream.mux.com/JxJ2p00kftX01W02toU01w77V9RrZ4ThbvZUhMmHcdaezmA.m3u8`

To refresh: fetch a rendition playlist a few times ~5s apart, then sanitize with
`perl -0pe 's/\?[^"\s\n]*//g; s{https?://[^"\s]*/}{}g; s{URI="/[^"]*/}{URI="}g'`.
