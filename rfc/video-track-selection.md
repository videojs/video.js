---
status: draft
---

# Video track selection

This RFC proposes how Video.js 10 lets viewers choose between distinct video streams of one source, such as camera angles, alternate views or program feeds, mirroring audio track selection from the media contract to the skins.

It develops the scope the author proposed on [#9316](https://github.com/videojs/video.js/issues/9316) (comment of 2026-12-15), and departs from it in two ways: the store has no separate field for the selected track, and the packaged skins get the menu only at promotion. Code references point to `4556703ab`.

## Problem

The media layer already models video tracks: `videoTracks` lists them, each has a `selected` flag, and `videoRenditions` lists the renditions of the selected track (`packages/media/src/core/types.ts`). `VideoTrackLike` and `VideoTrackListLike` are already stable; only `MediaVideoTrackCapability`, which adds `addVideoTrack` and `removeVideoTrack`, is `@experimental`.

Nothing above the media layer uses that model. Audio tracks have store state, a radio group and a skin menu; video tracks have none. An engine that exposes several video tracks cannot let viewers pick one, and controls cannot tell which track is playing. This affects authors of media components whose sources carry several video streams, and their viewers.

## Customer salience

- [media-chrome#1056](https://github.com/muxinc/media-chrome/issues/1056) (January 2025), from a team whose WebCodecs player implements `videoTracks`, asked for a video track menu. It was migrated here as #9316.
- [#9993](https://github.com/videojs/video.js/pull/9993), an open pull request by the author, adds a Media over QUIC media component. Its catalogs can describe several views of one program, and each view could map to a video track with its own renditions. This RFC does not depend on #9993.
- SPF's HLS adapter plans "one track (selection set) per angle".

Reach is narrow: neither issue has reactions. The hls.js, dash.js, Shaka and SPF adapters each create a single `main` track. For a source with several views, Shaka lists the other views as extra qualities of that track, and dash.js exposes only the active view. That is why the proposal ships as an opt-in, experimental feature first.

## Goals and non-goals

Goals: state and UI that mirror audio tracks, a defined engine contract, no visible change with fewer than two video tracks, and deliberate stability levels.

Non-goals:

- Showing several videos at once, or format-specific grouping in the public API.
- Coupling audio to video selection, or a pending switch state (see Open questions).
- Engine work to expose alternate video as separate tracks.
- Casting. While casting, the menu shows the local tracks and a choice has no effect on the receiver, a known limitation shared with audio ([#9669](https://github.com/videojs/video.js/issues/9669)).
- React Native, which can reuse the store state later.

Here a **video track** is a distinct stream and a **rendition** is one quality level of the selected track.

## Options considered

1. **Mirror audio tracks (proposed).** Store state, a radio group and a skin menu modeled on audio, over the existing `videoTracks` contract. Highly reversible while experimental, since nothing enters the presets.
2. **One generic track menu.** Audio uses `enabled` and video `selected`, and it would tie the stable audio menu to an experimental one.
3. **Tracks grouped in the quality menu.** `videoRenditions` means the selected track's renditions ([media-ui-extensions 0011](https://github.com/video-dev/media-ui-extensions/blob/3a40dbf3209884fa28f910ec59351b889ff4483f/proposals/0011-renditions-list.md)), and viewers would confuse stream and quality.
4. **A dedicated views API.** It duplicates the HTML model.
5. **UI left to each engine.** Every engine rebuilds the control, invisible to the store.

For the packaged skins during the experimental stage:

- **A. Packaged menus change at promotion (proposed).** Default players get no warning and no hidden control. The cost: adding a skin's source doesn't bring the menu, because no packaged settings menu composes it yet. React users install `VideoTrackMenu` into their copied settings menu; HTML users add the radio group markup and import its definition. The feature page shows both.
- **B. Menu wired in from the start.** Every default player warns in development and bundles a hidden control.
- **C. Option B without the warning.** A new internal flag for a temporary stage.

## Proposal

Option 1, with skin option A.

### Media contract

The media layer keeps the HTML semantics: at most one selected track, and `change` when the selection changes. The media package misses `change` when the selected track is deselected and when the only track is selected; both are fixed first.

Engines follow these rules:

- **Own writes are not choices.** Adapters reselect their track on every rebuild, so an engine acts on `change` only when the selected track differs from the one it plays.
- **Switches reach renditions through add and remove events.** A switch fires `removerendition` and `addrendition`, never rendition `change`, which adapters treat as a quality pick. The maintainer review of [#9997](https://github.com/videojs/video.js/pull/9997) asks for this; #9997 fixes [#9975](https://github.com/videojs/video.js/issues/9975), the stale rendition list after a switch, and is a prerequisite.
- **Refused switches.** `selected` follows the viewer at once and the engine applies the latest choice. On a refused or failed switch it reselects the playing track, but only if the refused track is still the selected one.
- **Track data.** The default stream has `kind` `main`, others `alternative` unless the source gives a role such as `sign`. `label` comes only from the source, so translated fallbacks apply otherwise. Ids stay the same while the source is loaded.
- **New sources.** A media fires `loadstart` for a new source before adding its tracks.
- **Quality per track.** An engine adopting a track applies its selected rendition, or automatic selection if none.

**Native tracks.** A plain `<video>` goes straight to the store, so where the browser implements `videoTracks` (WebKit), the feature lists and switches native tracks. They have no renditions and may have no label or kind. `selectVideoTrack` selects the target, then clears the others, so exactly one stays selected even though WebKit doesn't deselect others. Adapters that hand playback to the browser still expose no list.

### Store

An opt-in `features.videoTrack` adds a `videoTrackList` of plain entries (`id`, `number`, `kind`, `label`, `language`, `selected`) and `selectVideoTrack(id)`. As with audio, the selected track is the entry with `selected` set, and no track objects are exposed. It stays out of the presets until promotion.

It mirrors audio, except:

- **Ids.** A track's id is its engine `id`; a track without one gets an assigned id that cannot collide with engine ids. Ids hold while the source is loaded, even when an earlier track is removed.
- **Numbers.** The store owns `track.number`, given in order of first appearance and reset on `loadstart`, so every control names a track the same way.

### UI

A video track radio group mirrors audio, with HTML and React bindings, hidden with fewer than two tracks. It lists tracks of every kind, so sign-language video stays reachable.

Naming differs, because language seldom tells streams apart and kinds like `alternative` mean nothing to viewers:

- The menu label is "Video". An option shows the track's label; an unlabelled `sign`, `commentary`, `captions` or `subtitles` track shows its translated kind; any other shows "Track" and its `track.number`.
- The trigger reads "Video Track 1", not "Video Video 1"; translations avoid the repeated word too (German audio is "Audiospur"). `formatTrack(track)` keeps the audio signature and can read `track.number`.
- **Stable names.** Numbers hold while the source is loaded, so options are not renamed while the menu is open.
- **Distinct names.** Options that would share a name add their stable number to the visible label too, not only the accessible name.

### Skins

`VideoTrackMenu` sits next to `AudioTrackMenu`, with a new icon per theme, and at promotion joins every settings menu that has an audio menu.

### Rollout and stability

**Experimental stage.** New exports are `@experimental`, on `stability: unstable` reference pages. The predicate stays `@internal`, so `MediaVideoTrackCapability` does not become stable by reference. The element is registered only by its own definition entry.

**Promotion.** The feature is promoted once an adaptive engine in this repository exposes several video tracks, each with its own renditions, and viewers can switch between them, without a change to the shape. Native tracks alone don't count, because they don't exercise the rendition contract. The dash.js adapter is a likely candidate. At promotion the feature joins the video and live video presets, as [#9798](https://github.com/videojs/video.js/pull/9798) did for audio, the pages drop `stability: unstable`, and the menu joins the packaged skins. Promoting `MediaVideoTrackCapability` is a separate decision.

## Compatibility and migration

All additions are new exports. After the media fix, `videoTracks` fires `change` on every adapter rebuild. No built-in code listens; outside code should follow the "own writes" rule.

Ids hold within one source only. A selection saved across sources should match tracks by kind, language and label.

## Open questions

- **Coupled audio.** Is it enough that audio state resyncs from `addtrack` and `removetrack` when a video switch changes the audio tracks?
- **Pending and refused switches.** Should the store expose a pending state, and should a refused switch be announced?
- **Quality across switches.** Keep each track's quality choice, or reset to "Auto"?
- **Promoting `MediaVideoTrackCapability`.** When should it lose `@experimental`?

## Success measures

- A two-track test page switches from the skin menu by mouse, keyboard, NVDA on Firefox and VoiceOver on Safari, covering focus return, a track added or removed while the menu is open, the count dropping to one, and duplicate labels. The open-menu cases fail for audio today ([#10027](https://github.com/videojs/video.js/issues/10027)), so that fix is a prerequisite.
- After a switch, the quality menu lists only the new track's renditions, and an adapter rebuild changes no selection.
- One video track, or no feature, shows and logs nothing new.
- `pnpm -F site check:api-stability` passes.
- The promotion trigger is met.

## Final decision

To be completed after review.

---

An AI coding agent helped draft this RFC.
