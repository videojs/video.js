import { Box, type Props } from 'vjsc/components';

import { ButtonTooltip } from '../../../../components/buttons/button-tooltip';
import { PlayButton } from '../../../../components/buttons/play-button';
import { BufferingIndicator } from '../../../../components/display/buffering-indicator';
import styles from './play-button.styles';

export function AudioPlayButton({ className, ...props }: Props = {}) {
  return (
    <Box className={[styles.root, className]} {...props}>
      <BufferingIndicator className={styles.bufferingIndicator} />
      <ButtonTooltip boundary="viewport" side="top">
        <PlayButton iconClassName={styles.icon} />
      </ButtonTooltip>
    </Box>
  );
}
