import { defineComponent } from 'vjsc/components';

import type { StatsItemProps } from '../stats/core';
import { StatsPanelDataAttrs } from './data';

export default defineComponent({
  name: 'StatsPanel',
  root: 'Root',
  parts: {
    Root: defineComponent(),
    Item: defineComponent<StatsItemProps>(),
    Label: defineComponent(),
    Value: defineComponent(),
    Graph: defineComponent(),
    Copy: defineComponent(),
    Diagnostics: defineComponent(),
  },
  dataAttrs: StatsPanelDataAttrs,
});
