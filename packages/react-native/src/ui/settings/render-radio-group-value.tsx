import type { RadioOptionsState } from '@videojs/core';
import { translateText } from '@videojs/core/i18n';
import { isUndefined } from '@videojs/utils/predicate';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import type { SettingValueContext } from './create-setting-row';

/**
 * Shows the selected option's label for a radio-group core (quality, audio track, playback rate), as the web's
 * `*RadioGroup.Value` does. Renders `null`, hiding the row, when the group is `hidden` or nothing is selected.
 *
 * @internal
 */
export function renderRadioGroupValue(state: RadioOptionsState, { style }: SettingValueContext): ReactNode | null {
  if (state.hidden) return null;

  const selected = state.options.find((option) => option.value === state.value);
  if (isUndefined(selected)) return null;

  return (
    <Text numberOfLines={1} style={style}>
      {translateText(selected.label, selected.labelParams)}
    </Text>
  );
}
