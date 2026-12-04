package org.videojs

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule

/**
 * The single control interface: engines addressed by handle, plus one event
 * channel tagged by handle that the JS adapter demuxes. Deliberately
 * view-independent so a player stays controllable with no surface mounted.
 */
@ReactModule(name = VideoJSEngineStoreModule.NAME)
class VideoJSEngineStoreModule internal constructor(
  reactContext: ReactApplicationContext,
  private val registry: PlayerRegistry,
) : NativeEngineStoreSpec(reactContext) {
  init {
    registry.onEvent = ::emitPlayerEvent
  }

  override fun createPlayer(source: String?): Double =
    registry.create(reactApplicationContext, source).toDouble()

  override fun destroyPlayer(handle: Double) {
    registry.destroy(handle.toInt())
  }

  // Each returns whether the handle reached a live engine.

  override fun setSource(handle: Double, source: String): Boolean = command(handle) { it.setSource(source) }

  override fun play(handle: Double): Boolean = command(handle, PlayerEngine::play)

  override fun load(handle: Double): Boolean = command(handle, PlayerEngine::load)

  override fun pause(handle: Double): Boolean = command(handle, PlayerEngine::pause)

  override fun setCurrentTime(handle: Double, time: Double): Boolean = command(handle) { it.setCurrentTime(time) }

  override fun setPlaybackRate(handle: Double, rate: Double): Boolean = command(handle) { it.setPlaybackRate(rate) }

  override fun setLoop(handle: Double, loop: Boolean): Boolean = command(handle) { it.setLoop(loop) }

  override fun selectAudioTrack(handle: Double, index: Double): Boolean =
    command(handle) { it.selectAudioTrack(index.toInt()) }

  override fun selectVideoRendition(handle: Double, index: Double): Boolean =
    command(handle) { it.selectVideoRendition(index.toInt()) }

  override fun getCurrentTime(handle: Double): Double = state(handle).currentTime

  override fun getDuration(handle: Double): Double = state(handle).duration

  override fun getBuffered(handle: Double): WritableArray = toTimeRangesArray(state(handle).buffered)

  override fun getSeekable(handle: Double): WritableArray = toTimeRangesArray(state(handle).seekable)

  override fun getError(handle: Double): WritableMap? = state(handle).error?.let(::toErrorMap)

  override fun isPaused(handle: Double): Boolean = state(handle).paused

  override fun isEnded(handle: Double): Boolean = state(handle).ended

  override fun isSeeking(handle: Double): Boolean = state(handle).seeking

  override fun getSource(handle: Double): String = state(handle).currentSrc

  override fun getReadyState(handle: Double): Double = state(handle).readyState.toDouble()

  override fun getContentData(handle: Double): WritableMap = toContentDataMap(state(handle).contentData)

  override fun getPlaybackRate(handle: Double): Double = state(handle).playbackRate

  override fun getAudioTracks(handle: Double): WritableArray =
    Arguments.createArray().apply { state(handle).audioTracks.forEach { pushMap(toAudioTrackMap(it)) } }

  override fun getVideoRenditions(handle: Double): WritableArray =
    Arguments.createArray().apply { state(handle).videoRenditions.forEach { pushMap(toVideoRenditionMap(it)) } }

  override fun invalidate() {
    registry.onEvent = null
    registry.releaseAll()
    super.invalidate()
  }

  private fun emitPlayerEvent(handle: Int, event: PlayerEvent) {
    emitOnPlayerEvent(
      Arguments.createMap().apply {
        putInt("handle", handle)
        putString("type", event.type.jsName)
        event.currentTime?.let { putDouble("currentTime", it) }
        event.duration?.let { putDouble("duration", it) }

        event.buffered?.let { putArray("buffered", toTimeRangesArray(it)) }
        event.error?.let { putMap("error", toErrorMap(it)) }
      }
    )
  }

  private fun command(handle: Double, block: (PlayerEngine) -> Unit): Boolean =
    registry.engine(handle.toInt())?.also(block) != null

  private fun state(handle: Double): PlayerState = registry.state(handle.toInt())

  companion object {
    const val NAME = "VideoJSEngineStore"
  }
}

private fun toTimeRangesArray(ranges: List<PlayerTimeRange>): WritableArray =
  Arguments.createArray().apply {
    ranges.forEach { range ->
      pushMap(
        Arguments.createMap().apply {
          putDouble("start", range.start)
          putDouble("end", range.end)
        }
      )
    }
  }

private fun toErrorMap(error: PlayerError): WritableMap =
  Arguments.createMap().apply {
    putInt("code", error.code)
    putString("message", error.message)
  }

private fun toContentDataMap(contentData: PlayerContentData): WritableMap =
  Arguments.createMap().apply {
    contentData.title?.let { putString("title", it) }
    contentData.poster?.let { putString("poster", it) }
  }

private fun toVideoRenditionMap(rendition: PlayerVideoRendition): WritableMap =
  Arguments.createMap().apply {
    putString("id", rendition.id)
    rendition.width?.let { putInt("width", it) }
    rendition.height?.let { putInt("height", it) }
    rendition.bitrate?.let { putInt("bitrate", it) }
    rendition.frameRate?.let { putDouble("frameRate", it) }
    rendition.codec?.let { putString("codec", it) }
    putBoolean("selected", rendition.selected)
    putBoolean("active", rendition.active)
  }

private fun toAudioTrackMap(track: PlayerAudioTrack): WritableMap =
  Arguments.createMap().apply {
    putString("id", track.id)
    putString("kind", track.kind)
    putString("label", track.label)
    putString("language", track.language)
    putBoolean("enabled", track.enabled)
  }
