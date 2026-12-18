#import "VideoJSPlayerView.h"

#import "VideoJSSwift.h"

#import <react/renderer/components/VideoJSSpec/ComponentDescriptors.h>
#import <react/renderer/components/VideoJSSpec/Props.h>
#import <react/renderer/components/VideoJSSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

/// CSS `object-fit`, as the `objectFit` prop spells it.
typedef NS_ENUM(NSInteger, VideoJSObjectFit) {
  VideoJSObjectFitContain,
  VideoJSObjectFitCover,
  VideoJSObjectFitFill,
  VideoJSObjectFitNone,
  VideoJSObjectFitScaleDown,
};

static VideoJSObjectFit VideoJSObjectFitFromProp(VideoJSPlayerViewObjectFit value)
{
  switch (value) {
    case VideoJSPlayerViewObjectFit::Contain:
      return VideoJSObjectFitContain;
    case VideoJSPlayerViewObjectFit::Cover:
      return VideoJSObjectFitCover;
    case VideoJSPlayerViewObjectFit::Fill:
      return VideoJSObjectFitFill;
    case VideoJSPlayerViewObjectFit::None:
      return VideoJSObjectFitNone;
    case VideoJSPlayerViewObjectFit::ScaleDown:
      return VideoJSObjectFitScaleDown;
  }
}

/// The surface size for `video` in `view`, both in pixels. An unknown video
/// size fills the view. Kept in step with `fitSurface` in
/// `android/.../VideoJSPlayerView.kt`.
static CGSize VideoJSFitSurface(VideoJSObjectFit objectFit, CGSize view, CGSize video)
{
  if (video.width <= 0 || video.height <= 0 || view.width <= 0 || view.height <= 0) {
    return view;
  }

  CGFloat containScale = MIN(view.width / video.width, view.height / video.height);
  CGFloat scale;

  switch (objectFit) {
    case VideoJSObjectFitFill:
      return view;
    case VideoJSObjectFitContain:
      scale = containScale;
      break;
    case VideoJSObjectFitCover:
      scale = MAX(view.width / video.width, view.height / video.height);
      break;
    case VideoJSObjectFitNone:
      scale = 1;
      break;
    case VideoJSObjectFitScaleDown:
      scale = MIN(1, containScale);
      break;
  }

  return CGSizeMake(video.width * scale, video.height * scale);
}

/// `AVPlayerLayer` has to be the backing layer of whatever view hosts it, so it
/// can't be the component view's own — RCTViewComponentView uses that layer for
/// borders and backgrounds.
@interface VideoJSPlayerSurface : UIView
@property (nonatomic, readonly) AVPlayerLayer *playerLayer;
@end

@implementation VideoJSPlayerSurface

+ (Class)layerClass
{
  return AVPlayerLayer.class;
}

- (AVPlayerLayer *)playerLayer
{
  return (AVPlayerLayer *)self.layer;
}

@end

static void *VideoJSPresentationSizeContext = &VideoJSPresentationSizeContext;
static NSString *const VideoJSPresentationSizeKeyPath = @"player.currentItem.presentationSize";

/// Clips the surface and sizes it for `objectFit`, the way the Android view
/// sizes its `SurfaceView`. The layer stretches the video to whatever frame it
/// gets, so the frame alone decides the shape. `none` and `scale-down` map one
/// video pixel to one screen pixel.
///
/// The video's size comes from the item the layer is drawing. Only the engine's
/// top layer has a player, and a lower one has nothing to size until it takes
/// over, which the observation also reports.
@interface VideoJSPlayerFrame : UIView
@property (nonatomic, readonly) VideoJSPlayerSurface *surface;
@property (nonatomic) VideoJSObjectFit objectFit;
@end

