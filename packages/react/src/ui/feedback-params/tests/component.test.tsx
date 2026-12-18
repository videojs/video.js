import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { createPlayerWrapper } from '../../../testing/mocks';
import { VERSION } from '../../../version';
import { ContextMenuPopup } from '../../context-menu/popup';
import { ContextMenuRoot } from '../../context-menu/root';
import { MenuContent } from '../../menu/content';
import { FeedbackParams } from '../component';

afterEach(cleanup);

const FORM = 'https://videojs.org/feedback';

type TestState = {
  paused: boolean;
  ended: boolean;
  started: boolean;
  waiting: boolean;
  currentTime: number;
  duration: number;
  seeking: boolean;
  error: { code: number; message: string } | null;
};

function createState(): TestState {
  return {
    paused: true,
    ended: false,
    started: true,
    waiting: false,
    currentTime: 42,
    duration: 600,
    seeking: false,
    error: null,
  };
}

function Link() {
  return (
    <a href={FORM} target="_blank" rel="noopener" role="menuitem" data-testid="link">
      Send feedback
      <FeedbackParams />
    </a>
  );
}

function params(): Record<string, string> {
  return Object.fromEntries(
    new URLSearchParams(new URL(screen.getByTestId<HTMLAnchorElement>('link').href).hash.slice(1))
  );
}

describe('FeedbackParams', () => {
  it('adds the player details to its link when the menu opens', () => {
    const { Wrapper } = createPlayerWrapper(createState());

    render(
      <div data-testid="target">
        <ContextMenuRoot>
          <ContextMenuPopup keepMounted>
            <MenuContent>
              <Link />
            </MenuContent>
          </ContextMenuPopup>
        </ContextMenuRoot>
      </div>,
      { wrapper: Wrapper }
    );

    expect(screen.getByTestId('link').getAttribute('href')).toBe(FORM);

    const target = screen.getByTestId('target');

    fireEvent.pointerDown(target, { button: 2 });
    act(() => {
      target.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 30 })
      );
    });

    expect(params()).toMatchObject({
      source: 'player',
      version: VERSION,
      platform: 'react',
      state: 'paused',
      time: '42',
      duration: '600',
      site: location.origin,
    });
  });

  it('omits the live edge stored as a finite duration', () => {
    const { Wrapper, value } = createPlayerWrapper(createState());
    const video = document.createElement('video');

    Object.defineProperty(video, 'duration', { value: Number.POSITIVE_INFINITY });
    value.media = video;

    render(<Link />, { wrapper: Wrapper });
    fireEvent.focus(screen.getByTestId('link'));

    expect(params().time).toBe('42');
    expect(params()).not.toHaveProperty('duration');
  });

  it('refreshes the details when the link is hovered, focused, or followed', () => {
    const state = createState();
    const { Wrapper } = createPlayerWrapper(state);

    render(<Link />, { wrapper: Wrapper });

    const link = screen.getByTestId('link');

    expect(link.getAttribute('href')).toBe(FORM);

    fireEvent.pointerEnter(link);
    expect(params()).toMatchObject({ source: 'player', time: '42' });

    state.currentTime = 50;
    fireEvent.focus(link);
    expect(params()).toMatchObject({ time: '50' });

    state.currentTime = 60;
    state.error = { code: 4, message: 'Not supported' };
    link.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(link);
    expect(params()).toMatchObject({ time: '60', state: 'error', error: '4' });
  });
});
