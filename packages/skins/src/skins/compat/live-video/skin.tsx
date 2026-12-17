import * as $ from '@videojs/core/vjsc';
import { type PropsOf, Slot, type VjscNode } from 'vjsc/components';

import type { SkinDescription } from '../../../meta';
import { LiveVideoGestures } from '../../shared/live-video/behaviors/gestures';
import { LiveVideoHotkeys } from '../../shared/live-video/behaviors/hotkeys';
import containerStyles from '../shared/container.styles';
import { ContextMenu } from '../shared/context-menu';
import { ErrorDialog } from '../shared/error-dialog';
import { Indicators } from '../shared/indicators';
import { StatusAnnouncer } from '../shared/status-announcer';
import { Title } from '../shared/title';
import { BufferingIndicator, Poster } from '../shared/video-feedback';
import { LiveVideoControls } from './controls';

export interface LiveVideoSkinProps extends Omit<PropsOf<typeof $.Container>, 'children'> {
  children?: VjscNode;
  renderPoster?: PropsOf<typeof $.Poster.Image>['children'];
  /** Whether the context menu shows the item that opens the Video.js feedback form. */
  feedback?: boolean;
}

export function LiveVideoSkin({ children, className, renderPoster, feedback, ...props }: LiveVideoSkinProps = {}) {
  return (
    <$.Container
      className={['media-skin', containerStyles.root, containerStyles.video, className]}
      data-theme="compat"
      data-preset="live-video"
      {...props}
    >
      <Slot>{children}</Slot>
      <Poster renderImage={renderPoster} />
      <BufferingIndicator />
      <ErrorDialog />
      <Title />
      <LiveVideoControls />

      <LiveVideoHotkeys />
      <LiveVideoGestures />
      <StatusAnnouncer />
      <Indicators />
      <ContextMenu feedback={feedback} />
    </$.Container>
  );
}

export const meta = {
  title: 'Compat Live Video Skin',
  description: 'A plain, unbranded live video skin with live-edge, captions, remote playback, and feedback controls.',
} as const satisfies SkinDescription;
