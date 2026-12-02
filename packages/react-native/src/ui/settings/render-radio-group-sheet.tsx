import type { RadioOptionsState } from '@videojs/core';
import { translateText } from '@videojs/core/i18n';
import { CheckIcon } from '@videojs/icons/react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SheetHeading, useSheetColors } from './bottom-sheet';
import type { SettingSheetContext } from './create-setting-row';

/** The part of a radio-group core the sheet acts through. */
interface RadioGroupCore<Media> {
  selectValue(media: Media, value: string): void;
}

/**
 * Lists a radio-group core's options (quality, audio track, playback rate) under the setting's name, with the selected
 * one checked, as the web's `*RadioGroup.Options` submenu does. Choosing an option selects it through the core and
 * closes the sheet, back to the settings sheet showing the new value.
 *
 * @internal
 */
export function renderRadioGroupSheet<Media>(
  context: SettingSheetContext<Media, RadioOptionsState, RadioGroupCore<Media>>
): ReactNode {
  return <RadioGroupSheet {...context} />;
}

const CHECK_SIZE = 20;

function RadioGroupSheet<Media>({
  label,
  core,
  media,
  state,
  close,
}: SettingSheetContext<Media, RadioOptionsState, RadioGroupCore<Media>>): ReactNode {
  const colors = useSheetColors();

  return (
    <View style={styles.root}>
      <SheetHeading>{label}</SheetHeading>
      <View role="radiogroup" aria-label={label}>
        {state.options.map((option) => {
          const checked = option.value === state.value;
          const disabled = state.disabled || option.disabled;
          const optionLabel = translateText(option.label, option.labelParams);
          const ariaLabel = option.ariaLabel ? translateText(option.ariaLabel, option.ariaLabelParams) : undefined;

          return (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={checked}
              aria-disabled={disabled}
              aria-label={ariaLabel}
              disabled={disabled}
              onPress={() => {
                if (!checked) core.selectValue(media, option.value);

                close();
              }}
              style={({ pressed }) => [
                styles.option,
                { borderTopColor: colors.separator },
                pressed && { backgroundColor: colors.separator },
                disabled && styles.disabled,
              ]}
            >
              <Text numberOfLines={1} style={[styles.label, { color: colors.label }, checked && styles.checked]}>
                {optionLabel}
              </Text>
              {checked && <CheckIcon color={colors.label} width={CHECK_SIZE} height={CHECK_SIZE} aria-hidden />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 20,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  label: {
    flex: 1,
    fontSize: 17,
    fontWeight: '400',
  },
  checked: {
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.4,
  },
});
