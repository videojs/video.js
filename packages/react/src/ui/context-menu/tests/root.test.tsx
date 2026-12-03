import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createPlayerWrapper } from '../../../testing/mocks';
import { VERSION } from '../../../version';
import { MenuActionItem } from '../../menu/action-item';
import { MenuContent } from '../../menu/content';
import { MenuItem } from '../../menu/item';
import { MenuPopup } from '../../menu/popup';
import { MenuRoot } from '../../menu/root';
import { MenuTrigger } from '../../menu/trigger';
import { VideoJsVersion } from '../../videojs-version';
import { ContextMenuPopup } from '../popup';
import { ContextMenuRoot } from '../root';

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

describe('MenuActionItem', () => {
  it('renders toggles as checkbox items reflecting player state', () => {
    renderContextMenu(<MenuActionItem action="toggleLoop">Loop</MenuActionItem>, {}, { loop: true });

    const item = screen.getByRole('menuitemcheckbox', { name: 'Loop', hidden: true });

    expect(item.getAttribute('aria-checked')).toBe('true');
    expect(item.hasAttribute('data-active')).toBe(true);
    expect(item.getAttribute('data-availability')).toBe('available');
  });

  it('runs its action and stays open when a toggle is selected', () => {
    const onOpenChange = vi.fn();
    const { store, target } = renderContextMenu(<MenuActionItem action="toggleLoop">Loop</MenuActionItem>, {
      onOpenChange,
    });

    rightClick(target);
    onOpenChange.mockClear();
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Loop', hidden: true }));

    expect(store.state.setLoop).toHaveBeenCalledWith(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('renders play/pause as a plain item that closes the menu', () => {
    const onOpenChange = vi.fn();
    const { store, target } = renderContextMenu(<MenuActionItem action="togglePaused">Play</MenuActionItem>, {
      onOpenChange,
    });

    rightClick(target);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Play', hidden: true }));

    expect(store.state.play).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.objectContaining({ reason: 'click' }));
  });

  it('marks an action the player lacks as unsupported and inert', () => {
    renderContextMenu(<MenuActionItem action="togglePictureInPicture">Picture in picture</MenuActionItem>);

    const item = screen.getByRole('menuitemcheckbox', { name: 'Picture in picture', hidden: true });

    expect(item.getAttribute('data-availability')).toBe('unsupported');
    expect(item.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('VideoJsVersion', () => {
  it('renders the player version', () => {
    renderContextMenu(
      <MenuItem>
        <VideoJsVersion data-testid="version" />
      </MenuItem>
    );

    expect(screen.getByTestId('version').textContent).toBe(VERSION);
  });
});

describe('MenuItem', () => {
  function renderLinkItem(onOpenChange = vi.fn(), props: { disabled?: boolean } = {}) {
    const { target } = renderContextMenu(
      <MenuItem {...props}>
        <a href="https://videojs.org/" target="_blank" rel="noopener">
          Video.js
        </a>
      </MenuItem>,
      { onOpenChange }
    );

    rightClick(target);

    return {
      item: screen.getByRole('menuitem', { name: 'Video.js', hidden: true }),
      link: screen.getByText('Video.js'),
    };
  }

  it('leaves a click on a wrapped link to the browser and closes the menu', () => {
    const onOpenChange = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    const { link } = renderLinkItem(onOpenChange);

    expect(link.tabIndex).toBe(-1);
    expect(fireEvent.click(link)).toBe(true);
    expect(click).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.objectContaining({ reason: 'click' }));
  });

  it('follows a wrapped link when the item itself is activated', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { item, link } = renderLinkItem();

    fireEvent.click(item);

    expect(click).toHaveBeenCalledOnce();
    expect(click.mock.contexts[0]).toBe(link);
  });

  it('keeps a wrapped link from navigating while disabled', () => {
    const { link } = renderLinkItem(vi.fn(), { disabled: true });

    expect(fireEvent.click(link)).toBe(false);
  });
});
