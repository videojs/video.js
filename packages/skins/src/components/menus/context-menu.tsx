import type { ContextMenuProps as CoreProps } from '@videojs/core';
import { muteText, pauseText, playText } from '@videojs/core/i18n/text/buttons';
import { captionsText, loopText } from '@videojs/core/i18n/text/menu';
import { fullscreenText, pipText } from '@videojs/core/i18n/text/status';
import * as $ from '@videojs/core/vjsc';
import {
  CaptionsOnIcon,
  CheckIcon,
  FullscreenEnterIcon,
  LoopIcon,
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

export interface ContextMenuProps extends CoreProps {
  className?: ClassNameValue;
}

export function ContextMenu({ children, className, ...props }: PropsWithChildren<ContextMenuProps>) {
  return (
    <$.ContextMenu.Root {...props}>
      <$.ContextMenu.Popup
        keepMounted
        className={[popupStyles.popup, popupStyles.surface, menuStyles.popup, styles.popup, className]}
      >
        <$.ContextMenu.Content className={[menuStyles.content, styles.content]}>
          <$.ContextMenu.ActionItem action="togglePaused" className={[menuStyles.item, styles.item]}>
            <PlayIcon className={[styles.icon, styles.playLabel]} />
            <PauseIcon className={[styles.icon, styles.pauseLabel]} />
            <Text className={styles.playLabel} token={playText.key}>
              {playText.text}
            </Text>
            <Text className={styles.pauseLabel} token={pauseText.key}>
              {pauseText.text}
            </Text>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.Separator className={[menuStyles.separator, styles.separator]} />
          <$.ContextMenu.ActionItem action="toggleMuted" className={[menuStyles.checkboxItem, styles.item]}>
            <VolumeOffIcon className={styles.icon} />
            <Text token={muteText.key}>{muteText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.checkboxItemIndicator}>
              <CheckIcon className={[menuStyles.checkboxItemIcon, styles.checkIcon]} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.ActionItem action="toggleLoop" className={[menuStyles.checkboxItem, styles.item]}>
            <LoopIcon className={styles.icon} />
            <Text token={loopText.key}>{loopText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.checkboxItemIndicator}>
              <CheckIcon className={[menuStyles.checkboxItemIcon, styles.checkIcon]} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.ActionItem action="toggleSubtitles" className={[menuStyles.checkboxItem, styles.item]}>
            <CaptionsOnIcon className={styles.icon} />
            <Text token={captionsText.key}>{captionsText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.checkboxItemIndicator}>
              <CheckIcon className={[menuStyles.checkboxItemIcon, styles.checkIcon]} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.ActionItem action="togglePictureInPicture" className={[menuStyles.checkboxItem, styles.item]}>
            <PipEnterIcon className={styles.icon} />
            <Text token={pipText.key}>{pipText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.checkboxItemIndicator}>
              <CheckIcon className={[menuStyles.checkboxItemIcon, styles.checkIcon]} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.ActionItem action="toggleFullscreen" className={[menuStyles.checkboxItem, styles.item]}>
            <FullscreenEnterIcon className={styles.icon} />
            <Text token={fullscreenText.key}>{fullscreenText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.checkboxItemIndicator}>
              <CheckIcon className={[menuStyles.checkboxItemIcon, styles.checkIcon]} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          {children}
          <$.ContextMenu.Separator className={[menuStyles.separator, styles.separator]} />
          <$.ContextMenu.Item className={[menuStyles.item, styles.item, styles.about]}>
            <Link href={ABOUT_URL} target="_blank" rel="noopener" className={styles.link}>
              <Text>Video.js</Text>
              <$.VideoJsVersion className={styles.version} />
            </Link>
          </$.ContextMenu.Item>
        </$.ContextMenu.Content>
      </$.ContextMenu.Popup>
    </$.ContextMenu.Root>
  );
}

export const meta = {
  title: 'Context Menu',
  description: 'A right-click menu with playback toggles and an about link, opened at the pointer.',
} as const satisfies SkinComponentDescription;
