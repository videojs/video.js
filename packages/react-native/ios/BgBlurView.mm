#import "BgBlurView.h"

#import <react/renderer/components/VideoJSSpec/ComponentDescriptors.h>
#import <react/renderer/components/VideoJSSpec/Props.h>
#import <react/renderer/components/VideoJSSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@implementation BgBlurView {
  UIVisualEffectView *_effectView;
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

    UIBlurEffect *blurEffect = [UIBlurEffect effectWithStyle:UIBlurEffectStyleSystemUltraThinMaterialDark];
    _effectView = [[UIVisualEffectView alloc] initWithEffect:blurEffect];
    _effectView.frame = self.bounds;
    _effectView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;

    [self addSubview:_effectView];
  }

  return self;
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
