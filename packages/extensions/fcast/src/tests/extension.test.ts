import { PlayerExtensionCoordinator } from '@videojs/core/dom';
import { describe, expect, it, vi } from 'vite-plus/test';

import { FCastExtension, type FCastSender, type FCastSnapshot } from '../index';

class Sender extends EventTarget implements FCastSender {
  snapshot: FCastSnapshot = {
    available: true,
    connection: 'disconnected',
    playbackState: 'idle',
    paused: true,
    currentTime: 0,
    duration: NaN,
    volume: 1,
    speed: 1,
  };

  publish(change: Partial<FCastSnapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    this.dispatchEvent(new Event('change'));
  }

  prompt = vi.fn(async () => this.publish({ connection: 'connecting' }));
  disconnect = vi.fn(async () => this.publish({ connection: 'disconnected' }));
  load = vi.fn(async () => {});
  play = vi.fn(async () => {});
  pause = vi.fn(async () => {});
  seek = vi.fn(async () => {});
  setVolume = vi.fn(async () => {});
  setSpeed = vi.fn(async () => {});
}

function setup() {
  const player = new PlayerExtensionCoordinator(() => {});
  const sender = new Sender();
  const extension = new FCastExtension({ sender });
  const release = player.register(extension);
  const video = document.createElement('video');

  video.src = 'https://example.com/film.mp4?x=1';
  video.currentTime = 12;
  video.volume = 0.4;
  video.playbackRate = 1.5;
  video.play = vi.fn(async () => {});
  video.pause = vi.fn();
  player.attach({ media: video, container: null });

  const media = player.getStoreMedia(video);
  const connect = () => sender.publish({ connection: 'connected', protocolVersion: 4 });

  return { sender, extension, video, media, connect, release };
}

describe('FCastExtension', () => {
  it('keeps a stable remote and lets a connected user stop after discovery is lost', async () => {
    const { media, sender, connect } = setup();
    const remote = media.remote;
    const available = vi.fn();
    const id = await remote.watchAvailability(available);

    expect(available).toHaveBeenCalledWith(true);

    await remote.prompt();
    expect(remote.state).toBe('connecting');
    connect();
    sender.publish({ available: false });
    expect(media.remote).toBe(remote);
    expect(remote.state).toBe('connected');
    expect(available).toHaveBeenCalledTimes(1);

    await remote.prompt();
    expect(sender.disconnect).toHaveBeenCalledOnce();
    expect(available).toHaveBeenLastCalledWith(false);
    await remote.cancelWatchAvailability(id);
    sender.publish({ available: true });
    expect(available).toHaveBeenCalledTimes(2);
  });

  it.each([undefined, 3, 5])('refuses protocol version %s before pausing or loading', (protocolVersion) => {
    const { sender, video } = setup();
    const error = vi.fn();

    video.addEventListener('fcasterror', error);
    sender.publish({ connection: 'connected', protocolVersion });

    expect(sender.load).not.toHaveBeenCalled();
    expect(video.pause).not.toHaveBeenCalled();
    expect(sender.disconnect).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledOnce();
  });

  it('loads once per source and carries the playback intent across source changes', () => {
    const { sender, video, connect } = setup();

    video.muted = true;
    connect();
    video.dispatchEvent(new Event('loadstart'));
    expect(sender.load).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        url: video.src,
        contentType: 'video/mp4',
        time: 12,
        volume: 0,
        speed: 1.5,
        paused: true,
      })
    );

    sender.publish({ paused: false, playbackState: 'playing', currentTime: 15 });
    video.src = 'https://example.com/live.m3u8';
    video.dispatchEvent(new Event('loadstart'));
    expect(sender.load).toHaveBeenLastCalledWith(
      expect.objectContaining({
        url: video.src,
        contentType: 'application/x-mpegurl',
        time: 0,
        paused: false,
      })
    );
  });

  it('requires a reachable URL and a MIME type and respects disableRemotePlayback', async () => {
    const { extension, video, media } = setup();

    video.src = 'blob:https://example.com/id';
    await expect(media.remote.prompt()).rejects.toMatchObject({ name: 'NotSupportedError' });
    extension.src = '/stream';
    await expect(media.remote.prompt()).rejects.toMatchObject({ name: 'NotSupportedError' });
    extension.contentType = 'video/mp4';
    video.disableRemotePlayback = true;
    await expect(media.remote.prompt()).rejects.toMatchObject({ name: 'NotSupportedError' });
  });

  it('routes commands and projects receiver changes through the facade until disconnect', async () => {
    const { sender, video, media, connect } = setup();

    connect();
    expect(video.pause).toHaveBeenCalledOnce();
    const seeked = vi.fn();

    video.addEventListener('seeked', seeked);

    await media.play();
    media.pause();
    media.currentTime = 25;
    media.playbackRate = 2;
    media.volume = 0.6;
    expect(sender.play).toHaveBeenCalledOnce();
    expect(sender.pause).toHaveBeenCalledOnce();
    expect(sender.seek).toHaveBeenCalledWith(25);
    expect(sender.setSpeed).toHaveBeenCalledWith(2);
    expect(sender.setVolume).toHaveBeenCalledWith(0.6);
    await vi.waitFor(() => expect(seeked).toHaveBeenCalledOnce());

    sender.publish({ currentTime: 26, duration: 90, paused: false, playbackState: 'playing', speed: 2, volume: 0.6 });
    expect(media.currentTime).toBe(26);
    expect(media.duration).toBe(90);
    expect(media.paused).toBe(false);
    expect(video.currentTime).toBe(12);
    media.muted = true;
    expect(sender.setVolume).toHaveBeenLastCalledWith(0);
    sender.publish({ volume: 0 });
    expect(media.muted).toBe(true);
    media.muted = false;
    expect(sender.setVolume).toHaveBeenLastCalledWith(0.6);

    await sender.disconnect();
    expect(video.currentTime).toBe(26);
    expect(video.play).toHaveBeenCalledOnce();
    expect(media.playbackRate).toBe(1.5);
  });

  it('returns to local playback when the first load fails', async () => {
    const { sender, video, connect, media } = setup();
    const failure = new Error('load failed');
    const onError = vi.fn();

    video.addEventListener('fcasterror', onError);
    Object.defineProperty(video, 'paused', { value: false });
    sender.load.mockRejectedValueOnce(failure);

    connect();
    await Promise.resolve();

    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ detail: failure }));
    expect(media.remote.state).toBe('disconnected');
    expect(video.play).toHaveBeenCalledOnce();
    expect(video.currentTime).toBe(12);
  });

  it('finishes a pending seek without starting a detached video', async () => {
    const { sender, video, media, connect, release } = setup();

    connect();
    sender.publish({ playbackState: 'playing', paused: false });
    const seeked = vi.fn();

    video.addEventListener('seeked', seeked);
    media.currentTime = 20;
    release();
    await Promise.resolve();
    expect(seeked).toHaveBeenCalledOnce();
    expect(video.play).not.toHaveBeenCalled();
  });

  it('releases an old session and ignores late load failures', async () => {
    const { sender, extension, connect, release } = setup();
    const next = new Sender();

    sender.load.mockRejectedValueOnce(new Error('stale'));
    connect();
    extension.sender = next;
    next.publish({ connection: 'connected', protocolVersion: 4 });
    await Promise.resolve();
    expect(sender.disconnect).toHaveBeenCalledOnce();
    expect(next.disconnect).not.toHaveBeenCalled();

    release();
    expect(next.disconnect).toHaveBeenCalledOnce();
    next.publish({ connection: 'connected' });
    expect(next.load).toHaveBeenCalledOnce();
  });
});
