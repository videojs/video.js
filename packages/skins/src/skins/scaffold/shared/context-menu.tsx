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
import { Link, Text } from 'vjsc/components';

import popupStyles from '../../../styles/popups/popup.styles';
import styles from './context-menu.styles';
import menuStyles from './menu.styles';

/** Where the about item links, tagged so videojs.org can tell visits from the player apart. */
const ABOUT_URL = 'https://videojs.org/?utm_source=player&utm_medium=context-menu&utm_campaign=vjs10';

/** The Video.js feedback form. `FeedbackParams` adds details about the player to the link each time the menu opens. */
const FEEDBACK_URL = 'https://videojs.org/feedback';

export interface ContextMenuProps {
  /** Whether to show the item that opens the Video.js feedback form. */
  feedback?: boolean | undefined;
}

export function ContextMenu({ feedback = true }: ContextMenuProps = {}) {
  return (
    <$.ContextMenu.Root>
      <$.ContextMenu.Popup keepMounted className={[popupStyles.popup, menuStyles.popup, styles.popup]}>
        <$.ContextMenu.Content className={[menuStyles.content, styles.content]}>
          <$.PlayButton role="menuitem" className={[menuStyles.item, styles.item]}>
            <PlayIcon className={[menuStyles.triggerIcon, styles.playLabel]} />
            <PauseIcon className={[menuStyles.triggerIcon, styles.pauseLabel]} />
            <Text className={styles.playLabel} token={playText.key}>
              {playText.text}
            </Text>
            <Text className={styles.pauseLabel} token={pauseText.key}>
              {pauseText.text}
            </Text>
          </$.PlayButton>
          <$.ContextMenu.Separator className={menuStyles.separator} />
          <$.MuteButton role="menuitemcheckbox" className={[menuStyles.radioItem, styles.item]}>
            <VolumeOffIcon className={menuStyles.triggerIcon} />
            <Text token={muteText.key}>{muteText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.indicator}>
              <CheckIcon className={menuStyles.radioIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.MuteButton>
          <$.LoopButton role="menuitemcheckbox" className={[menuStyles.radioItem, styles.item]}>
            <LoopIcon className={menuStyles.triggerIcon} />
            <Text token={loopText.key}>{loopText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.indicator}>
              <CheckIcon className={menuStyles.radioIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.LoopButton>
          <$.PiPButton role="menuitemcheckbox" className={[menuStyles.radioItem, styles.item]}>
            <PipEnterIcon className={menuStyles.triggerIcon} />
            <Text token={pipText.key}>{pipText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.indicator}>
              <CheckIcon className={menuStyles.radioIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.PiPButton>
          <$.FullscreenButton role="menuitemcheckbox" className={[menuStyles.radioItem, styles.item]}>
            <FullscreenEnterIcon className={menuStyles.triggerIcon} />
            <Text token={fullscreenText.key}>{fullscreenText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={menuStyles.indicator}>
              <CheckIcon className={menuStyles.radioIcon} />
            </$.ContextMenu.ItemIndicator>
          </$.FullscreenButton>
          {/* Mixed while the skin hides the controls until playback starts; selecting it shows them now. */}
          <$.ShowControlsButton role="menuitemcheckbox" className={[menuStyles.radioItem, styles.item]}>
            <ControlsIcon className={menuStyles.triggerIcon} />
            <Text token={showControlsText.key}>{showControlsText.text}</Text>
            <$.ContextMenu.ItemIndicator forceMount className={[menuStyles.indicator, styles.mixedIndicator]}>
              <CheckIcon className={[menuStyles.radioIcon, styles.checkedIcon]} />
              <MinusIcon className={[menuStyles.radioIcon, styles.mixedIcon]} />
            </$.ContextMenu.ItemIndicator>
          </$.ShowControlsButton>
          {feedback && (
            <Link
              href={FEEDBACK_URL}
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              className={[menuStyles.item, styles.item, styles.linkItem]}
            >
              <FeedbackIcon className={menuStyles.triggerIcon} />
              <Text token={feedbackText.key}>{feedbackText.text}</Text>
              <$.FeedbackParams />
            </Link>
          )}
          <$.ContextMenu.Separator className={menuStyles.separator} />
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
