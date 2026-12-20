import { describe, expect, it } from 'vite-plus/test';

import { createFeedbackHref, type FeedbackDetails } from '../url';

const FORM = 'https://videojs.org/feedback';

function params(href: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(new URL(href).hash.slice(1)));
}

describe('createFeedbackHref', () => {
  it('adds the player details the feedback form reads', () => {
    const details: FeedbackDetails = {
      version: '10.2.0',
      platform: 'html',
      engine: 'hlsjs',
      currentSrc: 'https://stream.example/private/master.m3u8?token=secret',
      playback: { paused: true, ended: false, waiting: false },
      time: { currentTime: 42.46, duration: 600 },
      error: null,
      locale: 'en-US',
      origin: 'https://publisher.example',
    };

    const href = createFeedbackHref(FORM, details);

    expect(new URL(href).search).toBe('');
    expect(params(href)).toEqual({
      source: 'player',
      version: '10.2.0',
      platform: 'html',
      media: 'hlsjs',
      type: 'application/x-mpegurl',
      state: 'paused',
      time: '42.5',
      duration: '600',
      locale: 'en-US',
      site: 'https://publisher.example',
    });
  });

  it('never sends the source URL', () => {
    const href = createFeedbackHref(FORM, {
      version: '10.2.0',
      platform: 'react',
      currentSrc: 'https://stream.example/private/master.m3u8?token=secret',
    });

    expect(href).not.toContain('stream.example');
    expect(href).not.toContain('secret');
  });

  it('reports an error, and the error as the playback state', () => {
    const href = createFeedbackHref(FORM, {
      version: '10.2.0',
      platform: 'html',
      playback: { paused: true, ended: false, waiting: false },
      error: { code: 4, message: 'Failed to load https://stream.example/video?token=secret' },
    });

    expect(params(href)).toMatchObject({ state: 'error', error: '4' });
    expect(href).not.toContain('secret');
    expect(params(href)).not.toHaveProperty('errorMessage');
  });

  it.each([
    [{ paused: false, ended: true, waiting: false }, 'ended'],
    [{ paused: false, ended: false, waiting: true }, 'buffering'],
    [{ paused: false, ended: false, waiting: false }, 'playing'],
  ])('describes playback %o as %s', (playback, state) => {
    expect(params(createFeedbackHref(FORM, { version: '10.2.0', platform: 'html', playback })).state).toBe(state);
  });

  it('leaves out an unknown or live duration and a page that is not on the web', () => {
    const live = createFeedbackHref(FORM, {
      version: '10.2.0',
      platform: 'html',
      time: { currentTime: 12, duration: Number.POSITIVE_INFINITY },
      origin: 'null',
    });
    const unknown = createFeedbackHref(FORM, {
      version: '10.2.0',
      platform: 'html',
      time: { currentTime: 0, duration: Number.NaN },
      origin: 'file://',
    });

    expect(params(live)).not.toHaveProperty('duration');
    expect(params(live)).not.toHaveProperty('site');
    expect(params(unknown)).toMatchObject({ time: '0' });
    expect(params(unknown)).not.toHaveProperty('duration');
    expect(params(unknown)).not.toHaveProperty('site');
  });

  it('keeps the form URL’s own query and replaces details from an earlier open', () => {
    const first = createFeedbackHref(`${FORM}?ref=menu`, {
      version: '10.2.0',
      platform: 'html',
      error: { code: 2, message: 'Network' },
    });
    const second = createFeedbackHref(first, { version: '10.2.0', platform: 'html' });

    expect(new URL(second).search).toBe('?ref=menu');
    expect(params(second)).toEqual({ source: 'player', version: '10.2.0', platform: 'html' });
  });

  it('returns a relative URL unchanged', () => {
    expect(createFeedbackHref('/feedback', { version: '10.2.0', platform: 'html' })).toBe('/feedback');
  });
});
