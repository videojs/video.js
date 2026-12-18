import type { MediaContainer } from '@videojs/core/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { GoogleAnalyticsExtension } from '../extension';

// SAFETY: MediaContainer is HTMLElement; null is valid PlayerTarget container.
const mockContainer: MediaContainer | null = null;

interface TestDataLayerEvent {
  event?: string;
  video_current_time?: number;
  video_duration?: number;
  video_percent?: number;
  video_provider?: string;
  video_stream_type?: string;
  video_title?: string;
  video_url?: string;
  visible?: boolean;
  [key: string]: string | number | boolean | undefined;
}

function getDataLayer(): TestDataLayerEvent[] {
  // SAFETY: window.dataLayer is populated as an array by the extension under test.
  return (window.dataLayer ?? []) as TestDataLayerEvent[];
}

interface EmbedLikeMedia extends EventTarget {
  currentTime: number;
  duration: number;
  seeking: boolean;
  loop: boolean;
  paused: boolean;
  ended: boolean;
  muted: boolean;
  volume: number;
  src: string;
  currentSrc: string;
  readyState: number;
  contentData: { title?: string } | undefined;
  play(): Promise<void>;
  pause(): void;
  load(): void;
}

/** An iframe-backed media: reports state through the media API only, and is not a DOM node. */
function createEmbedLikeMedia(overrides: Partial<EmbedLikeMedia> = {}): EmbedLikeMedia {
  return Object.assign(new EventTarget(), {
    currentTime: 0,
    duration: 100,
    seeking: false,
    loop: false,
    paused: true,
    ended: false,
    muted: false,
    volume: 1,
    src: 'https://example.com/embed/video-id',
    currentSrc: 'https://example.com/embed/video-id',
    readyState: 0,
    contentData: { title: 'Embed Title' },
    play: () => Promise.resolve(),
    pause: () => {},
    load: () => {},
    ...overrides,
  });
}

