package org.videojs

import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.viewmanagers.BgBlurViewManagerDelegate
import com.facebook.react.viewmanagers.BgBlurViewManagerInterface

@ReactModule(name = BgBlurViewManager.NAME)
class BgBlurViewManager : ViewGroupManager<BgBlurView>(), BgBlurViewManagerInterface<BgBlurView> {
  private val mDelegate: ViewManagerDelegate<BgBlurView> = BgBlurViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<BgBlurView>? {
    return mDelegate
  }

  override fun getName(): String {
    return NAME
  }

  public override fun createViewInstance(context: ThemedReactContext): BgBlurView {
    return BgBlurView(context)
  }

  // Android has no blur backdrop yet, so there is nothing for glass to switch.
  @ReactProp(name = "glass", defaultBoolean = true)
  override fun setGlass(view: BgBlurView, value: Boolean) {}

  companion object {
    const val NAME = "BgBlurView"
  }
}
