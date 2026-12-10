import { Container, Stats, createPlayer } from '@videojs/react';
import { Video, videoFeatures } from '@videojs/react/video';

const { Player } = createPlayer({ features: videoFeatures });

export default function BasicUsage() {
  return (
    <Player>
      <Container className="react-stats-basic">
        <Video src="{{VJS10_DEMO_VIDEO_MP4}}" autoPlay muted playsInline loop />
        <Stats.Root className="react-stats-basic__stats">
          <Stats.Item stat="buffer" className="react-stats-basic__item">
            <Stats.Label />
            <Stats.Value />
            <Stats.Graph className="react-stats-basic__graph" />
          </Stats.Item>
        </Stats.Root>
      </Container>
    </Player>
  );
}
