import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createPlayerWrapper } from '../../../testing/mocks';
import { VERSION } from '../../../version';
import { LoopButton } from '../../loop-button';
import { MenuContent } from '../../menu/content';
import { MenuItem } from '../../menu/item';
import { MenuPopup } from '../../menu/popup';
import { MenuRoot } from '../../menu/root';
import { MenuTrigger } from '../../menu/trigger';
import { PlayButton } from '../../play-button';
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

describe('media buttons in a context menu', () => {
  it('reports a toggle checkbox item as checked from player state', async () => {
    renderContextMenu(<LoopButton role="menuitemcheckbox">Loop</LoopButton>, {}, { loop: true });

    const item = screen.getByRole('menuitemcheckbox', { name: 'Loop', hidden: true });

    expect(item.getAttribute('aria-checked')).toBe('true');
    expect(item.hasAttribute('data-loop')).toBe(true);
    await waitFor(() => expect(item.tabIndex).toBe(-1));
  });

  it('keeps a label it is given', () => {
    renderContextMenu(<LoopButton role="menuitemcheckbox" label="Repeat" />);

    expect(screen.getByRole('menuitemcheckbox', { name: 'Repeat', hidden: true })).toBeTruthy();
  });

  it('runs a checkbox item and leaves the menu open', () => {
    const onOpenChange = vi.fn();
    const { store, target } = renderContextMenu(<LoopButton role="menuitemcheckbox">Loop</LoopButton>, {
      onOpenChange,
    });

    rightClick(target);
    onOpenChange.mockClear();
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Loop', hidden: true }));

    expect(store.state.setLoop).toHaveBeenCalledWith(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('runs a plain item and closes the menu', async () => {
    const onOpenChange = vi.fn();
    const { store, target } = renderContextMenu(<PlayButton role="menuitem">Play</PlayButton>, { onOpenChange });

    rightClick(target);

    const item = screen.getByRole('menuitem', { name: 'Play', hidden: true });

    expect(item.hasAttribute('aria-checked')).toBe(false);

    await waitFor(() => expect(item.hasAttribute('data-item')).toBe(true));
    fireEvent.click(item);

    expect(store.state.play).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.objectContaining({ reason: 'click' }));
  });

  it('activates once when the menu handles Enter', async () => {
    const { store, target } = renderContextMenu(<LoopButton role="menuitemcheckbox">Loop</LoopButton>);

    rightClick(target);

    const item = screen.getByRole('menuitemcheckbox', { name: 'Loop', hidden: true });

    await waitFor(() => expect(screen.getByTestId('popup').hasAttribute('data-open')).toBe(true));
    act(() => item.focus());
    fireEvent.keyDown(item, { key: 'Enter' });

    expect(store.state.setLoop).toHaveBeenCalledTimes(1);
  });

  it('warns in development when it has no menu item role', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    renderContextMenu(<LoopButton>Loop</LoopButton>);

    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('[menu] A button in a menu needs role="menuitem"'),
        expect.any(HTMLElement)
      )
    );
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

describe('links in a context menu', () => {
  function renderLink(onOpenChange = vi.fn(), props: { 'aria-disabled'?: boolean } = {}) {
    const { target } = renderContextMenu(
      <a href="https://videojs.org/" target="_blank" rel="noopener" role="menuitem" {...props}>
        Video.js
      </a>,
      { onOpenChange }
    );

    rightClick(target);

    return screen.getByRole('menuitem', { name: 'Video.js', hidden: true });
  }

  it('joins the menu as an item and closes it when followed', async () => {
    const onOpenChange = vi.fn();
    const link = renderLink(onOpenChange);

    await waitFor(() => expect(link.hasAttribute('data-item')).toBe(true));

    // The menu's first highlight may already land on its only item, so point at it rather than read `tabIndex`.
    fireEvent.pointerEnter(link);
    expect(link.hasAttribute('data-highlighted')).toBe(true);
    expect(fireEvent.click(link)).toBe(true);
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.objectContaining({ reason: 'click' }));
  });

  it('keeps a disabled link from navigating', async () => {
    const link = renderLink(vi.fn(), { 'aria-disabled': true });

    await waitFor(() => expect(link.hasAttribute('data-item')).toBe(true));

    expect(fireEvent.click(link)).toBe(false);
  });
});
