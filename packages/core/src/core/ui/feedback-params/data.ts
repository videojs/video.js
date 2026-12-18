import type { MediaFeatureAvailability } from '@videojs/media';

import type { StateAttrMap } from '../types';

/**
 * State the feedback item reflects onto its link.
 *
 * @internal
 */
export interface FeedbackParamsState {
  /** `unavailable` when the skin turns the item off, so menus hide it and skip it, as they do other unavailable items. */
  availability: MediaFeatureAvailability;
}

/** @internal */
export const FeedbackParamsDataAttrs = {
  /** Indicates whether the feedback item is shown (`available`) or turned off (`unavailable`). */
  availability: 'data-availability',
} as const satisfies StateAttrMap<FeedbackParamsState>;
