import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createPlayerWrapper } from '../../../testing/mocks';
import { VERSION } from '../../../version';
import { MenuContent } from '../../menu/content';
import { MenuItem } from '../../menu/item';
import { MenuLinkItem } from '../../menu/link-item';
import { MenuPopup } from '../../menu/popup';
import { MenuRoot } from '../../menu/root';
import { MenuTrigger } from '../../menu/trigger';
import { ContextMenuActionItem } from '../action-item';
import { ContextMenuPopup } from '../popup';
import { ContextMenuRoot } from '../root';
import { ContextMenuVersion } from '../version';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function createPlaybackState(overrides: Record<string, unknown> = {}) {
  return {
    paused: true,
    ended: false,
    started: false,
    waiting: false,
    autoplay: false,
    autoplaying: false,
    loop: false,
    play: vi.fn(async () => {}),
    pause: vi.fn(),
    setLoop: vi.fn(),
    ...overrides,
  };
}

function renderContextMenu(children: ReactNode, rootProps: Partial<ContextMenuRoot.Props> = {}, state = {}) {
  const { Wrapper, store } = createPlayerWrapper(createPlaybackState(state));
  const result = render(
    <div data-testid="target">
      <ContextMenuRoot {...rootProps}>
        <ContextMenuPopup keepMounted data-testid="popup">
          <MenuContent>{children}</MenuContent>
        </ContextMenuPopup>
      </ContextMenuRoot>
    </div>,
    { wrapper: Wrapper }
  );

  return { ...result, store, target: screen.getByTestId('target') };
}

function rightClick(element: Element): MouseEvent {
  fireEvent.pointerDown(element, { button: 2 });

  const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 30 });

  act(() => {
    element.dispatchEvent(event);
  });

  return event;
}

describe('ContextMenuRoot', () => {
  it('opens at the pointer on a right-click instead of the browser menu', async () => {
    const onOpenChange = vi.fn();
    const { target } = renderContextMenu(<MenuItem>Item</MenuItem>, { onOpenChange });

    const event = rightClick(target);

    expect(event.defaultPrevented).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'click' }));
    await waitFor(() => expect(screen.getByTestId('popup').hasAttribute('data-open')).toBe(true));
  });

  it('listens on the popup parent outside a player container without keepMounted', () => {
    const onOpenChange = vi.fn();
    const { Wrapper } = createPlayerWrapper(createPlaybackState());

    render(
      <div data-testid="bare-target">
        <ContextMenuRoot onOpenChange={onOpenChange}>
          <ContextMenuPopup>
            <MenuContent>
              <MenuItem>Item</MenuItem>
            </MenuContent>
          </ContextMenuPopup>
        </ContextMenuRoot>
      </div>,
      { wrapper: Wrapper }
    );

    expect(rightClick(screen.getByTestId('bare-target')).defaultPrevented).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'click' }));
  });

  it('keeps the browser menu for a right-click inside an open settings menu', () => {
    const onContextMenuOpenChange = vi.fn();
    const onSettingsOpenChange = vi.fn();
    const { Wrapper } = createPlayerWrapper(createPlaybackState());

    render(
      <div data-testid="player">
        <MenuRoot defaultOpen onOpenChange={onSettingsOpenChange}>
          <MenuTrigger>Settings</MenuTrigger>
          <MenuPopup>
            <MenuContent>
              <MenuItem data-testid="settings-item">Quality</MenuItem>
            </MenuContent>
          </MenuPopup>
        </MenuRoot>
        <ContextMenuRoot onOpenChange={onContextMenuOpenChange}>
          <ContextMenuPopup>
            <MenuContent>
              <MenuItem>Item</MenuItem>
            </MenuContent>
          </ContextMenuPopup>
        </ContextMenuRoot>
      </div>,
      { wrapper: Wrapper }
    );

    expect(rightClick(screen.getByTestId('settings-item')).defaultPrevented).toBe(false);
    expect(onContextMenuOpenChange).not.toHaveBeenCalled();
    expect(onSettingsOpenChange).not.toHaveBeenCalledWith(false, expect.anything());
  });

  it('leaves the browser menu alone while disabled', () => {
    const onOpenChange = vi.fn();
    const { target } = renderContextMenu(<MenuItem>Item</MenuItem>, { disabled: true, onOpenChange });

    expect(rightClick(target).defaultPrevented).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('renders the popup hidden and without side data while closed', () => {
    renderContextMenu(<MenuItem>Item</MenuItem>);

    const popup = screen.getByTestId('popup');

    expect(popup.hasAttribute('hidden')).toBe(true);
    expect(popup.hasAttribute('data-side')).toBe(false);
  });
});

describe('ContextMenuActionItem', () => {
  it('renders toggles as checkbox items reflecting player state', () => {
    renderContextMenu(<ContextMenuActionItem action="toggleLoop">Loop</ContextMenuActionItem>, {}, { loop: true });

    const item = screen.getByRole('menuitemcheckbox', { name: 'Loop', hidden: true });

    expect(item.getAttribute('aria-checked')).toBe('true');
    expect(item.hasAttribute('data-active')).toBe(true);
    expect(item.getAttribute('data-availability')).toBe('available');
  });

  it('runs its action and stays open when a toggle is selected', () => {
    const onOpenChange = vi.fn();
    const { store, target } = renderContextMenu(
      <ContextMenuActionItem action="toggleLoop">Loop</ContextMenuActionItem>,
      { onOpenChange }
    );

    rightClick(target);
    onOpenChange.mockClear();
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Loop', hidden: true }));

    expect(store.state.setLoop).toHaveBeenCalledWith(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('renders play/pause as a plain item that closes the menu', () => {
    const onOpenChange = vi.fn();
    const { store, target } = renderContextMenu(
      <ContextMenuActionItem action="togglePaused">Play</ContextMenuActionItem>,
      { onOpenChange }
    );

    rightClick(target);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Play', hidden: true }));

    expect(store.state.play).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.objectContaining({ reason: 'click' }));
  });

  it('marks an action the player lacks as unsupported and inert', () => {
    renderContextMenu(
      <ContextMenuActionItem action="togglePictureInPicture">Picture in picture</ContextMenuActionItem>
    );

    const item = screen.getByRole('menuitemcheckbox', { name: 'Picture in picture', hidden: true });

    expect(item.getAttribute('data-availability')).toBe('unsupported');
    expect(item.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('ContextMenuVersion', () => {
  it('renders the player version', () => {
    renderContextMenu(
      <MenuItem>
        <ContextMenuVersion data-testid="version" />
      </MenuItem>
    );

    expect(screen.getByTestId('version').textContent).toBe(VERSION);
  });
});

describe('MenuLinkItem', () => {
  it('renders an anchor menu item that closes the menu when followed', () => {
    const onOpenChange = vi.fn();
    const { target } = renderContextMenu(
      <MenuLinkItem href="https://videojs.org/" target="_blank" rel="noopener">
        Video.js
      </MenuLinkItem>,
      { onOpenChange }
    );

    rightClick(target);

    const link = screen.getByRole('menuitem', { name: 'Video.js', hidden: true });

    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('https://videojs.org/');
    expect(link.getAttribute('target')).toBe('_blank');

    fireEvent.click(link);

    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.objectContaining({ reason: 'click' }));
  });
});
