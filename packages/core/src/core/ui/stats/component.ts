import { defineComponent } from 'vjsc/components';

import { StatsCopyDataAttrs } from './copy';
import type { StatsItemProps } from './core';

export default defineComponent({
  name: 'Stats',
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
  dataAttrs: StatsCopyDataAttrs,
});
