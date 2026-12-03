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
import { Link, Text } from 'vjsc/components';

import popupStyles from '../../../styles/popups/popup.styles';
import styles from './context-menu.styles';
import menuStyles from './menu.styles';

/** Where the about item links, tagged so videojs.org can tell visits from the player apart. */
const ABOUT_URL = 'https://videojs.org/?utm_source=player&utm_medium=context-menu&utm_campaign=vjs10';

export function ContextMenu() {
  return (
    <$.ContextMenu.Root>
      <$.ContextMenu.Popup keepMounted className={[popupStyles.popup, menuStyles.popup, styles.popup]}>
        <$.ContextMenu.Content className={[menuStyles.content, styles.content]}>
          <$.ContextMenu.ActionItem action="togglePaused" className={[menuStyles.item, styles.item]}>
            <PlayIcon className={[menuStyles.triggerIcon, styles.playLabel]} />
            <PauseIcon className={[menuStyles.triggerIcon, styles.pauseLabel]} />
            <Text className={styles.playLabel} token={playText.key}>
              {playText.text}
            </Text>
            <Text className={styles.pauseLabel} token={pauseText.key}>
              {pauseText.text}
            </Text>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.Separator className={menuStyles.separator} />
          <$.ContextMenu.ActionItem action="toggleMuted" className={[menuStyles.radioItem, styles.item]}>
            <VolumeOffIcon className={menuStyles.triggerIcon} />
            <Text token={muteText.key}>{muteText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.indicator}>
              <CheckIcon className={menuStyles.radioIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.ActionItem action="toggleLoop" className={[menuStyles.radioItem, styles.item]}>
            <LoopIcon className={menuStyles.triggerIcon} />
            <Text token={loopText.key}>{loopText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.indicator}>
              <CheckIcon className={menuStyles.radioIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.ActionItem action="toggleSubtitles" className={[menuStyles.radioItem, styles.item]}>
            <CaptionsOnIcon className={menuStyles.triggerIcon} />
            <Text token={captionsText.key}>{captionsText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.indicator}>
              <CheckIcon className={menuStyles.radioIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.ActionItem action="togglePictureInPicture" className={[menuStyles.radioItem, styles.item]}>
            <PipEnterIcon className={menuStyles.triggerIcon} />
            <Text token={pipText.key}>{pipText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.indicator}>
              <CheckIcon className={menuStyles.radioIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.ActionItem action="toggleFullscreen" className={[menuStyles.radioItem, styles.item]}>
            <FullscreenEnterIcon className={menuStyles.triggerIcon} />
            <Text token={fullscreenText.key}>{fullscreenText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.indicator}>
              <CheckIcon className={menuStyles.radioIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.ContextMenu.ActionItem>
          <$.ContextMenu.Separator className={menuStyles.separator} />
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
