#import "BgBlurView.h"

#import <react/renderer/components/VideoJSSpec/ComponentDescriptors.h>
#import <react/renderer/components/VideoJSSpec/Props.h>
#import <react/renderer/components/VideoJSSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@implementation BgBlurView {
  /// Holds the effect view so it can be hidden without UIKit noticing; see `concealEffectForUpdate:`.
  UIView *_host;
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

    _host = [[UIView alloc] initWithFrame:self.bounds];
    _host.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [_host addSubview:_effectView];
    [self addSubview:_host];
  }

  return self;
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &oldViewProps = *std::static_pointer_cast<BgBlurViewProps const>(_props);
  const auto &newViewProps = *std::static_pointer_cast<BgBlurViewProps const>(props);

  if (newViewProps.glass != oldViewProps.glass) {
    _glass = newViewProps.glass;
    [self concealEffectForUpdate:^{
      self->_effectView.effect = [BgBlurView backdropEffectWithGlass:self->_glass];
    }];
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

- (void)willMoveToWindow:(UIWindow *)newWindow
{
  [super willMoveToWindow:newWindow];

  if (newWindow) {
    [self concealEffectForUpdate:nil];
  }
}

/// When glass appears on screen fully visible (joining a window, or getting a new effect), UIKit draws it through an
/// implicit glass group that stays for the view's lifetime and renders a flat, milky material. Glass that appears
/// under a hidden ancestor skips the group. Hiding the host's layer, rather than the view, keeps UIKit from treating
/// the reveal on the next turn as another appearance.
- (void)concealEffectForUpdate:(void (^_Nullable)(void))update
{
  CALayer *hostLayer = _host.layer;

  hostLayer.hidden = YES;
  if (update) update();
  dispatch_async(dispatch_get_main_queue(), ^{
    hostLayer.hidden = NO;
  });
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
