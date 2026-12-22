import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vite-plus/test';

import { createPlayerWrapper } from '../../../testing/mocks';
import { VERSION } from '../../../version';
import { FeedbackButton } from '../component';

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

let open: MockInstance<typeof window.open>;

function openedParams(): Record<string, string> {
  const url = new URL(String(open.mock.lastCall?.[0]));

  expect(url.origin + url.pathname).toBe('https://videojs.org/feedback');

  return Object.fromEntries(new URLSearchParams(url.hash.slice(1)));
}

beforeEach(() => {
  open = vi.spyOn(window, 'open').mockReturnValue(null);
});

afterEach(() => {
  open.mockRestore();
  cleanup();
});

describe('FeedbackButton', () => {
  it('opens the feedback form in a new tab with the player details', () => {
    const { Wrapper } = createPlayerWrapper(createState());

    render(<FeedbackButton>Send feedback</FeedbackButton>, { wrapper: Wrapper });
    fireEvent.click(screen.getByRole('button'));

    expect(open).toHaveBeenCalledWith(expect.any(String), '_blank', 'noopener,noreferrer');
    expect(openedParams()).toMatchObject({
      source: 'player',
      version: VERSION,
      platform: 'react',
      state: 'paused',
      time: '42',
      duration: '600',
      site: location.origin,
    });
  });

  it('describes the player as it is when pressed', () => {
    const state = createState();
    const { Wrapper } = createPlayerWrapper(state);

    render(<FeedbackButton>Send feedback</FeedbackButton>, { wrapper: Wrapper });

    state.currentTime = 60;
    state.error = { code: 4, message: 'Not supported' };
    fireEvent.click(screen.getByRole('button'));

    expect(openedParams()).toMatchObject({ time: '60', state: 'error', error: '4' });
  });

  it('omits the live edge stored as a finite duration', () => {
    const { Wrapper, value } = createPlayerWrapper(createState());
    const video = document.createElement('video');

    Object.defineProperty(video, 'duration', { value: Number.POSITIVE_INFINITY });
    value.media = video;

    render(<FeedbackButton>Send feedback</FeedbackButton>, { wrapper: Wrapper });
    fireEvent.click(screen.getByRole('button'));

    expect(openedParams().time).toBe('42');
    expect(openedParams()).not.toHaveProperty('duration');
  });

  it('does nothing while disabled', () => {
    const { Wrapper } = createPlayerWrapper(createState());

    render(<FeedbackButton disabled>Send feedback</FeedbackButton>, { wrapper: Wrapper });
    fireEvent.click(screen.getByRole('button'));

    expect(open).not.toHaveBeenCalled();
  });

  it('is named by its children as a menu item, and by its label elsewhere', () => {
    const { Wrapper } = createPlayerWrapper(createState());

    render(
      <>
        <FeedbackButton role="menuitem">Send feedback</FeedbackButton>
        <FeedbackButton />
      </>,
      { wrapper: Wrapper }
    );

    expect(screen.getByRole('menuitem').hasAttribute('aria-label')).toBe(false);
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe('Send feedback');
  });
});