@implementation VideoJSPlayerFrame {
  CGSize _videoSize;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _surface = [[VideoJSPlayerSurface alloc] init];
    _surface.playerLayer.videoGravity = AVLayerVideoGravityResize;

    self.backgroundColor = UIColor.blackColor;
    self.clipsToBounds = YES;
    [self addSubview:_surface];

    [_surface.playerLayer addObserver:self
                           forKeyPath:VideoJSPresentationSizeKeyPath
                              options:NSKeyValueObservingOptionInitial | NSKeyValueObservingOptionNew
                              context:VideoJSPresentationSizeContext];
  }

  return self;
}

- (void)dealloc
{
  [_surface.playerLayer removeObserver:self
                            forKeyPath:VideoJSPresentationSizeKeyPath
                               context:VideoJSPresentationSizeContext];
}

- (void)observeValueForKeyPath:(NSString *)keyPath
                      ofObject:(id)object
                        change:(NSDictionary<NSKeyValueChangeKey, id> *)change
                       context:(void *)context
{
  if (context != VideoJSPresentationSizeContext) {
    [super observeValueForKeyPath:keyPath ofObject:object change:change context:context];
    return;
  }

  // A nil link in the path reports NSNull: no item, so no size.
  id value = change[NSKeyValueChangeNewKey];
  CGSize size = [value isKindOfClass:NSValue.class] ? [value CGSizeValue] : CGSizeZero;

  if (NSThread.isMainThread) {
    [self setVideoSize:size];
  } else {
    __weak VideoJSPlayerFrame *weakSelf = self;
    dispatch_async(dispatch_get_main_queue(), ^{
      [weakSelf setVideoSize:size];
    });
  }
}

- (void)setVideoSize:(CGSize)size
{
  if (CGSizeEqualToSize(size, _videoSize)) {
    return;
  }

  _videoSize = size;
  [self setNeedsLayout];
}

- (void)setObjectFit:(VideoJSObjectFit)objectFit
{
  if (objectFit == _objectFit) {
    return;
  }

  _objectFit = objectFit;
  [self setNeedsLayout];
}

// The scale can differ between screens.
- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self setNeedsLayout];
}

- (void)layoutSubviews
{
  [super layoutSubviews];

  CGFloat scale = self.traitCollection.displayScale > 0 ? self.traitCollection.displayScale : UIScreen.mainScreen.scale;
  CGSize bounds = self.bounds.size;
  CGSize view = CGSizeMake(bounds.width * scale, bounds.height * scale);
  CGSize surface = VideoJSFitSurface(_objectFit, view, _videoSize);
  CGSize frame = CGSizeMake(surface.width / scale, surface.height / scale);

  _surface.frame = CGRectMake((bounds.width - frame.width) / 2, (bounds.height - frame.height) / 2, frame.width, frame.height);
}

@end

@implementation VideoJSPlayerView {
  VideoJSPlayerFrame *_frame;
  NSInteger _handle;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<VideoJSPlayerViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const VideoJSPlayerViewProps>();
    _props = defaultProps;

    _frame = [[VideoJSPlayerFrame alloc] init];
    self.contentView = _frame;
  }

  return self;
}

- (void)dealloc
{
  [self bindHandle:0];
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &newViewProps = *std::static_pointer_cast<VideoJSPlayerViewProps const>(props);

  [self bindHandle:newViewProps.playerHandle];
  _frame.objectFit = VideoJSObjectFitFromProp(newViewProps.objectFit);

  [super updateProps:props oldProps:oldProps];
}

- (void)prepareForRecycle
{
  [self bindHandle:0];
  [super prepareForRecycle];
}

- (void)bindHandle:(NSInteger)next
{
  if (next == _handle) {
    return;
  }

  VideoJSPlayerRegistry *registry = VideoJSPlayerRegistry.sharedRegistry;

  [[registry engineForHandle:_handle] detachLayer:_frame.surface.playerLayer];
  _handle = next;
  [[registry engineForHandle:next] attachLayer:_frame.surface.playerLayer];
}

@end
