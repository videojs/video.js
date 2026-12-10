import { Container, StatsButton, StatsPanel, createPlayer } from '@videojs/react';
import { Video, videoFeatures } from '@videojs/react/video';

const { Player } = createPlayer({ features: videoFeatures });

export default function BasicUsage() {
  return (
    <Player>
      <Container className="react-stats-button-basic">
        <Video src="{{VJS10_DEMO_VIDEO_MP4}}" autoPlay muted playsInline loop />
        <StatsPanel.Root className="react-stats-button-basic__panel">
          <StatsPanel.Item stat="resolution" className="react-stats-button-basic__item">
            <StatsPanel.Label />
            <StatsPanel.Value />
          </StatsPanel.Item>
          <StatsPanel.Item stat="buffer" className="react-stats-button-basic__item">
            <StatsPanel.Label />
            <StatsPanel.Value />
          </StatsPanel.Item>
        </StatsPanel.Root>
        <StatsButton
          className="react-stats-button-basic__button"
          render={(props, state) => <button {...props}>{state.open ? 'Hide stats' : 'Show stats'}</button>}
        />
      </Container>
    </Player>
  );
}
