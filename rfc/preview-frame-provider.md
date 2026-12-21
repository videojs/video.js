---
status: draft
---

# Preview frame provider

This RFC proposes how the time slider asks a provider for a preview frame at the previewed time, produced on demand, for sources that have no storyboard.

Code references point to [`5dda42376`](https://github.com/videojs/video.js/tree/5dda4237694d5c9c9205aadff75f1065b77d3cb9).

## Problem

Slider previews come from cues that exist before the hover. `Slider.Thumbnail` sets `time` from the slider's `pointerValue` (`packages/html/src/ui/slider/thumbnail.ts:23`), and `ThumbnailCore` picks the last cue at or before it (`packages/core/src/core/ui/thumbnail/core.ts:49-51`), each an image URL (`packages/core/src/core/ui/thumbnail/types.ts:8-15`). As the guide says, "the player doesn't extract frames from the video itself" (`site/src/content/docs/guides/thumbnails.mdx:110`).

That covers storyboards, whose images load on demand (`thumbnails.mdx:113`), and cues an app builds in memory since #9908. Video.js has no way to ask a media for a frame at the hovered time, which sources like these need:

- A secondary low-resolution `<video>`, which seeks to the previewed time, as #9427 asks.
- Media over QUIC, where every group starts with a keyframe that can be fetched and decoded alone.
- HLS I-frame playlists.

For these, nobody learns which time is wanted, so the only workaround is decoding every frame up front into blob URLs. This affects authors of media components and apps with such sources, and their viewers.

## Customer salience

- [#9427](https://github.com/videojs/video.js/issues/9427) asks for a preview from a secondary video, as Vidstack's `<media-slider-video>` did. It is open and unassigned, under the Vidstack parity epic #9417.
- [#9993](https://github.com/videojs/video.js/pull/9993), an open pull request by the author, adds a Media over QUIC media component. Its keyframes could map to preview frames; this RFC does not depend on it.
- Shaka Player's `getThumbnails(trackId, time)` resolves one thumbnail per time as a promise, with `startTime` and `duration`, or `null`.

Reach is narrow: one parity issue and one adapter, so the proposal stays experimental until two kinds of provider fit it.

## Goals and non-goals

Goals: a frame for the previewed time without a storyboard, bounded requests, no visible change without a provider, and HTML and React parity.

Non-goals:

- Replacing storyboards or the thumbnails track, which stay the cheaper path.
- Caching policy. Each provider knows what is cheap to keep.
- Painting the preview over the video while dragging and seeking on release (#9510, discussion #8607), which a later RFC could build on this contract.

## Options considered

Where an app's provider is registered:

1. **On the store (proposed).** The store reads the media capability, and an app registers a provider there, as it adds thumbnails tracks (`thumbnails.mdx:125-161`). Packaged skins add one part and no props.
2. **A prop on the slider or thumbnail.** #9908 moved app thumbnails off props because skins don't forward them (`packages/skins/src/components/sliders/time-slider.tsx:37-42`), and in HTML a function can't be an attribute.
3. **Media capability only.** Apps that own a secondary video or a frame API could not plug in.
4. **A `PlayerExtension` with `mediaOverride`.** The app would add the capability to the store's media facade (`packages/core/src/dom/extensions/extension.ts`). That contract is `@internal`, its design record (`internal/design/player/extensions.md`) is a draft, and registering or releasing an override re-attaches the store, which resets state.

Thumbnail parts are author-replaceable `<img>`s (`internal/decisions/ui/skin-images-are-authorable.md`), so a decoded frame needs one of:

- **A. A canvas part (proposed).** `Thumbnail.Canvas` in React and a slotted `<canvas>` part in HTML. Each frame costs one `drawImage`, and cross-origin frames draw too. The cost is a new part and extending the decided rule to an authorable canvas.
- **B. Blob URL conversion.** Each frame is encoded with `convertToBlob` into an object URL on the existing `<img>`. Every frame pays an encode and a decode, URLs need revoking, and frames that are not origin-clean, such as from a cross-origin `<video>` without CORS, throw `SecurityError` ([WebCodecs §9.4.2](https://www.w3.org/TR/webcodecs/), [HTML canvas](https://html.spec.whatwg.org/multipage/canvas.html)).

## Proposal

Option 1, with rendering option A.

### Contract

One capability and its guard join the others in `packages/media/src/core/types.ts` and `predicate.ts`. The frame is structural, so the contract stays DOM-free (`internal/design/media/architecture.md:17-18`):

```ts
interface MediaPreviewImage { close(): void }

interface MediaPreviewFrame {
  image: MediaPreviewImage | null;
  startTime: number;
  endTime?: number;
}

interface MediaPreviewFrameCapability {
  readonly previewFrameAvailable: boolean;
  getPreviewFrame(time: number, options: { signal: AbortSignal }): Promise<MediaPreviewFrame | null>;
  getPreviewFrameRange?(time: number): { startTime: number; endTime: number } | null;
}
```

`ImageBitmap` and `VideoFrame` satisfy `MediaPreviewImage`, narrowed to `CanvasImageSource` for drawing. `isMediaPreviewFrameCapable` checks that `getPreviewFrame` is a function. Following `streamType` and `streamtypechange`, `MediaPreviewFrameEvents` declares `previewframeavailablechange` and `previewframeschange`, fired when earlier results may be stale, such as when the newest live group gets its end. An app provider has the same methods only. URL frames are left out, since cues serve them today.

Results:

- **`null` means this source has no frame;** the preview is hidden when no later source has one.
- **Negative results can carry a range.** `image: null` with `startTime` and `endTime` says this source has nothing in that range.
- **A missing `endTime`** makes the result valid for this request only. **`endTime: Infinity`** is open-ended, valid until the next `previewframeschange`.
- **Pending is loading, a rejection is the error state**, and an `AbortError` is ignored.

### Request rules

The slider asks while the preview is visible, `pointing || focusVisible`, the skin's own condition (`packages/skins/src/styles/sliders/slider.styles.ts:110-111`). `pointing` covers hover, press, drag and touch. A new `focusVisible` slider input is set from `matches(':focus-visible')` on focus and cleared on blur, since `focused` stays true after a click focuses the thumb (`packages/core/src/dom/ui/slider/slider.ts:216-220, 359-360`, `packages/core/src/core/ui/slider/core.ts:131`). Keyboard steps move `pointerPercent` (`slider.ts:349-353`), so a provider follows arrow keys as a storyboard does.

- **At most one request in flight.** A newer wanted time replaces the queued one, not the running one.
- **Abort only when the preview ends:** the preview stops being visible, unmount, a source change, a change of the registered provider, or availability turning `unavailable`. A pointer move doesn't abort.
- **Ranges suppress requests.** Only the range of the frame on screen and cached negative ranges do, since frames are closed after drawing. The optional, synchronous `getPreviewFrameRange(time)` lets the slider skip a request whose range matches the frame on screen or in flight. Cached ranges are discarded on `previewframeschange`, `invalidate()`, a provider change and a source change.
- **Only seekable times.** Times outside `seekable` are hidden without a request, which covers DVR windows, and a frame on screen is hidden when `seekable` no longer includes it.

Press, drag and keyboard steps each commit a seek since #9510 (`changeThrottle` 100 ms), so requests overlap with seeks; a provider sharing a connection with playback, such as a Media over QUIC one, may see contention.

### Store

An opt-in `features.previewFrame` exposes `previewFrameAvailability`, resynced on `loadstart`, `loadedmetadata`, `emptied` and `previewframeavailablechange` as picture-in-picture does (`packages/core/src/dom/store/features/pip.ts:53-68`). It is `available` with an app provider or a capable media whose `previewFrameAvailable` is true, `unavailable` when that member is false, and `unsupported` otherwise. `CustomMediaElement` already forwards adapter members (`packages/media/src/dom/custom-media-element/custom-media-element.ts:212-276`).

`registerPreviewFrameProvider(provider)` fills a single slot and returns a handle with `remove()` and `invalidate()`, like `PlayerExtensionCoordinator.register` (`packages/core/src/dom/extensions/coordinator.ts:64-79`). The last registration wins; `remove()` on the current registration leaves none, and on a replaced one does nothing. App tracks are first-wins because an app may add several; a provider is one function, and an app that swaps it expects the new one to apply. React gets `useRegisterPreviewFrameProvider(provider)`, keyed on the provider's identity, so callers keep it stable as with `useCreateTextTrack`. The store action `getPreviewFrame(time, { signal, source })` calls the app provider or the media, as `requestPictureInPicture` routes to the media.

### Precedence

1. Thumbnails as main resolves them: the `thumbnails` prop, or the store's single `thumbnailsTrack`, which is the media's track or else the app's (`packages/core/src/dom/store/features/text-track.ts:93-96, 495-506, 514`).
2. The app provider.
3. The media capability.

Thumbnails cover a time as today: a cue lookup ignores `endTime` (`core.ts:49-50`), so a storyboard covers every time from its first cue, and a set HTML `thumbnails` prop covers every time (`packages/html/src/ui/thumbnail/element.ts:163-172`). React's non-empty check (`packages/react/src/ui/thumbnail/root.tsx:72-78`) is a separate alignment.

The thumbnail runs the chain, calling the store action with `source: 'app'` and then `source: 'media'`. A provider's `null`, or a negative range, falls through to the next provider; a rejection shows the error state and stops the chain. Negative ranges are cached per source, so falling through costs an extra request only on the first visit to a range.

### Rendering and frame ownership

`Thumbnail.Canvas` draws the current provider frame; the `<img>` keeps cue images. The packaged skins always render it next to the `<img>`, hidden through a state data attribute while no provider frame is on screen, as `PiPButton` uses `data-availability` (`packages/core/src/core/ui/pip-button/core.ts:76-81`, `data.ts:9`). When a custom layout supplies only an `<img>`, the thumbnail falls back to option B, revoking each object URL on replacement; a frame that is not origin-clean shows hidden there.

A provider returns a frame the slider may close, and the slider owns it. It closes a `VideoFrame` right after drawing or encoding it, keeps an `ImageBitmap` only while a redraw may need it, and closes frames that resolve after an abort, on unmount and on a source change. A caching provider keeps an `ImageBitmap` or the encoded chunk, never a `VideoFrame`, which holds decoder resources, and hands over a copy made with `createImageBitmap(bitmap)`; a decoder can stall while its frames stay open ([§4.5, §9.1.2](https://www.w3.org/TR/webcodecs/)).

## Compatibility and rollout

All additions are new exports. The packaged skins add `Thumbnail.Canvas`, hidden without a provider, so players without one see no change.

New exports are `@experimental` and the feature stays out of the presets until promotion. Promotion needs two providers in this repository of different kinds, such as a secondary video, which would close #9427, and a keyframe source.

## Open questions

- **Media storyboard over an app provider.** For #9427's secondary video on a stream with a storyboard, the media's track wins. If #9757 lands, should the app provider move ahead of it too?
- **Canvas authoring.** Is a canvas part an acceptable extension of the authorable-images rule, or should option B be the only path?
- **Naming.** `getPreviewFrame`, `previewFrameAvailable`, `MediaPreviewFrameCapability` and `registerPreviewFrameProvider`, against the `addTextTrack` and `useCreateTextTrack` precedents.

## Success measures

- With a provider and no storyboard, pointer, touch and keyboard previews show frames in HTML and React, with loading, error and hidden states.
- A test provider never sees two requests in flight, nor one inside the on-screen range, a cached negative range or outside `seekable`.
- A counting provider sees every frame closed.
- A cross-origin secondary `<video>` without CORS shows frames through the canvas and stays hidden, not in error, in the `<img>` fallback.
- A storyboard, or no provider, behaves as today.

## Final decision

To be completed after review.

---

An AI coding agent helped draft this RFC.
