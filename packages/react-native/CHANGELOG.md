# Changelog

## [0.1.0-alpha.2](https://github.com/videojs/video.js/compare/@videojs/react-native@0.1.0-alpha.1...@videojs/react-native@0.1.0-alpha.2) (2026-12-23)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @videojs/core bumped to 10.11.0
    * @videojs/media bumped to 10.11.0
    * @videojs/store bumped to 10.11.0
    * @videojs/utils bumped to 10.11.0
  * devDependencies
    * @videojs/icons bumped to 10.11.0

## [0.1.0-alpha.1](https://github.com/videojs/video.js/compare/@videojs/react-native@0.1.0-alpha.0...@videojs/react-native@0.1.0-alpha.1) (2026-12-17)


### Features

* **core:** make the controls idle delay configurable ([#9884](https://github.com/videojs/video.js/issues/9884)) ([34514f6](https://github.com/videojs/video.js/commit/34514f694c0ba0581f1ef280dd288823334c7b2e))
* **react-native:** Add `AudioTrackLike`/`AudioTrackListLike` audio track selection ([#9893](https://github.com/videojs/video.js/issues/9893)) ([ee35747](https://github.com/videojs/video.js/commit/ee35747cd149b629b4a1c06850de069a1878b002))
* **react-native:** Add `controls` feature for RN ([#9810](https://github.com/videojs/video.js/issues/9810)) ([6b8a01a](https://github.com/videojs/video.js/commit/6b8a01a36223de7a73fa243e05f0aa0881f9ae76))
* **react-native:** Add `VideoRenditionListLike` renditon lists to `ReactNativeMedia` ([#9892](https://github.com/videojs/video.js/issues/9892)) ([9d34ab4](https://github.com/videojs/video.js/commit/9d34ab42c667f93a3ec24595a1bbf7041da07301))
* **react-native:** Add a 'Neutral' Skin ([#10001](https://github.com/videojs/video.js/issues/10001)) ([b884247](https://github.com/videojs/video.js/commit/b8842474d0e7cc412c4aeab7a2b618eddda13920))
* **react-native:** Add a 'Scaffold' skin and remove ProtoVideoSkin ([#9998](https://github.com/videojs/video.js/issues/9998)) ([daf66f8](https://github.com/videojs/video.js/commit/daf66f85ed5f9fd354b5660f428a798930bb903e))
* **react-native:** Add native version of the default skin ([#9889](https://github.com/videojs/video.js/issues/9889)) ([8f54548](https://github.com/videojs/video.js/commit/8f54548f714da11a5b22d99a86b5ef26bea0f756))
* **react-native:** Add sandbox-app-like functionality for react-native's app ([#9976](https://github.com/videojs/video.js/issues/9976)) ([12db294](https://github.com/videojs/video.js/commit/12db2941bb402a87ca15e2517769124deb5a27ec))
* **react-native:** Add w3c-compatible APIs for seeking, errors, seekable, readyState, currentTime, and others ([#9741](https://github.com/videojs/video.js/issues/9741)) ([a48f80c](https://github.com/videojs/video.js/commit/a48f80c08575292e2450c3952acc4fe76b0519d1))
* **react-native:** basic components + skin for react-native ([#9809](https://github.com/videojs/video.js/issues/9809)) ([bc9131a](https://github.com/videojs/video.js/commit/bc9131ac21a13239bbb82571b7f3205fb1a19228))
* **react-native:** include the source feature in the native video features ([#10012](https://github.com/videojs/video.js/issues/10012)) ([78f562c](https://github.com/videojs/video.js/commit/78f562ce172323be12a3902b952186ee8b508a41))
* **react-native:** React Native uses errorFeature, bufferFeature, timeFeature, metadaFeature, playbackRateFeature ([#9744](https://github.com/videojs/video.js/issues/9744)) ([8b27ceb](https://github.com/videojs/video.js/commit/8b27cebd5595d5815275aa490272908e0f383477))
* **react-native:** react-native package uses the core playback feature ([#9743](https://github.com/videojs/video.js/issues/9743)) ([7157185](https://github.com/videojs/video.js/commit/7157185d1902b40f4283eb8e43780b810a6b6c6a))
* **react-native:** Support &lt;Video&gt; objectFit and resizeMode ([#9995](https://github.com/videojs/video.js/issues/9995)) ([0f6c6c5](https://github.com/videojs/video.js/commit/0f6c6c5d6234bb455847196d186ca313196c0653))
* **site:** scaffold React Native as an alpha docs framework ([#9848](https://github.com/videojs/video.js/issues/9848)) ([15349cc](https://github.com/videojs/video.js/commit/15349ccadc4409a2034b7e109602bb2eec71b457))


### Bug Fixes

* **core:** start time toggle names with the time they show ([#9970](https://github.com/videojs/video.js/issues/9970)) ([46d90ae](https://github.com/videojs/video.js/commit/46d90ae8e6e935cc971a384e8bced576a0fe30ab))
* **react-native:** android should letterbox videos with mismatched aspect ratios ([#9905](https://github.com/videojs/video.js/issues/9905)) ([7e8c2f7](https://github.com/videojs/video.js/commit/7e8c2f7377edecb94fbc2e1b0f0129537f2f1656))
* **react-native:** package icons in RN build output ([#10024](https://github.com/videojs/video.js/issues/10024)) ([d0a8252](https://github.com/videojs/video.js/commit/d0a8252675653620423826d6dd33750d26a0e505))
* **react-native:** use React Native v0.86's Event/EventTarget polyfills instead of our own ([#9933](https://github.com/videojs/video.js/issues/9933)) ([02d1e17](https://github.com/videojs/video.js/commit/02d1e1723ff573bfd5859a13a8bed4ab76dd3735))
* **react-native:** Various build and packaging fixes ([#10025](https://github.com/videojs/video.js/issues/10025)) ([b0aaa17](https://github.com/videojs/video.js/commit/b0aaa1714d9a44067beb099c0b2a6416882d5516))


### Code Refactoring

* **core:** share platform-neutral player features across platforms ([#9686](https://github.com/videojs/video.js/issues/9686)) ([51dc399](https://github.com/videojs/video.js/commit/51dc39914e356262529d1008b152f048087105be))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @videojs/core bumped to 10.10.0
    * @videojs/media bumped to 10.10.0
    * @videojs/store bumped to 10.10.0
    * @videojs/utils bumped to 10.10.0
  * devDependencies
    * @videojs/icons bumped to 10.10.0

## [10.9.0](https://github.com/videojs/video.js/compare/@videojs/react-native@10.8.0...@videojs/react-native@10.9.0) (2026-12-11)


### Features

* **react-native:** Add sandbox-app-like functionality for react-native's app ([#9976](https://github.com/videojs/video.js/issues/9976)) ([12db294](https://github.com/videojs/video.js/commit/12db2941bb402a87ca15e2517769124deb5a27ec))


### Bug Fixes

* **core:** start time toggle names with the time they show ([#9970](https://github.com/videojs/video.js/issues/9970)) ([46d90ae](https://github.com/videojs/video.js/commit/46d90ae8e6e935cc971a384e8bced576a0fe30ab))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @videojs/core bumped to 10.9.0
    * @videojs/icons bumped to 10.9.0
    * @videojs/media bumped to 10.9.0
    * @videojs/store bumped to 10.9.0
    * @videojs/utils bumped to 10.9.0

## [10.8.0](https://github.com/videojs/video.js/compare/@videojs/react-native@10.7.1...@videojs/react-native@10.8.0) (2026-12-05)


### Features

* **react-native:** Add `AudioTrackLike`/`AudioTrackListLike` audio track selection ([#9893](https://github.com/videojs/video.js/issues/9893)) ([ee35747](https://github.com/videojs/video.js/commit/ee35747cd149b629b4a1c06850de069a1878b002))
* **react-native:** Add `controls` feature for RN ([#9810](https://github.com/videojs/video.js/issues/9810)) ([6b8a01a](https://github.com/videojs/video.js/commit/6b8a01a36223de7a73fa243e05f0aa0881f9ae76))
* **react-native:** Add `VideoRenditionListLike` renditon lists to `ReactNativeMedia` ([#9892](https://github.com/videojs/video.js/issues/9892)) ([9d34ab4](https://github.com/videojs/video.js/commit/9d34ab42c667f93a3ec24595a1bbf7041da07301))
* **react-native:** Add native version of the default skin ([#9889](https://github.com/videojs/video.js/issues/9889)) ([8f54548](https://github.com/videojs/video.js/commit/8f54548f714da11a5b22d99a86b5ef26bea0f756))
* **react-native:** basic components + skin for react-native ([#9809](https://github.com/videojs/video.js/issues/9809)) ([bc9131a](https://github.com/videojs/video.js/commit/bc9131ac21a13239bbb82571b7f3205fb1a19228))


### Bug Fixes

* **react-native:** android should letterbox videos with mismatched aspect ratios ([#9905](https://github.com/videojs/video.js/issues/9905)) ([7e8c2f7](https://github.com/videojs/video.js/commit/7e8c2f7377edecb94fbc2e1b0f0129537f2f1656))
* **react-native:** use React Native v0.86's Event/EventTarget polyfills instead of our own ([#9933](https://github.com/videojs/video.js/issues/9933)) ([02d1e17](https://github.com/videojs/video.js/commit/02d1e1723ff573bfd5859a13a8bed4ab76dd3735))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @videojs/core bumped to 10.8.0
    * @videojs/icons bumped to 10.8.0
    * @videojs/media bumped to 10.8.0
    * @videojs/store bumped to 10.8.0
    * @videojs/utils bumped to 10.8.0

## [10.7.1](https://github.com/videojs/video.js/compare/@videojs/react-native@10.7.0...@videojs/react-native@10.7.1) (2026-11-30)


### Miscellaneous Chores

* **@videojs/react-native:** Synchronize videojs versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @videojs/core bumped to 10.7.1
    * @videojs/media bumped to 10.7.1
    * @videojs/store bumped to 10.7.1
    * @videojs/utils bumped to 10.7.1

## [10.7.0](https://github.com/videojs/video.js/compare/@videojs/react-native@10.6.0...@videojs/react-native@10.7.0) (2026-11-24)


### Miscellaneous Chores

* **@videojs/react-native:** Synchronize videojs versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @videojs/core bumped to 10.7.0
    * @videojs/media bumped to 10.7.0
    * @videojs/store bumped to 10.7.0
    * @videojs/utils bumped to 10.7.0

## [10.6.0](https://github.com/videojs/video.js/compare/@videojs/react-native@10.5.0...@videojs/react-native@10.6.0) (2026-11-20)


### Miscellaneous Chores

* **@videojs/react-native:** Synchronize videojs versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @videojs/core bumped to 10.6.0
    * @videojs/media bumped to 10.6.0
    * @videojs/store bumped to 10.6.0
    * @videojs/utils bumped to 10.6.0

## [10.5.0](https://github.com/videojs/video.js/compare/@videojs/react-native@10.4.0...@videojs/react-native@10.5.0) (2026-11-16)


### Features

* **react-native:** Add w3c-compatible APIs for seeking, errors, seekable, readyState, currentTime, and others ([#9741](https://github.com/videojs/video.js/issues/9741)) ([a48f80c](https://github.com/videojs/video.js/commit/a48f80c08575292e2450c3952acc4fe76b0519d1))
* **react-native:** React Native uses errorFeature, bufferFeature, timeFeature, metadaFeature, playbackRateFeature ([#9744](https://github.com/videojs/video.js/issues/9744)) ([8b27ceb](https://github.com/videojs/video.js/commit/8b27cebd5595d5815275aa490272908e0f383477))
* **react-native:** react-native package uses the core playback feature ([#9743](https://github.com/videojs/video.js/issues/9743)) ([7157185](https://github.com/videojs/video.js/commit/7157185d1902b40f4283eb8e43780b810a6b6c6a))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @videojs/core bumped to 10.5.0
    * @videojs/media bumped to 10.5.0
    * @videojs/store bumped to 10.5.0
    * @videojs/utils bumped to 10.5.0

## 10.4.0 (2026-11-13)


### Miscellaneous Chores

* **@videojs/react-native:** Synchronize videojs versions


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @videojs/core bumped to 10.4.0
    * @videojs/media bumped to 10.4.0
    * @videojs/store bumped to 10.4.0
    * @videojs/utils bumped to 10.4.0
