import { HyperFramesVideo } from '../../media/hyperframes-video';
import { safeDefine } from '../../registration/safe-define';

export type {
  HyperFramesAdapter,
  HyperFramesAdapterProps,
  HyperFramesContent,
  HyperFramesDocumentSource,
  HyperFramesInlineSource,
  HyperFramesMount,
  HyperFramesSource,
  HyperFramesSourceBase,
  HyperFramesTimeline,
  HyperFramesTimelineFactory,
} from '@videojs/hyperframes-video';

/** @experimental */
export class HyperFramesVideoElement extends HyperFramesVideo {
  static readonly tagName = 'hyperframes-video';
}

safeDefine(HyperFramesVideoElement);

declare global {
  interface HTMLElementTagNameMap {
    [HyperFramesVideoElement.tagName]: HyperFramesVideoElement;
  }
}
