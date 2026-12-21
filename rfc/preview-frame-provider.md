---
status: draft
---

# Preview frame provider

This RFC proposes how the time slider asks a provider for a preview frame at the previewed time, produced on demand, for sources that have no storyboard.

Code references point to [`5dda42376`](https://github.com/videojs/video.js/tree/5dda4237694d5c9c9205aadff75f1065b77d3cb9).

## Problem

Slider previews come from cues that exist before the hover. `Slider.Thumbnail` only sets `time` from the slider's `pointerValue` (`packages/html/src/ui/slider/thumbnail.ts:23`), and `ThumbnailCore` picks the last cue at or before that time (`packages/core/src/core/ui/thumbnail/core.ts:49-51`). Each cue is an image URL (`packages/core/src/core/ui/thumbnail/types.ts:8-15`). The guide says so: "the player doesn't extract frames from the video itself" (`site/src/content/docs/guides/thumbnails.mdx:110`).

That model covers storyboards well. Their images already load on demand (`thumbnails.mdx:113`), and since #9908 an app can build cues in memory. It does not cover sources that must fetch and decode a frame for each time:

- A secondary low-resolution `<video>`, which seeks to the previewed time, as #9427 asks.
- Media over QUIC, where every group starts with a keyframe that can be fetched and decoded alone.
- HLS I-frame playlists.

For these, nobody learns which time is wanted, and a decoded frame must become an image URL, so the only workaround is decoding every frame up front into blob URLs. This affects authors of media components and apps with such sources, and their viewers.

## Customer salience

- [#9427](https://github.com/videojs/video.js/issues/9427) asks for a preview from a secondary video, as Vidstack's `<media-slider-video>` did. It is open and unassigned, under the Vidstack parity epic #9417.
- [#9993](https://github.com/videojs/video.js/pull/9993), an open pull request by the author, adds a Media over QUIC media component. Its keyframes could map to preview frames. This RFC does not depend on #9993.
- Shaka Player's `getThumbnails(trackId, time)` resolves one thumbnail per time as a promise, with `startTime` and `duration`, or `null`.

Reach is narrow: one parity issue and one adapter. The proposal is format-agnostic, so a secondary video and a keyframe source must both fit it before it leaves the experimental stage.

## Goals and non-goals

Goals: a frame for the previewed time without a storyboard, bounded request load, no visible change for players without a provider, and HTML and React parity.

Non-goals:

- Replacing storyboards or the thumbnails track, which stay the cheaper path when they cover a time.
- Caching policy. Each provider knows what is cheap to keep.
- Painting the preview over the video while dragging and seeking once on release, which #9510's seek-per-change and discussion #8607 motivate. That mode would reuse this contract; its overlay, pause and audio handling belong in a later RFC.

## Options considered

Where an app's provider is registered:

1. **On the store (proposed).** The store reads the media capability, and an app registers a provider there, as it adds a thumbnails track today (`player.store.addTextTrack`, `thumbnails.mdx:125-161`). Packaged skins need no change.
2. **A prop on the slider or thumbnail.** #9908 moved app thumbnails off props because skins don't forward them (`packages/skins/src/components/sliders/time-slider.tsx:37-42`), and in HTML a function can't be an attribute.
3. **Media capability only.** Apps that own a secondary video, or a frame API outside the media, could not plug in.
4. **A `PlayerExtension` with `mediaOverride`.** The app would add the capability to the store's media facade (`packages/core/src/dom/extensions/extension.ts`), merging app and media providers. The extension contract is `@internal` and its design record (`internal/design/player/extensions.md`) is a draft, and registering or releasing an overriding extension re-attaches the store, which resets state.

How a decoded frame reaches the screen. Thumbnail parts are `<img>`s that the author can replace (`internal/decisions/ui/skin-images-are-authorable.md`), so a frame that is not a URL needs one of:

- **A. A canvas part (proposed).** `Thumbnail.Canvas` in React and a `<canvas>` part in HTML, with its own slot, which the slider draws provider frames into. Each frame costs one `drawImage`, and cross-origin frames draw fine on a visible canvas. The cost is a new part, and extending the decided rule to an authorable canvas.
- **B. Blob URL conversion.** The thumbnail encodes each frame with `convertToBlob` and sets an object URL on the existing `<img>`. No new part, but every frame pays an encode and a decode, object URLs need revoking, and frames that are not origin-clean can't be encoded at all: a cross-origin `<video>` without CORS makes the `VideoFrame` constructor throw and `convertToBlob` reject with `SecurityError` ([WebCodecs §9.4.2](https://www.w3.org/TR/webcodecs/), [HTML canvas](https://html.spec.whatwg.org/multipage/canvas.html)).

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

`ImageBitmap` and `VideoFrame` satisfy `MediaPreviewImage`; DOM code narrows it to `CanvasImageSource` before drawing. `isMediaPreviewFrameCapable` checks that `getPreviewFrame` is a function. A media fires `previewframeavailablechange` when `previewFrameAvailable` changes, declared in `MediaPreviewFrameEvents` like `streamType` and `streamtypechange`. An app provider has the same shape without the member and the event. URL frames are left out: a source that can name an image URL before the hover is served by cues today.

Results:

- **`null` means hidden, not an error**, for example at a live edge with no frame yet.
- **Negative results can carry a range.** `image: null` with `startTime` and `endTime` says nothing exists in that range, so the slider stops asking there.
- **A missing `endTime`** makes the result valid for this request only. **`endTime: Infinity`** is open-ended, valid until the next `previewframeavailablechange`.
- **Loading and error come from the promise.** Pending is loading, a rejection is the existing error state, and an `AbortError` is ignored.

### Request rules

The slider asks while the preview is visible, which is the skin's condition: `pointing`, or keyboard focus visible (`packages/skins/src/styles/sliders/slider.styles.ts:110-111`). `pointing` covers hover, press, drag and touch. Keyboard steps move `pointerPercent` with `pointing: false` (`packages/core/src/dom/ui/slider/slider.ts:349-353`), so a provider updates on each arrow key as a storyboard does.

- **At most one request in flight.** A newer wanted time replaces the queued one, not the running one, so a pointer sweep or a held arrow key never has more than one running and one queued request.
- **Abort only when the preview ends:** pointer leave and blur, unmount, a source change, a change of the resolved provider, or availability turning `unavailable`. A pointer move doesn't abort, so a slow provider still delivers frames during a sweep.
- **Reuse within a range.** No request while the previewed time stays inside the current frame's range. The optional, synchronous `getPreviewFrameRange(time)` lets the slider skip a request whose range matches the frame on screen or in flight. Cached positive and negative ranges are discarded on `previewframeavailablechange`, on a provider change and on a source change.
- **Only seekable times.** Times outside `seekable` resolve as hidden without a request, which covers DVR windows. When `seekable` changes, a frame on screen for a time outside it is hidden.

During press and drag, requests overlap with the seek that #9510 issues on each change (`changeThrottle` 100 ms). A provider that shares a connection with playback, such as a Media over QUIC one, may see its requests contend with those seeks.

### Store

An opt-in `features.previewFrame` exposes `previewFrameAvailability`, resynced on `loadstart`, `loadedmetadata`, `emptied` and `previewframeavailablechange`, as picture-in-picture does (`packages/core/src/dom/store/features/pip.ts:53-68`):

- `available` when an app provider is registered, or the media is capable and `previewFrameAvailable` is true;
- `unavailable` when the media is capable but `previewFrameAvailable` is false;
- `unsupported` otherwise.

`CustomMediaElement` already forwards adapter members (`packages/media/src/dom/custom-media-element/custom-media-element.ts:212-276`), so an adapter only implements them.

`registerPreviewFrameProvider(provider)` returns a handle with `remove()`. The last registration wins, and `remove()` removes only its own registration, as `PlayerExtensionCoordinator.register` does (`packages/core/src/dom/extensions/coordinator.ts:62-79`). React gets `useRegisterPreviewFrameProvider(provider)`, keyed on the provider's identity, so callers keep it stable as with `useCreateTextTrack`. `Slider.Thumbnail` calls the store action `getPreviewFrame(time, { signal })`, which routes to the resolved provider, as `requestPictureInPicture` routes to the media. Pending requests abort on `emptied` and `loadstart`.

### Precedence

App sources come before media sources:

1. the `thumbnails` prop;
2. the app's thumbnails track;
3. an app provider;
4. the media's thumbnails track;
5. the media capability.

The first source with a cue or frame for the previewed time wins, and a time a source doesn't cover falls through. A cue lookup ignores `endTime` (`core.ts:49-50`), so a storyboard covers every time from its first cue on. An empty list covers nothing, which aligns the HTML `thumbnails` prop, where an empty array beats tracks today (`packages/html/src/ui/thumbnail/element.ts:163-172`), with React, where it falls through (`packages/react/src/ui/thumbnail/root.tsx:72-77`).

On main the media's track beats the app's (`packages/core/src/dom/store/features/text-track.ts:93-96, 495-506`); [#9757](https://github.com/videojs/video.js/pull/9757), which is open, makes the app's win. Until it lands, steps 2 and 4 keep main's track order, and an app provider still beats the media's track, so the case in #9427, a secondary video over a stream that carries a storyboard, uses the app's provider.

### Rendering and frame ownership

`Thumbnail.Canvas` draws the current provider frame; the `<img>` keeps cue images. The packaged skins render the canvas part only when `features.previewFrame` is on. When only an `<img>` is supplied, as in an existing custom layout, the thumbnail falls back to option B and revokes each object URL when it is replaced. A frame that is not origin-clean shows hidden in that fallback.

A resolved frame belongs to the slider, which closes it; a provider returns a frame the slider may close. The slider closes a `VideoFrame` right after drawing or encoding it, keeps an `ImageBitmap` only while a redraw may need its pixels, and closes any frame that resolves after its request was aborted, on unmount and on a source change. A provider that caches keeps an `ImageBitmap` or the encoded chunk, never a `VideoFrame`, which holds decoder resources, and hands over a cached bitmap as a copy made with `createImageBitmap(bitmap)`. WebCodecs asks for frames to be closed promptly, because a decoder can stall while its frames stay open ([§1, §4.5, §9.1.2](https://www.w3.org/TR/webcodecs/)).

## Compatibility and rollout

All additions are new exports, and players without a provider see no change, except that an empty HTML `thumbnails` array no longer hides track thumbnails. Apps that decode frames into blob URL cues can move to a provider and drop the up-front decode.

New exports are `@experimental` and the feature stays out of the presets until promotion. Promotion needs two providers in this repository of different kinds, such as a secondary video, which would close #9427, and a keyframe source.

## Open questions

- **Canvas authoring.** Is a canvas part an acceptable extension of the authorable-images rule, or should option B be the only path?
- **Naming.** `getPreviewFrame`, `previewFrameAvailable`, `MediaPreviewFrameCapability` and `registerPreviewFrameProvider`, against the `addTextTrack` and `useCreateTextTrack` precedents.

## Success measures

- With a provider and no storyboard, the preview shows a frame for the previewed time by pointer, touch and keyboard, in HTML and React, with loading, error and hidden states.
- A test provider never sees two requests in flight, nor one inside a cached range or outside `seekable`.
- Frames are closed on replacement, late resolution, unmount and source change, checked with a counting provider.
- A cross-origin secondary `<video>` without CORS shows frames through the canvas part and stays hidden, not in error, through the `<img>` fallback.
- A storyboard, or no provider, behaves as today.
- The promotion trigger is met.

## Final decision

To be completed after review.

---

An AI coding agent helped draft this RFC.
