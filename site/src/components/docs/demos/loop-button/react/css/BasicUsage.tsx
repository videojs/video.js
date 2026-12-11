import { Container, createPlayer, LoopButton } from '@videojs/react';
import { Video, videoFeatures } from '@videojs/react/video';

const { Player } = createPlayer({ features: videoFeatures });

export default function BasicUsage() {
  return (
    <Player>
      <Container className="react-loop-button-basic">
        <Video src="{{VJS10_DEMO_VIDEO_MP4}}" autoPlay muted playsInline />
        <LoopButton
          className="react-loop-button-basic__button"
          render={(props, state) => <button {...props}>{state.loop ? 'Loop on' : 'Loop off'}</button>}
        />
      </Container>
    </Player>
  );
}
