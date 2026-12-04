import { type Text as I18nText, translateText } from '@videojs/core/i18n';
import { ChevronIcon } from '@videojs/icons/react-native';
import type { Selector } from '@videojs/store';
import { isNil, isUndefined } from '@videojs/utils/predicate';
import type { ComponentType, ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, Text, type TextStyle } from 'react-native';
import type { SvgProps } from 'react-native-svg';

import { usePlayer } from '../../player/context';
import { BottomSheet, useSheetColors } from './bottom-sheet';

/** A core that turns one feature's media state into the state a setting displays. */
export interface SettingCore<Media, State> {
  setMedia(media: Media): void;
  getState(): State;
}

/** What a value renderer needs to match the row it sits in. */
export interface SettingValueContext {
  /** The row's value text style: right-aligned, lighter, in the secondary color. */
  style: StyleProp<TextStyle>;
}

/**
 * Renders a setting's current value from its core's state, or `null` when there is nothing to choose, which hides the
 * row. One renderer serves every core of a kind, such as `renderRadioGroupValue` for the radio-group cores.
 */
export type SettingValueRenderer<State> = (state: State, context: SettingValueContext) => ReactNode | null;

/** What a sheet renderer needs to show a setting's choices and act on one. */
export interface SettingSheetContext<Media, State, Core> {
  /** The setting's translated name, for the sheet's heading. */
  label: string;
  core: Core;
  /** The feature's current state, to pass back to the core when acting. */
  media: Media;
  state: State;
  /** Closes this sheet, returning to the settings sheet. */
  close: () => void;
}

/**
 * Renders the sheet a row opens to change its setting. One renderer serves every core of a kind, such as
 * `renderRadioGroupSheet` for the radio-group cores.
 */
export type SettingSheetRenderer<Media, State, Core> = (context: SettingSheetContext<Media, State, Core>) => ReactNode;

export interface SettingRowConfig<Media, State, Core extends SettingCore<Media, State>> {
  displayName: string;
  /** The setting's name, translated at render. */
  label: I18nText | string;
  /** The setting's icon, the same one the web's settings menu shows beside it. */
  Icon: ComponentType<SvgProps>;
  /** Selects the feature's state; `undefined` when the player does not compose the feature, which hides the row. */
  selector: Selector<object, Media | undefined>;
  core: new () => Core;
  renderValue: SettingValueRenderer<State>;
  /** The sheet the row opens to change the setting. Without one the row only shows the value. */
  renderSheet?: SettingSheetRenderer<Media, State, Core> | undefined;
}

const ICON_SIZE = 20;
const CHEVRON_SIZE = 16;

/**
 * Creates one row of the settings sheet: an icon and the setting's name, beside its current value.
 *
 * The react-native counterpart of a web settings submenu trigger. With `renderSheet`, pressing the row opens a sheet
 * over the settings sheet to change the setting, as the web's trigger opens a submenu. The row renders nothing until
 * the player composes the feature and its value renderer has a value to show, as the web hides a submenu whose radio
 * group is `hidden`.
 *
 * @internal
 */
export function createSettingRow<Media, State, Core extends SettingCore<Media, State>>(
  config: SettingRowConfig<Media, State, Core>
): () => ReactNode {
  const { displayName, label, Icon, selector, core: CoreClass, renderValue, renderSheet } = config;

  function SettingRow(): ReactNode {
    const media = usePlayer(selector);
    const colors = useSheetColors();
    const [core] = useState(() => new CoreClass());
    const [open, setOpen] = useState(false);

    if (isUndefined(media)) return null;

    core.setMedia(media);

    const state = core.getState();
    const value = renderValue(state, { style: [styles.value, { color: colors.secondaryLabel }] });
    if (isNil(value)) return null;

    const text = translateText(label);
    const close = () => setOpen(false);

    return (
      <>
        {/* Read as one item, "Speed, 1×", rather than two. */}
        <Pressable
          accessible
          role={renderSheet ? 'button' : undefined}
          aria-expanded={renderSheet ? open : undefined}
          disabled={!renderSheet}
          onPress={() => setOpen(true)}
          style={({ pressed }) => [
            styles.row,
            { borderTopColor: colors.separator },
            pressed && { backgroundColor: colors.separator },
          ]}
        >
          <Icon color={colors.label} width={ICON_SIZE} height={ICON_SIZE} />
          <Text numberOfLines={1} style={[styles.label, { color: colors.label }]}>
            {text}
          </Text>
          {value}
          {renderSheet && (
            <ChevronIcon color={colors.secondaryLabel} width={CHEVRON_SIZE} height={CHEVRON_SIZE} aria-hidden />
          )}
        </Pressable>
        {renderSheet && (
          <BottomSheet open={open} onClose={close}>
            {renderSheet({ label: text, core, media, state, close })}
          </BottomSheet>
        )}
      </>
    );
  }

  if (__DEV__) SettingRow.displayName = displayName;

  return SettingRow;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  // The setting carries the row: larger, heavier, and in the primary text color.
  label: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
  },
  value: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '400',
    textAlign: 'right',
  },
});
