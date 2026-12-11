import { defineComponent } from 'vjsc/components';

import type { LoopButtonProps } from './core';
import { LoopButtonDataAttrs } from './data';

export default defineComponent<LoopButtonProps>({
  name: 'LoopButton',
  dataAttrs: LoopButtonDataAttrs,
});
