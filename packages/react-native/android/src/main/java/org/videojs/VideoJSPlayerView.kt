package org.videojs

import android.content.Context
import android.graphics.Color
import android.view.SurfaceView
import android.widget.FrameLayout
import kotlin.math.roundToInt

/**
 * A window onto an engine owned by [VideoJSEngineStoreModule]. Holds no
 * playback state and issues no commands — it registers its surface with the
 * engine for the handle it is given and renders whatever that engine plays.
 *
 * The surface is fitted to the video's aspect ratio and centered, letterboxing
 * like `AVLayerVideoGravityResizeAspect` on iOS.
 */
class VideoJSPlayerView internal constructor(
  context: Context,
  private val registry: PlayerRegistry,
) : FrameLayout(context), PlayerSurface {
  override val surfaceView = SurfaceView(context)

  private var handle: Int? = null
  private var videoAspectRatio = 0f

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
    onVideoAspectRatioChanged(0f)
    next?.let { registry.engine(it)?.attachSurface(this) }
  }

  override fun onVideoAspectRatioChanged(aspectRatio: Float) {
    if (aspectRatio == videoAspectRatio) return

    videoAspectRatio = aspectRatio
    requestLayout()
  }

  // Our own size always comes from React Native as an exact spec; only the
  // surface's is ours to choose. An unknown ratio fills the view.
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val viewWidth = MeasureSpec.getSize(widthMeasureSpec)
    val viewHeight = MeasureSpec.getSize(heightMeasureSpec)
    var surfaceWidth = viewWidth
    var surfaceHeight = viewHeight

    if (videoAspectRatio > 0f && viewWidth > 0 && viewHeight > 0) {
      if (viewWidth.toFloat() / viewHeight > videoAspectRatio) {
        surfaceWidth = (viewHeight * videoAspectRatio).roundToInt()
      } else {
        surfaceHeight = (viewWidth / videoAspectRatio).roundToInt()
      }
    }

    surfaceView.measure(
      MeasureSpec.makeMeasureSpec(surfaceWidth, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(surfaceHeight, MeasureSpec.EXACTLY)
    )
    setMeasuredDimension(viewWidth, viewHeight)
  }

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
