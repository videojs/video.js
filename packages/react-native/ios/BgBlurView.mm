#import "BgBlurView.h"

#import <react/renderer/components/VideoJSSpec/ComponentDescriptors.h>
#import <react/renderer/components/VideoJSSpec/Props.h>
#import <react/renderer/components/VideoJSSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@implementation BgBlurView {
  UIVisualEffectView *_effectView;
  BOOL _glass;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<BgBlurViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const BgBlurViewProps>();
    _props = defaultProps;

    _glass = defaultProps->glass;
    _effectView = [[UIVisualEffectView alloc] initWithEffect:[BgBlurView backdropEffectWithGlass:_glass]];
    _effectView.frame = self.bounds;
    _effectView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    // Player chrome is white on dark whatever the app's appearance.
    _effectView.overrideUserInterfaceStyle = UIUserInterfaceStyleDark;

    [self addSubview:_effectView];
  }

  return self;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &oldViewProps = *std::static_pointer_cast<BgBlurViewProps const>(_props);
  const auto &newViewProps = *std::static_pointer_cast<BgBlurViewProps const>(props);

  if (newViewProps.glass != oldViewProps.glass) {
    _glass = newViewProps.glass;
    _effectView.effect = [BgBlurView backdropEffectWithGlass:_glass];
  }

  [super updateProps:props oldProps:oldProps];
}

/// Liquid Glass when asked for and the OS has it, otherwise the thinnest dark material.
+ (UIVisualEffect *)backdropEffectWithGlass:(BOOL)glass
{
#if __IPHONE_OS_VERSION_MAX_ALLOWED >= 260000
  if (@available(iOS 26.0, *)) {
    if (glass) {
      return [UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular];
    }
  }
#endif

  return [UIBlurEffect effectWithStyle:UIBlurEffectStyleSystemUltraThinMaterialDark];
}

// An effect assigned before the view has a window renders a flat stand-in for glass, so rebuild it each time the view
// joins one. Assigning an equal effect is a no-op, which is why it is cleared first.
- (void)didMoveToWindow
{
  [super didMoveToWindow];

  if (self.window) {
    _effectView.effect = nil;
    _effectView.effect = [BgBlurView backdropEffectWithGlass:_glass];
  }
}

// Glass draws its own edge, so it takes the view's corners rather than being clipped to them.
- (void)finalizeUpdates:(RNComponentViewUpdateMask)updateMask
{
  [super finalizeUpdates:updateMask];

  _effectView.layer.cornerRadius = self.layer.cornerRadius;
  _effectView.layer.cornerCurve = self.layer.cornerCurve;
}

// Children belong in the effect view's contentView, where UIKit draws them
// over the blur rather than beneath it.
- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_effectView.contentView insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [childComponentView removeFromSuperview];
}

@end
