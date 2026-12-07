import { defineComponent } from 'vjsc/components';

import type { ControlsButtonProps } from './core';
import { ControlsButtonDataAttrs } from './data';

export default defineComponent<ControlsButtonProps>({
  name: 'ControlsButton',
  dataAttrs: ControlsButtonDataAttrs,
});
