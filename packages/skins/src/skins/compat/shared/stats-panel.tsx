import * as $ from '@videojs/core/vjsc';
import { CloseIcon } from '@videojs/icons/vjsc';

import { Button } from './button';
import buttonStyles from './button.styles';
import statsPanelStyles from './stats-panel.styles';

export function StatsPanel() {
  return (
    <$.StatsPanel.Root className={statsPanelStyles.root}>
      <$.StatsButton action="close" $render={Button} className={statsPanelStyles.close}>
        <CloseIcon className={buttonStyles.icon} />
      </$.StatsButton>
      <$.StatsPanel.Item stat="engine" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="url" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={[statsPanelStyles.value, statsPanelStyles.url]} />
        <$.StatsPanel.Copy className={statsPanelStyles.copy} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="viewport" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="resolution" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="frames" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="rendition" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="codecs" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="bandwidth" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
        <$.StatsPanel.Graph className={statsPanelStyles.graph} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="downloaded" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
        <$.StatsPanel.Graph className={statsPanelStyles.graph} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="buffer" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
        <$.StatsPanel.Graph className={statsPanelStyles.graph} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="latency" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="startup" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="stalls" className={statsPanelStyles.item}>
        <$.StatsPanel.Label className={statsPanelStyles.label} />
        <$.StatsPanel.Value className={statsPanelStyles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Diagnostics className={statsPanelStyles.diagnostics}>
        <$.StatsPanel.Item className={statsPanelStyles.item}>
          <$.StatsPanel.Label className={statsPanelStyles.label} />
          <$.StatsPanel.Value className={statsPanelStyles.value} />
          <$.StatsPanel.Copy className={statsPanelStyles.copy} />
        </$.StatsPanel.Item>
      </$.StatsPanel.Diagnostics>
    </$.StatsPanel.Root>
  );
}
