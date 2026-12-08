import { defineComponent } from 'vjsc/components';

import type { ShowControlsButtonProps } from './core';
import { ShowControlsButtonDataAttrs } from './data';

export default defineComponent<ShowControlsButtonProps>({
  name: 'ShowControlsButton',
  dataAttrs: ShowControlsButtonDataAttrs,
});
