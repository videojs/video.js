import {
  Container,
  ContextMenu,
  createPlayer,
  FullscreenButton,
  LoopButton,
  MuteButton,
  PlayButton,
  VideoJsVersion,
} from '@videojs/react';
import { Video, videoFeatures } from '@videojs/react/video';

const { Player } = createPlayer({ features: videoFeatures });

export default function BasicUsage() {
  return (
    <Player>
      <Container className="react-context-menu-basic">
        <Video src="{{VJS10_DEMO_VIDEO_MP4}}" autoPlay muted playsInline loop />
        <p className="react-context-menu-basic__hint">Right-click the video</p>
        <ContextMenu.Root>
          <ContextMenu.Popup className="react-context-menu-basic__popup">
            <ContextMenu.Content className="react-context-menu-basic__content">
              <PlayButton
                role="menuitem"
                className="react-context-menu-basic__item"
                render={(props, state) => <button {...props}>{state.paused ? 'Play' : 'Pause'}</button>}
              />
              <ContextMenu.Separator className="react-context-menu-basic__separator" />
              <MuteButton role="menuitemcheckbox" className="react-context-menu-basic__item">
                Mute
                <span aria-hidden="true" className="react-context-menu-basic__check">
                  ✓
                </span>
              </MuteButton>
              <LoopButton role="menuitemcheckbox" className="react-context-menu-basic__item">
                Loop
                <span aria-hidden="true" className="react-context-menu-basic__check">
                  ✓
                </span>
              </LoopButton>
              <FullscreenButton role="menuitemcheckbox" className="react-context-menu-basic__item">
                Fullscreen
                <span aria-hidden="true" className="react-context-menu-basic__check">
                  ✓
                </span>
              </FullscreenButton>
              <ContextMenu.Separator className="react-context-menu-basic__separator" />
              <a
                href="https://videojs.org"
                target="_blank"
                rel="noopener"
                role="menuitem"
                className="react-context-menu-basic__item"
              >
                Video.js
                <VideoJsVersion className="react-context-menu-basic__version" />
              </a>
            </ContextMenu.Content>
          </ContextMenu.Popup>
        </ContextMenu.Root>
      </Container>
    </Player>
  );
}
