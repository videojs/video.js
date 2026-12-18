# @videojs/react-native

Video.js for React Native. It renders video through a native player view on iOS and Android and connects it to the
same player store the web packages use.

> **Alpha.** Its API can change between releases, and most features are still missing. To add it to your app, follow
> the [installation guide](https://videojs.org/docs/guides/installation/react-native).

## Try it

Clone the [Video.js repository](https://github.com/videojs/video.js) and run the example app in `apps/react-native`:

```sh
pnpm install
pnpm build:packages

# Install iOS pods
pnpm -F @videojs/react-native-example pods

# Start Metro
pnpm -F @videojs/react-native-example start

# Build and launch, in a second terminal
pnpm -F @videojs/react-native-example ios --simulator "<device name>"
pnpm -F @videojs/react-native-example android
```

The example app needs native toolchains (Xcode, the Android SDK, Ruby, a JDK) that the commands above don't install.
Its README, linked under [Contributing](#contributing), lists them.

## Requirements

- React Native 0.86 or later with the New Architecture enabled: the player view is a Fabric component and the engine is
  a TurboModule, both generated from `codegenConfig`, and the media adapter builds on the `Event` and `EventTarget`
  globals React Native sets up from 0.86.
- React 19.
- `react-native-svg` ^15.16.0. The icons in the controls render through it.
- `react-native-safe-area-context` ^5.11.1. The settings sheet keeps clear of the home indicator with its
  `SafeAreaView`, which measures its own insets, so no `SafeAreaProvider` is needed.

`react-native-svg` and `react-native-safe-area-context` have native code, so rebuild the app (and run `pod install` on iOS) after adding them.

## What it exports

- `VideoPlayer` creates the player and its store. `createPlayer` builds a player from your own feature list, and
  `nativeVideoFeatures` is the list `VideoPlayer` uses.
- `Video` renders the native video surface and takes a `src`.
- `VideoSkin` is the native version of the web's Default skin: the controls, a settings sheet for quality, audio
  track, and speed, and a `theme` prop (`PlayerTheme`) for the accent color and font. `NeutralVideoSkin` and
  `ScaffoldVideoSkin` match the web's Neutral and Scaffold skins; Scaffold is a starting point for custom skins.
- `Container`, `Controls`, `PlayButton`, `SeekButton`, `ContextMenuButton`, `Time`, `TimeSlider`, `Title`, `Poster`,
  `BufferingIndicator`, and `InlineError` are the components the skins are built from.
- `usePlayer` and `useMedia` read player state and reach the media adapter, `ReactNativeMedia`, from your own
  components. `selectPlayback`, `selectTime`, `selectBuffer`, `selectError`, `selectMetadata`, `selectPlaybackRate`,
  `selectQuality`, `selectAudioTrack`, and `selectControls` are selectors for `usePlayer`.

The [React Native installation guide](https://videojs.org/docs/guides/installation/react-native) covers what works
today and what is still missing.

## Usage

```tsx
import { StyleSheet } from "react-native";
import { Video, VideoPlayer, VideoSkin } from "@videojs/react-native";

export function Player() {
  return (
    <VideoPlayer>
      <VideoSkin style={{ width: 320, height: 180 }}>
        <Video
          src="https://stream.mux.com/BV3YZtogl89mg9VcNBhhnHm02Y34zI1nlMuMQfAbl3dM.m3u8"
          style={StyleSheet.absoluteFill}
        />
      </VideoSkin>
    </VideoPlayer>
  );
}
```

### Back gestures

A drag on the time slider can be taken over by the platform's back gesture, which React Native cannot claim a touch
from. On iOS 26 and later, `native-stack` (and `react-native-screens`) lets a rightward drag anywhere on the screen go
back, so on screens with a player, turn that off and keep back as an edge swipe:

```tsx
<Stack.Screen name="Player" component={PlayerScreen} options={{ fullScreenGestureEnabled: false }} />
```

Skins whose slider spans the player keep its ends 20 points in from the player's sides, clear of the edge swipe when
the player spans the screen. A player with less room to the screen edge can narrow the swipe area with
`gestureResponseDistance`, or turn the gesture off with `gestureEnabled: false`.
## Contributing

Repository setup and workflow are in the monorepo's
[`CONTRIBUTING.md`](https://github.com/videojs/video.js/blob/main/CONTRIBUTING.md). The native toolchain
this package needs, and the example app that exercises it, are documented in
[`apps/react-native/README.md`](https://github.com/videojs/video.js/blob/main/apps/react-native/README.md).

## License

Apache-2.0
