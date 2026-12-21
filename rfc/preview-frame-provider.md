---
status: draft
---

# Preview frame provider

This RFC proposes how the time slider asks a provider for a preview frame at the previewed time, produced on demand, for sources that have no storyboard.

Code references point to [`5dda42376`](https://github.com/videojs/video.js/tree/5dda4237694d5c9c9205aadff75f1065b77d3cb9). `v10#n` links point to the archived [videojs/v10](https://github.com/videojs/v10) repository.

## Problem

Slider previews come from cues that exist before the hover. `Slider.Thumbnail` sets `time` from the slider's `pointerValue` (`packages/html/src/ui/slider/thumbnail.ts:23`), and `ThumbnailCore` picks the last cue at or before it (`packages/core/src/core/ui/thumbnail/core.ts:49-51`), each an image URL (`packages/core/src/core/ui/thumbnail/types.ts:8-15`). As the guide says, "the player doesn't extract frames from the video itself" (`site/src/content/docs/guides/thumbnails.mdx:110`).

That covers storyboards, whose images load on demand (`thumbnails.mdx:113`), and cues an app builds in memory since #9908. Video.js has no way to ask a media for a frame at the hovered time, which sources like these need:

- A secondary low-resolution `<video>`, which seeks to the previewed time, as #9427 asks.
- Media over QUIC, where every group starts with a keyframe that can be fetched and decoded alone.
- HLS I-frame playlists.

The only workaround is decoding every frame up front into blob URLs. This affects authors of media components and apps with such sources, and their viewers.

## Customer salience

- [#9427](https://github.com/videojs/video.js/issues/9427) asks for a preview from a secondary video, as Vidstack's `<media-slider-video>` did. It is open, under the parity epic #9417, and notes that the storyboard work of [v10#814](https://github.com/videojs/v10/issues/814) doesn't cover it.
- [#9993](https://github.com/videojs/video.js/pull/9993), an open pull request by the author, adds a Media over QUIC media component. Its keyframes could map to preview frames; this RFC doesn't depend on it. Maintainers welcomed revisiting MoQ when closing [v10#764](https://github.com/videojs/v10/pull/764).
- Shaka Player's `getThumbnails(trackId, time)` resolves one thumbnail per time, or `null`.

Reach is narrow: one parity issue and one adapter, so the proposal stays experimental until two kinds of provider fit it.

## Goals and non-goals

Goals: a frame for the previewed time without a storyboard, bounded requests, no visible change without a provider, and HTML and React parity.

Non-goals:

- Replacing storyboards or the thumbnails track, which stay the cheaper path.
- Caching policy. Each provider knows what is cheap to keep.
- A standalone `Thumbnail.Root` with a `time` asks no provider; only a thumbnail inside a slider does.
- Painting the preview over the video while dragging and seeking on release, the "Trick play / storyboard preview thumbnails during drag" that [v10#1293](https://github.com/videojs/v10/issues/1293) left as future work. A later RFC could build it, and swipe to scrub (#9428), on this contract.

## Options considered

Where an app's provider is registered:

1. **On the store (proposed).** The store reads the media capability, and an app registers a provider there, as it adds thumbnails tracks (`thumbnails.mdx:125-161`). Skins add one part and no props.
2. **A prop on the slider or thumbnail.** #9908 chose the store over a skin prop because every skin would have to pass it down (`packages/skins/src/components/sliders/time-slider.tsx:37-42`), and chose no `Player` config prop because config holds "scalar, player-lifetime settings". A provider is neither, and in HTML a function can't be an attribute.
3. **Media capability only.** Apps that own a secondary video or a frame API could not plug in.
4. **A `PlayerExtension` with `mediaOverride`.** The app would add the capability to the store's media facade (`packages/core/src/dom/extensions/extension.ts`). [v10#2880](https://github.com/videojs/v10/pull/2880) keeps that contract "internal at 10.0", calls the facade "a stopgap until Cast becomes real media", and registering or releasing an override resets store state.

Thumbnail parts are author-replaceable `<img>`s (`internal/decisions/ui/skin-images-are-authorable.md`), so a decoded frame needs one of:

- **A. A canvas part (proposed).** A sibling of the image under the thumbnail root, which [v10#2566](https://github.com/videojs/v10/pull/2566) split to make "overlays and temporary presentation layers straightforward". Each frame costs one `drawImage`, and cross-origin frames draw too.
- **B. Blob URL conversion** into the existing `<img>`. Every frame pays an encode and a decode, URLs need revoking, and frames that are not origin-clean, such as from a cross-origin `<video>` without CORS, throw `SecurityError` ([WebCodecs §9.4.2](https://www.w3.org/TR/webcodecs/), [HTML canvas](https://html.spec.whatwg.org/multipage/canvas.html)).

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

`ImageBitmap` and `VideoFrame` satisfy `MediaPreviewImage`, narrowed to `CanvasImageSource` for drawing. `isMediaPreviewFrameCapable` checks that `getPreviewFrame` is a function. Like `streamtypechange`, `MediaPreviewFrameEvents` declares `previewframeavailablechange` and `previewframeschange`, fired when earlier results may be stale, such as when the newest live group ends. An app provider has the methods only. URL frames are left out; cues serve them.

Results:

- **`null` means this source has no frame for this time,** and the next source is asked.
- **`image: null` with a range means no preview in that range.** It stops the chain, so an app provider can suppress media frames for a range or, with `startTime: 0` and `endTime: Infinity`, entirely, as an app chapters track hides stream chapters in #9757.
- **A missing `endTime`** makes the result valid for this request only. **`endTime: Infinity`** is open-ended, valid until the next `previewframeschange`.
- **Pending is loading, a rejection is the error state** that also stops the chain, and an `AbortError` is ignored.

### Request rules

The thumbnail asks while the preview is visible, `pointing || focusVisible`, the skin's own condition (`packages/skins/src/styles/sliders/slider.styles.ts:110-111`). `pointing` covers hover, press, drag and touch. A new internal `focusVisible` slider input, with no `data-*` attribute, is set from `matches(':focus-visible')` on focus and cleared on blur, since `focused` stays true after a click focuses the thumb (`packages/core/src/dom/ui/slider/slider.ts:216-220, 359-360`, `packages/core/src/core/ui/slider/core.ts:131`). Keyboard steps move `pointerPercent` (`slider.ts:349-353`), so a provider follows arrow keys as a storyboard does.

The queue and aborts live in the thumbnail's DOM layer, as the drag seek throttle lives in the time slider's, not in the store, which has no request layer (`internal/decisions/store/reactive-state.md`):

- **At most one request in flight.** A newer wanted time replaces the queued one, not the running one.
- **Abort only when the preview ends:** it stops being visible, unmount, a source or provider change, or availability turning `unavailable`. A pointer move doesn't abort.
- **Ranges suppress requests.** Only the on-screen frame's range and cached negative ranges do, since frames are closed after drawing; the optional, synchronous `getPreviewFrameRange(time)` lets the thumbnail skip a request matching the frame on screen or in flight. Cached ranges are discarded on `previewframeschange`, `invalidate()`, a provider change and a source change.
- **Only seekable times.** Times outside `seekable`, as in DVR windows, are hidden without a request, and so is a frame on screen that `seekable` stops including.

Presses and key steps commit one seek each, and since #9510 a drag also seeks every `changeThrottle` (100 ms). Request volume while scrubbing worried discussion #8607; a provider adds at most one request in flight, though one sharing a connection with playback, such as Media over QUIC, may see contention.

### Store

An opt-in `features.previewFrame` exposes `previewFrameAvailability`, resynced on `loadstart`, `loadedmetadata`, `emptied` and `previewframeavailablechange` as picture-in-picture does (`packages/core/src/dom/store/features/pip.ts:53-68`). It is `available` with an app provider or a capable media whose `previewFrameAvailable` is true, `unavailable` when that member is false, and `unsupported` otherwise. The app input overrides the media's and persists across media and source changes, like #9614's app tracks (`internal/design/store/resolved-feature-state.md`, [v10#1946](https://github.com/videojs/v10/pull/1946)). `CustomMediaElement` already forwards adapter members (`packages/media/src/dom/custom-media-element/custom-media-element.ts:212-276`).

`registerPreviewFrameProvider(provider)` fills a single slot and returns a handle with `remove()` and `invalidate()`, like `PlayerExtensionCoordinator.register` (`packages/core/src/dom/extensions/coordinator.ts:64-79`). The last registration wins; `remove()` on the current registration leaves none, and on a replaced one does nothing. App tracks are first-wins because an app may add several; an app that swaps its one provider expects the new one to apply. React gets `useRegisterPreviewFrameProvider(provider)`, which registers once and reads the provider from a latest ref, avoiding the inline-value loop of #9901. The store action `getPreviewFrame(time, { signal, source })` calls the app provider or the media, as `requestPictureInPicture` routes to the media.

### Precedence

App sources come before media sources, the rule #9757 applies to tracks (`USER_TITLE ?? MEDIA_TITLE`):

1. the `thumbnails` prop, then the app's thumbnails track;
2. the app provider;
3. the media's thumbnails track, then the media capability.

The store publishes one merged `thumbnailsTrack` (`packages/core/src/dom/store/features/text-track.ts:93-96, 495-506`), so `MediaThumbnailsTrack` gains a `source: 'app' | 'media'` field for the thumbnail to place it. On main the media's track hides the app's, so the app track only comes before the media track once #9757 lands; the app provider comes before the media track either way.

Thumbnails cover a time as today: a cue lookup ignores `endTime` (`core.ts:49-50`), so a storyboard covers every time from its first cue, and a set HTML `thumbnails` prop covers every time (`packages/html/src/ui/thumbnail/element.ts:163-172`; React's non-empty check, `packages/react/src/ui/thumbnail/root.tsx:72-78`, is a separate alignment). The thumbnail runs the chain, calling the store action with `source: 'app'`, then `source: 'media'`, and caches negative ranges per source.

### Rendering and frame ownership

The canvas is component-owned, like #9635's GIF media and #9993's `part="canvas"`. In HTML the thumbnail adopts a supplied `<canvas>` or draws a fallback `<canvas part="canvas">` in its shadow root, as [v10#2572](https://github.com/videojs/v10/pull/2572) does for `<img part="image">`; ejected HTML keeps it as a plain child. React gets `Thumbnail.Canvas` with the usual `render` prop, next to `Thumbnail.Image` in the packaged skins. It hides through a state data attribute while no provider frame is on screen, as `PiPButton` uses `data-availability` (`packages/core/src/core/ui/pip-button/core.ts:76-81`, `data.ts:9`). The skin-images rule's named slot and skin-level override aren't needed: its reasons, such as `srcset` and `loading`, don't apply to a drawing surface. A React layout without `Thumbnail.Canvas` falls back to option B, revoking each object URL on replacement; a frame that is not origin-clean shows hidden there.

A provider returns a frame the thumbnail may close, and the thumbnail owns it. It closes a `VideoFrame` right after drawing or encoding it, keeps an `ImageBitmap` only while a redraw may need it, and closes frames that resolve after an abort, on unmount and on a source change. A caching provider keeps an `ImageBitmap` or the encoded chunk, never a `VideoFrame`, which holds decoder resources, and hands over a copy made with `createImageBitmap(bitmap)`; a decoder can stall while its frames stay open ([§4.5, §9.1.2](https://www.w3.org/TR/webcodecs/)).

## Compatibility and rollout

All additions are new exports, plus the `source` field. The packaged skins add `Thumbnail.Canvas`, hidden without a provider, so players without one see no change.

New exports are `@experimental` and the feature stays out of the presets until promotion. Promotion needs two providers in this repository of different kinds: #9427's secondary video, which would close it, and one keyframe source.

## Open questions

- **Canvas authoring.** Is a component-owned canvas enough, or should it follow the skin-images rule in full, with a named slot, a render override and a `shadow-dom` style variant?
- **Naming.** `getPreviewFrame`, `previewFrameAvailable` and `registerPreviewFrameProvider`, against `addTextTrack` and `useCreateTextTrack`.

## Success measures

- With a provider and no storyboard, pointer, touch and keyboard previews show frames in HTML and React, with all three states.
- A test provider never sees two requests in flight, nor one inside the on-screen range, a cached negative range or outside `seekable`.
- An app provider's open-ended negative range hides a media storyboard.
- A counting provider sees every frame closed.
- A cross-origin `<video>` without CORS shows frames on the canvas, and stays hidden, not in error, in the `<img>` fallback.
- A storyboard, or no provider, behaves as today.

## Final decision

To be completed after review.

---

An AI coding agent helped draft this RFC.
