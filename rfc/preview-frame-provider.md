---
status: draft
---

# Preview frame provider

This RFC proposes how the time slider asks a provider for a preview frame at the pointer time, produced on demand. Hover comes first; a drag mode that previews without seeking is a later option that reuses the provider.

Code references point to [`5dda42376`](https://github.com/videojs/video.js/tree/5dda4237694d5c9c9205aadff75f1065b77d3cb9).

## Problem

Slider previews come from cues that exist before the hover. `Slider.Thumbnail` only sets `time` from the slider's `pointerValue` (`packages/html/src/ui/slider/thumbnail.ts:23`), and `ThumbnailCore` picks the last cue at or before that time (`packages/core/src/core/ui/thumbnail/core.ts:49-52`). Each cue is an image URL (`packages/core/src/core/ui/thumbnail/types.ts:8-15`). The guide says so: "the player doesn't extract frames from the video itself" (`site/src/content/docs/guides/thumbnails.mdx:110`).

That model covers storyboards well. Their images already load on demand (`thumbnails.mdx:113`), and since #9908 an app can build cues in memory. It does not cover sources that must fetch and decode a frame for each time:

- A secondary low-resolution `<video>`, which seeks to the pointer time, as #9427 asks.
- Media over QUIC, where every group starts with a keyframe that can be fetched and decoded alone.
- HLS I-frame playlists.

For these, nobody learns which time is wanted, and a decoded frame must become an image URL, so the only workaround is decoding every frame up front into blob URLs. This affects authors of media components and apps with such sources, and their viewers.

## Customer salience

- [#9427](https://github.com/videojs/video.js/issues/9427) asks for a preview from a secondary video, as Vidstack's `<media-slider-video>` did. It is open and unassigned, under the Vidstack parity epic #9417.
- [#9993](https://github.com/videojs/video.js/pull/9993), an open pull request by the author, adds a Media over QUIC media component. Its keyframes could map to preview frames. This RFC does not depend on #9993.
- Shaka Player's `getThumbnails(trackId, time)` resolves one thumbnail per time as a promise, with `startTime` and `duration`, or `null`.

Reach is narrow: one parity issue and one adapter. The proposal is format-agnostic, so a secondary video and a keyframe source must both fit it before it leaves the experimental stage.

## Goals and non-goals

Goals: a frame for the pointer time without a storyboard, bounded request load, no visible change for players without a provider, and HTML and React parity.

Non-goals:

- Replacing storyboards or the thumbnails track, which stay the cheaper path when present.
- Caching policy. Each provider knows what is cheap to keep.
- Preview while dragging, in this first scope.

## Options considered

Where the provider is registered:

1. **Through the store (proposed).** A store feature reads the provider from the media when it has the capability, and an app can register one on the store, as it adds a thumbnails track today (`player.store.addTextTrack`, `thumbnails.mdx:125-161`). Packaged skins need no change.
2. **A prop on the slider or thumbnail.** #9908 moved app thumbnails off props because skins don't forward them (`packages/skins/src/components/sliders/time-slider.tsx:37-42`), and in HTML a function can't be an attribute.
3. **Media capability only.** Apps that own a secondary video, or a frame API outside the media, could not plug in.

How a decoded frame reaches the screen. Thumbnail parts are `<img>`s that the author can replace (`internal/decisions/ui/skin-images-are-authorable.md`), so a frame that is not a URL needs one of:

- **A. A canvas part (proposed).** `Thumbnail.Canvas` in React and a `<canvas>` part in HTML, which the slider draws provider frames into. The skin renders it next to the image, with its own slot, and shows whichever has the current preview. Each frame costs one `drawImage`. The cost is a new part, and extending the decided rule to an authorable canvas.
- **B. Blob URL conversion.** The thumbnail encodes each frame with `convertToBlob` and sets an object URL on the existing `<img>`. No new part, but every frame pays an encode and a decode, and object URLs need revoking.

## Proposal

Option 1, with rendering option A.

### Contract

The core types stay DOM-free (`internal/design/media/architecture.md:17-18`) and are generic over the frame type:

```ts
// @videojs/media
interface MediaPreviewFrame<Frame> {
  frame: Frame | null;
  startTime: number;
  endTime?: number;
}

interface MediaPreviewFrameProvider<Frame> {
  getPreviewFrame(time: number, options: { signal: AbortSignal }): Promise<MediaPreviewFrame<Frame> | null>;
  getPreviewFrameRange?(time: number): { startTime: number; endTime: number } | null;
}
```

`@videojs/media/dom` fixes the frame to `ImageBitmap | VideoFrame` as `MediaPreviewFrameCapability`, with an `isMediaPreviewFrameCapable` guard that checks `getPreviewFrame` is a function, like the other `isMedia*Capable` predicates. URL frames are left out: a source that can name an image URL before the hover is served by cues today.

Results:

- **`null` means hidden, not an error**, for example at a live edge with no frame yet.
- **Negative results can carry a range.** `frame: null` with `startTime` and `endTime` says nothing exists in that range, so the slider stops asking there.
- **A missing `endTime`** makes the result valid for this request only.
- **Loading and error come from the promise.** Pending is loading, a rejection is the existing error state, and an `AbortError` is ignored.

### Request rules

The slider asks only while the pointer is over the track, which is when the skin shows the preview (`group-data-pointing/preview`, `packages/skins/src/styles/sliders/slider.styles.ts:110`):

- **At most one request in flight.** A newer wanted time replaces the queued one, not the running one, so a moving pointer never has more than one running and one queued request.
- **Abort only when the preview ends:** pointer leave, preview hidden, unmount, or a source change. A pointer move doesn't abort, so a slow provider still delivers frames during a sweep.
- **Reuse within a range.** No request while the pointer stays inside the current frame's range. The optional, synchronous `getPreviewFrameRange(time)` lets the slider skip a request whose range matches the frame on screen or in flight.
- **Only seekable times.** Times outside `seekable` resolve as hidden without a request, which covers DVR windows.

Keyboard steps set `pointing: false` (`packages/core/src/dom/ui/slider/slider.ts:349-353`), so they don't request in this scope.

### Store

An opt-in `features.previewFrame` exposes `previewFrameAvailability` (`available`, `unavailable` or `unsupported`), computed like picture-in-picture availability (`packages/core/src/dom/store/features/pip.ts:17-20, 53-61`). It reads the media capability through the guard and resyncs on `loadstart`, `emptied` and a `previewframeproviderchange` event that a media fires when its ability changes, such as once a timeline loads. `CustomMediaElement` already forwards adapter methods (`packages/media/src/dom/custom-media-element/custom-media-element.ts:213-283`), so an adapter only implements the method.

`setPreviewFrameProvider(provider)` registers an app provider and returns a handle with `remove()`; React gets `usePreviewFrameProvider(provider)`. `Slider.Thumbnail` reads the resolved provider from the store. Pending requests abort on `emptied` and `loadstart`.

### Precedence

On main the `thumbnails` prop wins over every track (`packages/html/src/ui/thumbnail/element.ts:101-106`), and the media's thumbnails track wins over the app's (`packages/core/src/dom/store/features/text-track.ts:93-95, 495-506`). The proposed order is:

1. the `thumbnails` prop;
2. the thumbnails track, chosen as today;
3. an app provider;
4. the media capability.

Storyboards stay first because they cost nothing per hover. Within providers, the app's deliberate choice wins. [#9757](https://github.com/videojs/video.js/pull/9757), which is open, would put app tracks before media tracks. If it lands, step 2 follows it and the provider order is unchanged.

### Rendering and frame ownership

`Thumbnail.Canvas` draws the current provider frame; the `<img>` keeps cue images. When only an `<img>` is supplied, as in an existing custom layout, the thumbnail falls back to option B for provider frames and revokes each object URL when it is replaced, so every layout shows something.

A resolved frame belongs to the slider. A provider that caches frames returns `clone()` of its copy. The slider closes a frame when it is replaced, when it resolves after its request was aborted, on unmount and on a source change. WebCodecs asks authors to close frames promptly, because a decoder can stall while its frames stay open ([§4.5](https://www.w3.org/TR/webcodecs/#videodecoder-methods), [§9.4.5](https://www.w3.org/TR/webcodecs/#videoframe-methods)).

### Rollout

New exports are `@experimental`, the feature stays out of the presets and the canvas part joins the packaged skins only at promotion. Promotion needs two providers in this repository of different kinds, such as a secondary video, which would close #9427, and a keyframe source.

## Later: preview while dragging

Since #9510 the time slider seeks on every throttled change during a drag (`changeThrottle` 100 ms), about ten seeks a second. Where each seek means new network requests, most are superseded before they land, as discussion #8607 reported for Video.js 8. A later opt-in mode could paint the provider frame over the video while dragging and seek once on release. It needs its own decisions:

- whether playback pauses, audio mutes, or both continue under the overlay;
- where the overlay renders, and keeping it until the store's `seeking` is false so the old frame doesn't flash;
- falling back to #9510's behavior when no frame is available for the drag position;
- keyboard repeat, which commits a seek per step today.

Requests during a drag follow the same rules as hover. #9510's behavior stays the default.

## Compatibility and migration

All additions are new exports, and players without a provider see no change. Apps that decode frames into blob URL cues can move to a provider and drop the up-front decode.

## Open questions

- **Keyboard previews.** The skin shows the preview on focus (`slider.styles.ts:111`). Should keyboard steps request a frame, and with what rate limit?
- **Canvas authoring.** Is a canvas part an acceptable extension of the authorable-images rule, or should option B be the only path?
- **Live edge.** How often should the slider ask again near a moving live edge?
- **Naming.** `getPreviewFrame`, `MediaPreviewFrameCapability` and `previewframeproviderchange`.

## Success measures

- With a provider and no storyboard, hover shows a frame at the pointer time in HTML and React, with loading, error and hidden states.
- A test provider never sees two requests in flight, nor one inside the current range or outside `seekable`.
- Frames are closed on replacement, late resolution, unmount and source change, checked with a counting provider.
- A storyboard, or no provider, behaves as today.
- The promotion trigger is met.

## Final decision

To be completed after review.

---

An AI coding agent helped draft this RFC.
