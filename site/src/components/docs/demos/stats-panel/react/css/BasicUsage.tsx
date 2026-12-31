import { Container, StatsButton, StatsPanel, createPlayer } from '@videojs/react';
import { Video, videoFeatures } from '@videojs/react/video';

const { Player } = createPlayer({ features: videoFeatures });

export default function BasicUsage() {
  return (
    <Player>
      <Container className="react-stats-panel-basic">
        <Video src="{{VJS10_DEMO_VIDEO_MP4}}" autoPlay muted playsInline loop />
        <StatsPanel.Root className="react-stats-panel-basic__panel">
          <StatsButton action="close" className="react-stats-panel-basic__close">
            Close
          </StatsButton>
          <StatsPanel.Item stat="url" className="react-stats-panel-basic__item">
            <StatsPanel.Label />
            <StatsPanel.Value className="react-stats-panel-basic__value" />
            <StatsPanel.Copy className="react-stats-panel-basic__copy" />
          </StatsPanel.Item>
          <StatsPanel.Item stat="viewport" className="react-stats-panel-basic__item">
            <StatsPanel.Label />
            <StatsPanel.Value className="react-stats-panel-basic__value" />
          </StatsPanel.Item>
          <StatsPanel.Item stat="resolution" className="react-stats-panel-basic__item">
            <StatsPanel.Label />
            <StatsPanel.Value className="react-stats-panel-basic__value" />
          </StatsPanel.Item>
          <StatsPanel.Item stat="frames" className="react-stats-panel-basic__item">
            <StatsPanel.Label />
            <StatsPanel.Value className="react-stats-panel-basic__value" />
          </StatsPanel.Item>
          <StatsPanel.Item stat="buffer" className="react-stats-panel-basic__item">
            <StatsPanel.Label />
            <StatsPanel.Value className="react-stats-panel-basic__value" />
            <StatsPanel.Graph className="react-stats-panel-basic__graph" />
          </StatsPanel.Item>
        </StatsPanel.Root>
        <StatsButton action="open" className="react-stats-panel-basic__button">
          Show stats
        </StatsButton>
      </Container>
    </Player>
  );
}
