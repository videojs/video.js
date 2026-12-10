package org.videojs

/**
 * One player's state as an `HTMLMediaElement` would report it, property for
 * property. Immutable: [PlayerEngine] changes it by replacing it with an edited
 * `copy()`, so a reader never sees half an update. The defaults are a media
 * element's initial values, which is also what a reset restores.
 */
internal data class PlayerState(
  /** Seconds. */
  val currentTime: Double = 0.0,
  /** Seconds; NaN until known, infinite for live. */
  val duration: Double = Double.NaN,
  val buffered: List<PlayerTimeRange> = emptyList(),
  val seekable: List<PlayerTimeRange> = emptyList(),
  val error: PlayerError? = null,
  val paused: Boolean = true,
  val ended: Boolean = false,
  val seeking: Boolean = false,
  val currentSrc: String = "",
  val readyState: Int = 0,
  val playbackRate: Double = 1.0,
  val contentData: PlayerContentData = PlayerContentData(),
  /**
   * In track order; a media element's `audioTracks`. Corresponds the JS side's AudioTrackList
   */
  val audioTracks: List<PlayerAudioTrack> = emptyList(),
  /**
   * In track order; a media element's `videoRenditions`. Corresponds to the list of tracks in
   * the VideoRenditionList on the JS side
   */
  val videoRenditions: List<PlayerVideoRendition> = emptyList(),
)
