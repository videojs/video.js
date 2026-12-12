package org.videojs

import android.content.Context
import android.graphics.Color
import android.util.Size
import android.view.SurfaceView
import android.widget.FrameLayout
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** CSS `object-fit`, as the `objectFit` prop spells it. */
internal enum class ObjectFit(val jsName: String) {
  CONTAIN("contain"),
  COVER("cover"),
  FILL("fill"),
  NONE("none"),
  SCALE_DOWN("scale-down");

  companion object {
    fun fromJs(value: String?): ObjectFit = entries.firstOrNull { it.jsName == value } ?: CONTAIN
  }
}

/**
 * A window onto an engine owned by [VideoJSEngineStoreModule]. Holds no
 * playback state and issues no commands — it registers its surface with the
 * engine for the handle it is given and renders whatever that engine plays.
 *
 * The surface is sized and centered for [objectFit], and the video stretches to
 * whatever size the surface is. `none` and `scale-down` map one video pixel to
 * one screen pixel.
 */
class VideoJSPlayerView internal constructor(
  context: Context,
  private val registry: PlayerRegistry,
) : FrameLayout(context), PlayerSurface {
  override val surfaceView = SurfaceView(context)

  private var handle: Int? = null
  private var videoSize = Size(0, 0)
  private var objectFit = ObjectFit.CONTAIN

  private val measureAndLayout = Runnable {
    measure(
      MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
    )
    layout(left, top, right, bottom)
  }

  init {
    setBackgroundColor(Color.BLACK)
    addView(surfaceView)
  }

  fun setHandle(next: Int?) {
    if (next == handle) return

    handle?.let { registry.engine(it)?.detachSurface(this) }
    handle = next
    onVideoSizeChanged(Size(0, 0))
    next?.let { registry.engine(it)?.attachSurface(this) }
  }

  internal fun setObjectFit(next: ObjectFit) {
    if (next == objectFit) return

    objectFit = next
    requestLayout()
  }

  override fun onVideoSizeChanged(size: Size) {
    if (size == videoSize) return

    videoSize = size
    requestLayout()
  }

  // Our own size always comes from React Native as an exact spec; only the
  // surface's is ours to choose.
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val viewWidth = MeasureSpec.getSize(widthMeasureSpec)
    val viewHeight = MeasureSpec.getSize(heightMeasureSpec)
    val surface = fitSurface(objectFit, Size(viewWidth, viewHeight), videoSize)

    surfaceView.measure(
      MeasureSpec.makeMeasureSpec(surface.width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(surface.height, MeasureSpec.EXACTLY)
    )
    setMeasuredDimension(viewWidth, viewHeight)
  }

  // A surface larger than the view (`cover`, or `none` with a large video)
  // gets a negative offset and is clipped by the parent.
  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    val surfaceLeft = (right - left - surfaceView.measuredWidth) / 2
    val surfaceTop = (bottom - top - surfaceView.measuredHeight) / 2

    surfaceView.layout(
      surfaceLeft,
      surfaceTop,
      surfaceLeft + surfaceView.measuredWidth,
      surfaceTop + surfaceView.measuredHeight
    )
  }

  // React Native drives layout from the shadow tree and discards requests that
  // originate below a Fabric view, so the SurfaceView child would never be
  // re-laid-out on its own. Force a pass ourselves.
  override fun requestLayout() {
    super.requestLayout()
    removeCallbacks(measureAndLayout)
    post(measureAndLayout)
  }
}

/** The surface size for [video] in [view], both in pixels. An unknown video size fills the view. */
internal fun fitSurface(objectFit: ObjectFit, view: Size, video: Size): Size {
  if (video.width <= 0 || video.height <= 0 || view.width <= 0 || view.height <= 0) return view

  val containScale = min(view.width.toFloat() / video.width, view.height.toFloat() / video.height)
  val scale = when (objectFit) {
    ObjectFit.FILL -> return view
    ObjectFit.CONTAIN -> containScale
    ObjectFit.COVER -> max(view.width.toFloat() / video.width, view.height.toFloat() / video.height)
    ObjectFit.NONE -> 1f
    ObjectFit.SCALE_DOWN -> min(1f, containScale)
  }

  return Size((video.width * scale).roundToInt(), (video.height * scale).roundToInt())
}
