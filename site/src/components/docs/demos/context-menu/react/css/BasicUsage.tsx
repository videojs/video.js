import { Container, ContextMenu, createPlayer, VideoJsVersion } from '@videojs/react';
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
              <ContextMenu.ActionItem
                action="togglePaused"
                className="react-context-menu-basic__item"
                render={(props, state) => <div {...props}>{state.active ? 'Pause' : 'Play'}</div>}
              />
              <ContextMenu.Separator className="react-context-menu-basic__separator" />
              <ContextMenu.ActionItem action="toggleMuted" className="react-context-menu-basic__item">
                Mute
                <span aria-hidden="true" className="react-context-menu-basic__check">
                  ✓
                </span>
              </ContextMenu.ActionItem>
              <ContextMenu.ActionItem action="toggleLoop" className="react-context-menu-basic__item">
                Loop
                <span aria-hidden="true" className="react-context-menu-basic__check">
                  ✓
                </span>
              </ContextMenu.ActionItem>
              <ContextMenu.ActionItem action="toggleFullscreen" className="react-context-menu-basic__item">
                Fullscreen
                <span aria-hidden="true" className="react-context-menu-basic__check">
                  ✓
                </span>
              </ContextMenu.ActionItem>
              <ContextMenu.Separator className="react-context-menu-basic__separator" />
              <ContextMenu.Item className="react-context-menu-basic__item">
                <a href="https://videojs.org" target="_blank" rel="noopener" className="react-context-menu-basic__link">
                  Video.js
                  <VideoJsVersion className="react-context-menu-basic__version" />
                </a>
              </ContextMenu.Item>
            </ContextMenu.Content>
          </ContextMenu.Popup>
        </ContextMenu.Root>
      </Container>
    </Player>
  );
}
