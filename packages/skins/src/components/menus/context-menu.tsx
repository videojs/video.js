import type { ContextMenuProps as CoreProps } from '@videojs/core';
import { muteText, pauseText, playText } from '@videojs/core/i18n/text/buttons';
import { showText as showControlsText } from '@videojs/core/i18n/text/controls';
import { feedbackText, loopText } from '@videojs/core/i18n/text/menu';
import { fullscreenText, pipText } from '@videojs/core/i18n/text/status';
import * as $ from '@videojs/core/vjsc';
import {
  CheckIcon,
  ControlsIcon,
  FeedbackIcon,
  FullscreenEnterIcon,
  LoopIcon,
  MinusIcon,
  PauseIcon,
  PipEnterIcon,
  PlayIcon,
  VolumeOffIcon,
} from '@videojs/icons/vjsc';
import { type ClassNameValue, type PropsWithChildren, Link, Text } from 'vjsc/components';

import type { SkinComponentDescription } from '../../meta';
import styles from '../../styles/menus/context-menu.styles';
import menuStyles from '../../styles/menus/menu.styles';
import popupStyles from '../../styles/popups/popup.styles';

/** Where the about item links, tagged so videojs.org can tell visits from the player apart. */
const ABOUT_URL = 'https://videojs.org/?utm_source=player&utm_medium=context-menu&utm_campaign=vjs10';

/** The Video.js feedback form. `FeedbackParams` adds details about the player to the link each time the menu opens. */
const FEEDBACK_URL = 'https://videojs.org/feedback';

export interface ContextMenuProps extends CoreProps {
  className?: ClassNameValue;
  /** Whether to show the item that opens the Video.js feedback form. */
  feedback?: boolean | undefined;
}

export function ContextMenu({ children, className, feedback = true, ...props }: PropsWithChildren<ContextMenuProps>) {
  return (
    <$.ContextMenu.Root {...props}>
      <$.ContextMenu.Popup
        keepMounted
        className={[popupStyles.popup, popupStyles.surface, menuStyles.popup, styles.popup, className]}
      >
        <$.ContextMenu.Content className={[menuStyles.content, styles.content]}>
          <$.PlayButton role="menuitem" className={[menuStyles.item, styles.item]}>
            <PlayIcon className={[styles.icon, styles.playLabel]} />
            <PauseIcon className={[styles.icon, styles.pauseLabel]} />
            <Text className={styles.playLabel} token={playText.key}>
              {playText.text}
            </Text>
            <Text className={styles.pauseLabel} token={pauseText.key}>
              {pauseText.text}
            </Text>
          </$.PlayButton>
          <$.ContextMenu.Separator className={[menuStyles.separator, styles.separator]} />
          <$.MuteButton role="menuitemcheckbox" className={[menuStyles.checkboxItem, styles.item]}>
            <VolumeOffIcon className={styles.icon} />
            <Text token={muteText.key}>{muteText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.checkboxItemIndicator}>
              <CheckIcon className={menuStyles.checkboxItemIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.MuteButton>
          <$.LoopButton role="menuitemcheckbox" className={[menuStyles.checkboxItem, styles.item]}>
            <LoopIcon className={styles.icon} />
            <Text token={loopText.key}>{loopText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.checkboxItemIndicator}>
              <CheckIcon className={menuStyles.checkboxItemIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.LoopButton>
          <$.PiPButton role="menuitemcheckbox" className={[menuStyles.checkboxItem, styles.item]}>
            <PipEnterIcon className={styles.icon} />
            <Text token={pipText.key}>{pipText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.checkboxItemIndicator}>
              <CheckIcon className={menuStyles.checkboxItemIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.PiPButton>
          <$.FullscreenButton role="menuitemcheckbox" className={[menuStyles.checkboxItem, styles.item]}>
            <FullscreenEnterIcon className={styles.icon} />
            <Text token={fullscreenText.key}>{fullscreenText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.checkboxItemIndicator}>
              <CheckIcon className={menuStyles.checkboxItemIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.FullscreenButton>
          {/* Mixed while the skin hides the controls until playback starts; selecting it shows them now. */}
          <$.ShowControlsButton role="menuitemcheckbox" className={[menuStyles.checkboxItem, styles.item]}>
            <ControlsIcon className={styles.icon} />
            <Text token={showControlsText.key}>{showControlsText.text}</Text>
            <$.ContextMenu.ItemIndicator
              forceMount
              className={[menuStyles.checkboxItemIndicator, styles.mixedIndicator]}
            >
              <CheckIcon className={[menuStyles.checkboxItemIcon, styles.checkedIcon]} />
              <MinusIcon className={[menuStyles.checkboxItemIcon, styles.mixedIcon]} />
            </$.ContextMenu.ItemIndicator>
          </$.ShowControlsButton>
          {children}
          {feedback && (
            <Link
              href={FEEDBACK_URL}
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              className={[menuStyles.item, styles.item, styles.linkItem]}
            >
              <FeedbackIcon className={styles.icon} />
              <Text token={feedbackText.key}>{feedbackText.text}</Text>
              <$.FeedbackParams />
            </Link>
          )}
          <$.ContextMenu.Separator className={[menuStyles.separator, styles.separator]} />
          <Link
            href={ABOUT_URL}
            target="_blank"
            rel="noopener"
            role="menuitem"
            className={[menuStyles.item, styles.item, styles.about]}
          >
            <Text>Video.js</Text>
            <$.VideoJsVersion className={styles.version} />
          </Link>
        </$.ContextMenu.Content>
      </$.ContextMenu.Popup>
    </$.ContextMenu.Root>
  );
}

export const meta = {
  title: 'Context Menu',
  description: 'A right-click menu with playback toggles, a feedback link and an about link, opened at the pointer.',
} as const satisfies SkinComponentDescription;