describe('GoogleAnalyticsExtension', () => {
  let video: HTMLVideoElement;

  beforeEach(() => {
    video = document.createElement('video');
    video.src = 'https://example.com/video.mp4';
    video.title = 'Test Video';
    Object.defineProperty(video, 'duration', { value: 100, writable: true });
    Object.defineProperty(video, 'currentTime', { value: 0, writable: true });
    Object.defineProperty(video, 'muted', { value: false, writable: true });
    Object.defineProperty(video, 'volume', { value: 1, writable: true });

    window.dataLayer = [];
    delete window.gtag;
  });

  afterEach(() => {
    window.dataLayer = [];
    delete window.gtag;
  });

  it('tracks progress, pause, seek, and mute from media state without an HTMLMediaElement target', () => {
    const media = createEmbedLikeMedia();

    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media, container: mockContainer });

    media.dispatchEvent(new Event('play'));

    media.currentTime = 25;
    media.dispatchEvent(new Event('timeupdate'));

    media.currentTime = 40;
    media.dispatchEvent(new Event('pause'));

    media.currentTime = 60;
    media.dispatchEvent(new Event('seeked'));

    media.muted = true;
    media.dispatchEvent(new Event('volumechange'));

    const progressEvent = getDataLayer().find((e) => e.event === 'video_progress' && e.video_percent === 25);
    const pauseEvent = getDataLayer().find((e) => e.event === 'pause');
    const seekEvent = getDataLayer().find((e) => e.event === 'seek');
    const muteEvent = getDataLayer().find((e) => e.event === 'mute');

    expect(progressEvent).toEqual(
      expect.objectContaining({
        video_current_time: 25,
        video_duration: 100,
        video_percent: 25,
      })
    );
    expect(pauseEvent).toEqual(
      expect.objectContaining({
        video_current_time: 40,
        video_duration: 100,
        video_percent: 40,
      })
    );
    expect(seekEvent).toEqual(
      expect.objectContaining({
        video_current_time: 60,
        video_duration: 100,
        video_percent: 60,
      })
    );
    expect(muteEvent).toEqual(
      expect.objectContaining({
        video_current_time: 60,
        video_duration: 100,
        video_percent: 60,
      })
    );
  });

  it('reports the title from content data and the URL from the current source of an embed', () => {
    const media = createEmbedLikeMedia({ currentSrc: 'https://example.com/embed/resolved' });
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media, container: mockContainer });
    media.dispatchEvent(new Event('play'));

    expect(getDataLayer()[0]).toEqual(
      expect.objectContaining({
        video_title: 'Embed Title',
        video_url: 'https://example.com/embed/resolved',
      })
    );
  });

  it('reports the player title over the content data title', () => {
    const media = createEmbedLikeMedia();
    const extension = new GoogleAnalyticsExtension();

    extension.connect({ initTime: 1000, title: 'Player Title', subscribe: () => () => {} });
    extension.attach({ media, container: mockContainer });
    media.dispatchEvent(new Event('play'));

    expect(getDataLayer()[0]?.video_title).toBe('Player Title');
  });

  it('prefers a metadata video title over the player title', () => {
    const media = createEmbedLikeMedia();
    const extension = new GoogleAnalyticsExtension({ metadata: { video_title: 'Metadata Title' } });

    extension.connect({ initTime: 1000, title: 'Player Title', subscribe: () => () => {} });
    extension.attach({ media, container: mockContainer });
    media.dispatchEvent(new Event('play'));

    expect(getDataLayer()[0]?.video_title).toBe('Metadata Title');
  });

  it('falls back to the URL for the title when an embed reports no content title', () => {
    const media = createEmbedLikeMedia({ contentData: {} });
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media, container: mockContainer });
    media.dispatchEvent(new Event('play'));

    expect(getDataLayer()[0]?.video_title).toBe('https://example.com/embed/video-id');
  });

  it('tracks fullscreenEnter and fullscreenExit of the container around an embed', () => {
    const container: MediaContainer = document.createElement('div');
    const media = createEmbedLikeMedia();
    const extension = new GoogleAnalyticsExtension();

    document.body.appendChild(container);
    extension.attach({ media, container });

    Object.defineProperty(document, 'fullscreenElement', { value: container, configurable: true, writable: true });
    document.dispatchEvent(new Event('fullscreenchange'));

    Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true, writable: true });
    document.dispatchEvent(new Event('fullscreenchange'));

    expect(getDataLayer().map((e) => e.event)).toEqual(['fullscreenEnter', 'fullscreenExit']);

    container.remove();
  });

  it('tracks play and video_start on first play', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.connect({ initTime: 1000, title: '', subscribe: () => () => {} });
    extension.attach({ media: video, container: mockContainer });

    video.dispatchEvent(new Event('play'));

    const events = getDataLayer().map((e) => e.event);

    expect(events).toContain('play');
    expect(events).toContain('video_start');
    expect(getDataLayer()[0]?.video_stream_type).toBe('on-demand');
  });

  it('tracks pause and resume on subsequent plays', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });

    video.dispatchEvent(new Event('play')); // initial play
    video.dispatchEvent(new Event('pause')); // pause
    video.dispatchEvent(new Event('play')); // resume

    const events = getDataLayer().map((e) => e.event);

    expect(events).toContain('play');
    expect(events).toContain('pause');
    expect(events).toContain('resume');
  });

  it('tracks seek on seeked event', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });

    Object.defineProperty(video, 'currentTime', { value: 45 });
    video.dispatchEvent(new Event('seeked'));

    const seekEvent = getDataLayer().find((e) => e.event === 'seek');

    expect(seekEvent).toBeDefined();
    expect(seekEvent?.video_current_time).toBe(45);
  });

  it('tracks mute and unmute events on volumechange', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });

    // Mute the video
    Object.defineProperty(video, 'muted', { value: true });
    video.dispatchEvent(new Event('volumechange'));

    // Unmute the video
    Object.defineProperty(video, 'muted', { value: false });
    video.dispatchEvent(new Event('volumechange'));

    const events = getDataLayer().map((e) => e.event);

    expect(events).toContain('mute');
    expect(events).toContain('unmute');
  });

  it('tracks end and video_complete on ended', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });

    video.dispatchEvent(new Event('play'));
    Object.defineProperty(video, 'currentTime', { value: 100 });
    video.dispatchEvent(new Event('ended'));

    const events = getDataLayer().map((e) => e.event);

    expect(events).toContain('end');
    expect(events).toContain('video_complete');
  });

  it('drops pause event when media has ended', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });

    video.dispatchEvent(new Event('play'));
    Object.defineProperty(video, 'currentTime', { value: 100 });
    Object.defineProperty(video, 'ended', { value: true, configurable: true });

    video.dispatchEvent(new Event('pause'));

    const events = getDataLayer().map((e) => e.event);

    expect(events).not.toContain('pause');
  });

  it('resets ended state and milestones on replay', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });

    // First playback to end
    video.dispatchEvent(new Event('play'));
    Object.defineProperty(video, 'currentTime', { value: 50 });
    video.dispatchEvent(new Event('timeupdate'));
    Object.defineProperty(video, 'currentTime', { value: 100 });
    Object.defineProperty(video, 'ended', { value: true, configurable: true });
    video.dispatchEvent(new Event('ended'));

    // Replay
    Object.defineProperty(video, 'ended', { value: false, configurable: true });
    Object.defineProperty(video, 'currentTime', { value: 0 });
    video.dispatchEvent(new Event('play'));

    // Pause during replay should not be dropped
    Object.defineProperty(video, 'currentTime', { value: 20 });
    video.dispatchEvent(new Event('pause'));

    // Milestone should fire again during replay
    Object.defineProperty(video, 'currentTime', { value: 50 });
    video.dispatchEvent(new Event('timeupdate'));

    // Replay reaches end again
    Object.defineProperty(video, 'currentTime', { value: 100 });
    Object.defineProperty(video, 'ended', { value: true, configurable: true });
    video.dispatchEvent(new Event('ended'));

    const events = getDataLayer().map((e) => e.event);
    const endCount = events.filter((e) => e === 'end').length;
    const completeCount = events.filter((e) => e === 'video_complete').length;
    const progressCount = events.filter((e) => e === 'video_progress').length;

    expect(events).toContain('pause');
    expect(endCount).toBe(2);
    expect(completeCount).toBe(2);
    // 50% milestone fires in pass 1 (10, 25, 50 = 3 events) and pass 2 (10, 25, 50 = 3 events) -> 6 events
    expect(progressCount).toBe(6);
  });

  it('tracks fullscreenEnter and fullscreenExit', () => {
    const container: MediaContainer = document.createElement('div');

    container.appendChild(video);
    document.body.appendChild(container);

    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container });

    // Enter fullscreen
    Object.defineProperty(document, 'fullscreenElement', {
      value: container,
      configurable: true,
      writable: true,
    });
    document.dispatchEvent(new Event('fullscreenchange'));

    // Exit fullscreen
    Object.defineProperty(document, 'fullscreenElement', {
      value: null,
      configurable: true,
      writable: true,
    });
    document.dispatchEvent(new Event('fullscreenchange'));

    const events = getDataLayer().map((e) => e.event);

    expect(events).toContain('fullscreenEnter');
    expect(events).toContain('fullscreenExit');

    container.remove();
  });

  it('tracks fullscreenEnter and fullscreenExit of an ancestor when container is null at attach', () => {
    const parent = document.createElement('div');

    parent.appendChild(video);
    document.body.appendChild(parent);

    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: null });

    // Enter fullscreen on ancestor
    Object.defineProperty(document, 'fullscreenElement', {
      value: parent,
      configurable: true,
      writable: true,
    });
    document.dispatchEvent(new Event('fullscreenchange'));

    // Exit fullscreen
    Object.defineProperty(document, 'fullscreenElement', {
      value: null,
      configurable: true,
      writable: true,
    });
    document.dispatchEvent(new Event('fullscreenchange'));

    const events = getDataLayer().map((e) => e.event);

    expect(events).toContain('fullscreenEnter');
    expect(events).toContain('fullscreenExit');

    parent.remove();
  });

  it('tracks fullscreenEnter and fullscreenExit on iOS presentation mode changes', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });

    Object.defineProperty(video, 'webkitPresentationMode', {
      value: 'fullscreen',
      configurable: true,
      writable: true,
    });
    video.dispatchEvent(new Event('webkitpresentationmodechanged'));

    Object.defineProperty(video, 'webkitPresentationMode', {
      value: 'inline',
      configurable: true,
      writable: true,
    });
    video.dispatchEvent(new Event('webkitpresentationmodechanged'));

    const events = getDataLayer().map((e) => e.event);

    expect(events).toContain('fullscreenEnter');
    expect(events).toContain('fullscreenExit');
  });

  it('tracks video_progress milestones at 10, 25, 50, and 75 percent', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });

    video.dispatchEvent(new Event('play'));

    // Advance to 10%
    Object.defineProperty(video, 'currentTime', { value: 10 });
    video.dispatchEvent(new Event('timeupdate'));

    // Advance to 50%
    Object.defineProperty(video, 'currentTime', { value: 50 });
    video.dispatchEvent(new Event('timeupdate'));

    const progressEvents = getDataLayer().filter((e) => e.event === 'video_progress');
    const percents = progressEvents.map((e) => e.video_percent);

    expect(percents).toEqual([10, 25, 50]);
  });

  it('skips video_progress milestones when streamType is live', () => {
    const extension = new GoogleAnalyticsExtension({ metadata: { video_stream_type: 'live' } });

    extension.attach({ media: video, container: mockContainer });
    video.dispatchEvent(new Event('play'));

    Object.defineProperty(video, 'currentTime', { value: 10 });
    video.dispatchEvent(new Event('timeupdate'));
    Object.defineProperty(video, 'currentTime', { value: 25 });
    video.dispatchEvent(new Event('timeupdate'));
    Object.defineProperty(video, 'currentTime', { value: 50 });
    video.dispatchEvent(new Event('timeupdate'));

    const progressEvents = getDataLayer().filter((e) => e.event === 'video_progress');

    expect(progressEvents).toHaveLength(0);
  });

  it('skips video_progress milestones when disableProgress is true', () => {
    const extension = new GoogleAnalyticsExtension({ disableProgress: true });

    extension.attach({ media: video, container: mockContainer });
    video.dispatchEvent(new Event('play'));

    Object.defineProperty(video, 'currentTime', { value: 50 });
    video.dispatchEvent(new Event('timeupdate'));

    const progressEvents = getDataLayer().filter((e) => e.event === 'video_progress');

    expect(progressEvents).toHaveLength(0);
  });

  it('handles looped playback on seeked: skips seek, dispatches video_complete and video_start, and resets milestones', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });
    video.dispatchEvent(new Event('play'));

    // Fire milestones up to 75%
    Object.defineProperty(video, 'currentTime', { value: 75 });
    video.dispatchEvent(new Event('timeupdate'));

    const initialProgress = getDataLayer().filter((e) => e.event === 'video_progress');

    expect(initialProgress.map((e) => e.video_percent)).toEqual([10, 25, 50, 75]);

    // Clear dataLayer to isolate events on loop restart
    window.dataLayer = [];

    // Simulate loop restart
    Object.defineProperty(video, 'loop', { value: true, configurable: true });
    Object.defineProperty(video, 'ended', { value: false, configurable: true });
    Object.defineProperty(video, 'currentTime', { value: 0 });
    video.dispatchEvent(new Event('seeked'));

    const loopEvents = getDataLayer().map((e) => e.event);

    expect(loopEvents).not.toContain('seek');
    expect(loopEvents).toEqual(['video_complete', 'video_start']);

    const completeEvent = getDataLayer().find((e) => e.event === 'video_complete');
    const startEvent = getDataLayer().find((e) => e.event === 'video_start');

    expect(completeEvent?.video_percent).toBe(100);
    expect(startEvent?.video_percent).toBe(0);

    // Advance through 50% again
    Object.defineProperty(video, 'currentTime', { value: 50 });
    video.dispatchEvent(new Event('timeupdate'));

    const newProgress = getDataLayer().filter((e) => e.event === 'video_progress');
    const percents = newProgress.map((e) => e.video_percent);

    expect(percents).toEqual([10, 25, 50]);
  });

  it('does not reset milestones on user seek to start when loop is false', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });
    video.dispatchEvent(new Event('play'));

    Object.defineProperty(video, 'currentTime', { value: 75 });
    video.dispatchEvent(new Event('timeupdate'));

    // User seeks to start without loop
    Object.defineProperty(video, 'loop', { value: false, configurable: true });
    Object.defineProperty(video, 'currentTime', { value: 0 });
    video.dispatchEvent(new Event('seeked'));

    // Advance to 50% again
    Object.defineProperty(video, 'currentTime', { value: 50 });
    video.dispatchEvent(new Event('timeupdate'));

    const allProgress = getDataLayer().filter((e) => e.event === 'video_progress');
    const percents = allProgress.map((e) => e.video_percent);

    expect(percents).toEqual([10, 25, 50, 75]);
  });

  it('uses metadata to override video_title, video_provider, video_url, and add custom dimensions', () => {
    const extension = new GoogleAnalyticsExtension({
      metadata: {
        video_title: 'Custom Title',
        video_provider: 'Custom Provider',
        video_url: 'https://example.com/custom.mp4',
        video_id: 'vid-123',
        video_series: 'Season 1',
        custom_dimension: 'test-value',
      },
    });

    extension.attach({ media: video, container: mockContainer });
    video.dispatchEvent(new Event('play'));

    const playEvent = getDataLayer().find((e) => e.event === 'play');

    expect(playEvent?.video_title).toBe('Custom Title');
    expect(playEvent?.video_provider).toBe('Custom Provider');
    expect(playEvent?.video_url).toBe('https://example.com/custom.mp4');
    expect(playEvent?.video_id).toBe('vid-123');
    expect(playEvent?.video_series).toBe('Season 1');
    expect(playEvent?.custom_dimension).toBe('test-value');
  });

  it('reports default video_stream_type as on-demand', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });
    video.dispatchEvent(new Event('play'));

    const playEvent = getDataLayer().find((e) => e.event === 'play');

    expect(playEvent?.video_stream_type).toBe('on-demand');
  });

  it('reports custom video_stream_type when configured in metadata', () => {
    const extension = new GoogleAnalyticsExtension({ metadata: { video_stream_type: 'live' } });

    extension.attach({ media: video, container: mockContainer });
    video.dispatchEvent(new Event('play'));

    const playEvent = getDataLayer().find((e) => e.event === 'play');

    expect(playEvent?.video_stream_type).toBe('live');
  });

  it('infers live video_stream_type from media.streamType', () => {
    const extension = new GoogleAnalyticsExtension();

    Object.defineProperty(video, 'streamType', { value: 'live', configurable: true });
    extension.attach({ media: video, container: mockContainer });
    video.dispatchEvent(new Event('play'));

    const playEvent = getDataLayer().find((e) => e.event === 'play');

    expect(playEvent?.video_stream_type).toBe('live');
  });

  it('updates video_stream_type when metadata property changes', () => {
    const extension = new GoogleAnalyticsExtension();

    extension.attach({ media: video, container: mockContainer });
    extension.metadata = { video_stream_type: 'live' };
    video.dispatchEvent(new Event('play'));

    const playEvent = getDataLayer().find((e) => e.event === 'play');

    expect(playEvent?.video_stream_type).toBe('live');
  });

  it('calls onEvent callback for interaction events', () => {
    const onEvent = vi.fn();
    const extension = new GoogleAnalyticsExtension({ onEvent, metadata: { video_stream_type: 'live' } });

    extension.attach({ media: video, container: mockContainer });

    video.dispatchEvent(new Event('play'));

    expect(onEvent).toHaveBeenCalledWith('play', expect.objectContaining({ video_stream_type: 'live' }));
    expect(onEvent).toHaveBeenCalledWith('video_start', expect.objectContaining({ video_stream_type: 'live' }));
  });
});
