import { describe, expect, it } from 'vite-plus/test';

import { detailRows, readFeedbackLink, removeDetail } from '../feedback';

const ORIGIN = 'https://videojs.org';

describe('readFeedbackLink', () => {
  it('reads the details a player puts in the link', () => {
    const search = new URLSearchParams({
      source: 'player',
      version: '10.2.0',
      platform: 'html',
      media: 'hls',
      type: 'application/x-mpegURL',
      state: 'paused',
      time: '42.5',
      duration: '600',
      error: '4',
      errorMessage: 'MEDIA_ERR_SRC_NOT_SUPPORTED',
      locale: 'en-US',
      site: 'https://publisher.example',
    }).toString();

    expect(readFeedbackLink(search, ORIGIN)).toEqual({
      source: 'player',
      details: {
        playerVersion: '10.2.0',
        platform: 'html',
        media: 'hls',
        sourceType: 'application/x-mpegURL',
        playbackState: 'paused',
        currentTime: 42.5,
        duration: 600,
        error: { code: 4 },
        locale: 'en-US',
        site: 'https://publisher.example',
      },
    });
  });

  it('keeps only the origin of the site, never the page', () => {
    const { details } = readFeedbackLink('source=player&site=https%3A%2F%2Fpublisher.example%2Fwatch%3Fid%3D1', ORIGIN);

    expect(details.site).toBe('https://publisher.example');
  });

  it('drops values the feedback service would reject', () => {
    const { details } = readFeedbackLink(
      `source=player&platform=vue&time=-1&duration=abc&site=javascript:alert(1)&version=${'1'.repeat(65)}&media=hls`,
      ORIGIN
    );

    expect(details).toEqual({ media: 'hls' });
  });

  it('keeps a non-numeric error code as text', () => {
    expect(readFeedbackLink('source=player&error=HLS_FATAL', ORIGIN).details.error).toEqual({ code: 'HLS_FATAL' });
  });

  it('treats anything other than a player link as docs feedback, with the page it came from', () => {
    expect(readFeedbackLink('page=%2Fdocs%2Fguides%2Fskins%3Fx%3D1', ORIGIN)).toEqual({
      source: 'docs',
      details: {},
      pageUrl: 'https://videojs.org/docs/guides/skins',
    });
    expect(readFeedbackLink('', ORIGIN)).toEqual({ source: 'docs', details: {}, pageUrl: undefined });
  });

  it('discards malformed and oversized pages without breaking the form', () => {
    expect(readFeedbackLink('page=%2F%5C%5B', ORIGIN).pageUrl).toBeUndefined();
    expect(readFeedbackLink(`page=/${'x'.repeat(2048)}`, ORIGIN).pageUrl).toBeUndefined();
  });

  it('drops non-finite positions and their duration', () => {
    expect(readFeedbackLink(`source=player&time=${'9'.repeat(310)}&duration=600`, ORIGIN).details).toEqual({});
  });

  it('ignores pages on other sites', () => {
    expect(readFeedbackLink('page=https%3A%2F%2Fevil.example%2F', ORIGIN).pageUrl).toBeUndefined();
    expect(readFeedbackLink('page=%2F%2Fevil.example%2F', ORIGIN).pageUrl).toBeUndefined();
    expect(readFeedbackLink('page=%2F%5Cevil.example%2F', ORIGIN).pageUrl).toBeUndefined();
  });
});

describe('detailRows', () => {
  it('lists the details the form shows, in order', () => {
    const rows = detailRows({
      platform: 'react',
      currentTime: 3725,
      duration: 7200,
      error: { code: 4 },
      site: 'https://publisher.example',
    });

    expect(rows).toEqual([
      { key: 'site', label: 'Website', value: 'https://publisher.example' },
      { key: 'platform', label: 'Platform', value: 'React' },
      { key: 'currentTime', label: 'Position', value: '1:02:05 of 2:00:00' },
      { key: 'error', label: 'Error', value: '4' },
    ]);
  });
});

describe('removeDetail', () => {
  it('removes one detail, and the duration with the position', () => {
    const details = { currentTime: 1, duration: 2, media: 'hls' };

    expect(removeDetail(details, 'media')).toEqual({ currentTime: 1, duration: 2 });
    expect(removeDetail(details, 'currentTime')).toEqual({ media: 'hls' });
  });
});
