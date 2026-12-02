import { AudioTrackRadioGroupCore, PlaybackRateRadioGroupCore, QualityRadioGroupCore } from '@videojs/core';
import { translateText } from '@videojs/core/i18n';
import { audioText, qualityText, settingsText, speedText } from '@videojs/core/i18n/text/menu';
import { SpeechIcon, SpeedIcon, SwitchesIcon } from '@videojs/icons/react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { selectAudioTrack, selectPlaybackRate, selectQuality } from '../../store/selectors';
import { SheetHeading } from './bottom-sheet';
import { createSettingRow } from './create-setting-row';
import { renderRadioGroupSheet } from './render-radio-group-sheet';
import { renderRadioGroupValue } from './render-radio-group-value';

// The web's settings submenus, with the icons their triggers show. Each opens a sheet of its options.
const QualityRow = createSettingRow({
  displayName: 'QualityRow',
  label: qualityText,
  Icon: SwitchesIcon,
  selector: selectQuality,
  core: QualityRadioGroupCore,
  renderValue: renderRadioGroupValue,
  renderSheet: renderRadioGroupSheet,
});

const AudioTrackRow = createSettingRow({
  displayName: 'AudioTrackRow',
  label: audioText,
  Icon: SpeechIcon,
  selector: selectAudioTrack,
  core: AudioTrackRadioGroupCore,
  renderValue: renderRadioGroupValue,
  renderSheet: renderRadioGroupSheet,
});

const PlaybackRateRow = createSettingRow({
  displayName: 'PlaybackRateRow',
  label: speedText,
  Icon: SpeedIcon,
  selector: selectPlaybackRate,
  core: PlaybackRateRadioGroupCore,
  renderValue: renderRadioGroupValue,
  renderSheet: renderRadioGroupSheet,
});

export interface SettingsSheetContentProps extends Omit<ViewProps, 'children'> {}

/**
 * The settings sheet's rows: each setting the player offers, beside its current value. The react-native counterpart of
 * the web's `VideoSettingsMenu`, in its order: quality, audio, then speed. Each row hides itself when the player or the
 * media offers no choice; pressing one opens a sheet to change it.
 *
 * @internal
 */
export function SettingsSheetContent({ style, ...props }: SettingsSheetContentProps): ReactNode {
  return (
    <View style={[styles.root, style]} {...props}>
      <SheetHeading>{translateText(settingsText)}</SheetHeading>
      <QualityRow />
      <AudioTrackRow />
      <PlaybackRateRow />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 20,
  },
});
