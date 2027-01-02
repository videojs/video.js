import { describe, expect, it, vi } from 'vite-plus/test';

import { MediaTracksMixin } from '../mixin';
import type { RenditionEvent } from '../rendition-event';

class TestMedia extends EventTarget {}
const TestMediaWithTracks = MediaTracksMixin(TestMedia);

describe('MediaTracksMixin', () => {
  it('backs audioTracks with track-list authoring methods', () => {
    const media = new TestMediaWithTracks();

    const track = media.addAudioTrack('main', 'English', 'en');

    expect(media.audioTracks.length).toBe(1);
    expect(media.audioTracks[0]).toBe(track);
    expect([...media.audioTracks]).toEqual([track]);
    expect(track.label).toBe('English');
    expect(track.language).toBe('en');
  });

  it('removes audio tracks', () => {
    const media = new TestMediaWithTracks();

    const track = media.addAudioTrack('main');

    expect(media.audioTracks.length).toBe(1);

    media.removeAudioTrack(track);
    expect(media.audioTracks.length).toBe(0);
  });

  it('exposes renditions of the selected video track only', () => {
    const media = new TestMediaWithTracks();

    const selected = media.addVideoTrack('main');

    selected.selected = true;
    selected.addRendition('high.m3u8', 1920, 1080);
    selected.addRendition('low.m3u8', 640, 360);

    const hidden = media.addVideoTrack('alternative');

    hidden.addRendition('alt.m3u8', 1280, 720);

    expect(media.videoTracks.length).toBe(2);
    expect(media.videoRenditions.length).toBe(2);
    expect([...media.videoRenditions].map((rendition) => rendition.width)).toEqual([1920, 640]);
  });

  it('does not dispatch removetrack when the video track is not in the list', async () => {
    const media = new TestMediaWithTracks();
    const onRemoveTrack = vi.fn();

    media.videoTracks.addEventListener('removetrack', onRemoveTrack);

    const track = media.addVideoTrack('main');

    media.removeVideoTrack(track);
    media.removeVideoTrack(track);
    await Promise.resolve();

    expect(onRemoveTrack).toHaveBeenCalledTimes(1);
  });

  it('does not dispatch removetrack when the audio track is not in the list', async () => {
    const media = new TestMediaWithTracks();
    const onRemoveTrack = vi.fn();

    media.audioTracks.addEventListener('removetrack', onRemoveTrack);

    const track = media.addAudioTrack('main');

    media.removeAudioTrack(track);
    media.removeAudioTrack(track);
    await Promise.resolve();

    expect(onRemoveTrack).toHaveBeenCalledTimes(1);
  });

  it('makes video track selection exclusive', () => {
    const media = new TestMediaWithTracks();

    const first = media.addVideoTrack('main');
    const second = media.addVideoTrack('alternative');

    first.selected = true;
    second.selected = true;

    expect(first.selected).toBe(false);
    expect(second.selected).toBe(true);
    expect(media.videoTracks.selectedIndex).toBe(1);
  });

  it('replaces the videoRenditions entries when the selected video track switches', async () => {
    const media = new TestMediaWithTracks();
    const events: Array<{ type: string; rendition?: unknown }> = [];

    const first = media.addVideoTrack('main');

    first.selected = true;

    const firstRendition = first.addRendition('first.m3u8', 1920, 1080);
    const second = media.addVideoTrack('alternative');
    const secondRendition = second.addRendition('second.m3u8', 854, 480);

    await Promise.resolve();

    for (const type of ['addrendition', 'removerendition', 'change'] as const) {
      media.videoRenditions.addEventListener(type, (event) => {
        events.push({ type, rendition: (event as Partial<RenditionEvent>).rendition });
      });
    }

    second.selected = true;
    await Promise.resolve();

    expect(events).toEqual([
      { type: 'addrendition', rendition: secondRendition },
      { type: 'removerendition', rendition: firstRendition },
    ]);
    expect([...media.videoRenditions].map((rendition) => rendition.height)).toEqual([480]);
  });

  it('dispatches removerendition when the selected video track is deselected', async () => {
    const media = new TestMediaWithTracks();
    const onRemoveRendition = vi.fn();

    const track = media.addVideoTrack('main');

    track.selected = true;

    const rendition = track.addRendition('main.m3u8', 1920, 1080);

    await Promise.resolve();

    media.videoRenditions.addEventListener('removerendition', onRemoveRendition);
    track.selected = false;
    await Promise.resolve();

    expect(onRemoveRendition).toHaveBeenCalledWith(expect.objectContaining({ rendition }));
    expect(media.videoRenditions.length).toBe(0);
  });

  it('dispatches removerendition when the selected video track is removed', async () => {
    const media = new TestMediaWithTracks();
    const onRemoveRendition = vi.fn();

    const track = media.addVideoTrack('main');

    track.selected = true;

    const rendition = track.addRendition('main.m3u8', 1920, 1080);

    await Promise.resolve();

    media.videoRenditions.addEventListener('removerendition', onRemoveRendition);
    media.removeVideoTrack(track);
    await Promise.resolve();

    expect(onRemoveRendition).toHaveBeenCalledWith(expect.objectContaining({ rendition }));
    expect(media.videoRenditions.length).toBe(0);
  });
  it('dispatches addrendition once when renditions are added before the video track is selected', async () => {
    const media = new TestMediaWithTracks();
    const onAddRendition = vi.fn();

    media.videoRenditions.addEventListener('addrendition', onAddRendition);

    const track = media.addVideoTrack('main');
    const rendition = track.addRendition('main.m3u8', 1920, 1080);

    track.selected = true;
    await Promise.resolve();

    expect(onAddRendition).toHaveBeenCalledOnce();
    expect(onAddRendition).toHaveBeenCalledWith(expect.objectContaining({ rendition }));
  });

  it('dispatches removerendition when a rendition is removed before the video track is deselected', async () => {
    const media = new TestMediaWithTracks();
    const onRemoveRendition = vi.fn();

    const track = media.addVideoTrack('main');

    track.selected = true;

    const rendition = track.addRendition('main.m3u8', 1920, 1080);

    await Promise.resolve();

    media.videoRenditions.addEventListener('removerendition', onRemoveRendition);
    track.removeRendition(rendition);
    track.selected = false;
    await Promise.resolve();

    expect(onRemoveRendition).toHaveBeenCalledOnce();
    expect(onRemoveRendition).toHaveBeenCalledWith(expect.objectContaining({ rendition }));
  });
  it('dispatches removerendition once when a removed video track is deselected', async () => {
    const media = new TestMediaWithTracks();
    const onRemoveRendition = vi.fn();

    const track = media.addVideoTrack('main');

    track.selected = true;
    track.addRendition('main.m3u8', 1920, 1080);
    await Promise.resolve();

    media.videoRenditions.addEventListener('removerendition', onRemoveRendition);
    media.removeVideoTrack(track);
    track.selected = false;
    await Promise.resolve();

    expect(onRemoveRendition).toHaveBeenCalledOnce();
  });

  it('ignores selecting a removed video track', async () => {
    const media = new TestMediaWithTracks();
    const onRemoveRendition = vi.fn();

    const removed = media.addVideoTrack('main');
    const kept = media.addVideoTrack('alternative');

    removed.addRendition('removed.m3u8', 1920, 1080);
    kept.selected = true;
    media.removeVideoTrack(removed);
    await Promise.resolve();

    media.videoRenditions.addEventListener('removerendition', onRemoveRendition);
    removed.selected = true;
    await Promise.resolve();

    expect(kept.selected).toBe(true);
    expect(onRemoveRendition).not.toHaveBeenCalled();
  });

  it('ignores rendition changes on a removed video track', async () => {
    const media = new TestMediaWithTracks();
    const onChange = vi.fn();
    const onActiveChange = vi.fn();

    const track = media.addVideoTrack('main');

    track.selected = true;

    const rendition = track.addRendition('main.m3u8', 1920, 1080);

    media.removeVideoTrack(track);
    await Promise.resolve();

    media.videoRenditions.addEventListener('change', onChange);
    media.videoRenditions.addEventListener('activechange', onActiveChange);
    rendition.selected = true;
    rendition.active = true;
    await Promise.resolve();

    expect(onChange).not.toHaveBeenCalled();
    expect(onActiveChange).not.toHaveBeenCalled();
  });
});
