import { defineComponent } from 'vjsc/components';

import type { StatsButtonProps } from './core';
import { StatsButtonDataAttrs } from './data';

export default defineComponent<StatsButtonProps>({
  name: 'StatsButton',
  dataAttrs: StatsButtonDataAttrs,
});
