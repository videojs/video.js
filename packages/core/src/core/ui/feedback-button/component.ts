import { defineComponent } from 'vjsc/components';

import type { FeedbackButtonProps } from './core';
import { FeedbackButtonDataAttrs } from './data';

export default defineComponent<FeedbackButtonProps>({
  name: 'FeedbackButton',
  dataAttrs: FeedbackButtonDataAttrs,
});
