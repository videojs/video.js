import * as $ from '@videojs/core/vjsc';
import { CloseIcon } from '@videojs/icons/vjsc';
import type { Props } from 'vjsc/components';

import type { SkinComponentDescription } from '../../meta';
import buttonStyles from '../../styles/buttons/button.styles';
import styles from '../../styles/display/stats-panel.styles';
import { Button } from '../buttons/button';

export function StatsPanel({ className, ...props }: Props = {}) {
  return (
    <$.StatsPanel.Root className={[styles.root, className]} {...props}>
      <$.StatsButton action="close" $render={Button} className={styles.close}>
        <CloseIcon className={buttonStyles.icon} />
      </$.StatsButton>
      <$.StatsPanel.Item stat="engine" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="url" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={[styles.value, styles.url]} />
        <$.StatsPanel.Copy className={styles.copy} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="viewport" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="resolution" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="frames" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="rendition" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="codecs" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="bandwidth" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
        <$.StatsPanel.Graph className={styles.graph} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="downloaded" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
        <$.StatsPanel.Graph className={styles.graph} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="buffer" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
        <$.StatsPanel.Graph className={styles.graph} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="latency" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="startup" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Item stat="stalls" className={styles.item}>
        <$.StatsPanel.Label className={styles.label} />
        <$.StatsPanel.Value className={styles.value} />
      </$.StatsPanel.Item>
      <$.StatsPanel.Diagnostics className={styles.diagnostics}>
        <$.StatsPanel.Item className={styles.item}>
          <$.StatsPanel.Label className={styles.label} />
          <$.StatsPanel.Value className={styles.value} />
          <$.StatsPanel.Copy className={styles.copy} />
        </$.StatsPanel.Item>
      </$.StatsPanel.Diagnostics>
    </$.StatsPanel.Root>
  );
}

export const meta = {
  title: 'Stats Panel',
  description: 'Playback diagnostics, opened from the context menu.',
} as const satisfies SkinComponentDescription;
