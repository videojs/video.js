import { Container, ShowControlsButton, createPlayer } from '@videojs/react';
import { Video, videoFeatures } from '@videojs/react/video';

const { Player } = createPlayer({ features: videoFeatures });

export default function BasicUsage() {
  return (
    <Player>
      <Container className="react-show-controls-button-basic">
        <Video src="{{VJS10_DEMO_VIDEO_MP4}}" autoPlay muted playsInline loop />
        <ShowControlsButton
          className="react-show-controls-button-basic__button"
          render={(props, state) => (
            <button {...props}>{state.controls === true ? 'Hide controls' : 'Show controls'}</button>
          )}
        />
      </Container>
    </Player>
  );
}
