import { HyperFramesVideo } from '@videojs/react/media/hyperframes-video';
import { VideoPlayer, VideoSkin } from '@videojs/react/video';

import '@videojs/react/video/skin.css';

export default function BasicUsage() {
  return (
    <VideoPlayer>
      <VideoSkin className="react-hyperframes-video-basic">
        <HyperFramesVideo src="{{VJS10_DEMO_HYPERFRAMES}}" playsInline />
      </VideoSkin>
    </VideoPlayer>
  );
}
