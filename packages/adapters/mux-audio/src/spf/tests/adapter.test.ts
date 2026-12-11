/**
 * SPF-backed MuxAudioAdapter tests.
 *
 * The Mux surface is the shared mixin's, covered against the video flavor in `../mux-video/tests/adapter.test.ts`.
 * What's worth asserting here is that applying it to the audio-only Media keeps that surface intact — the two extend
 * different bases, so nothing guarantees it but a test — plus the two things this flavor decides for itself.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { MuxAudioAdapter } from '../adapter';

// The document Mux serves for the asset, the first chapter standing for it.
const DOCUMENT = [{ 'start-time': 0, titles: [{ language: 'und', title: 'Big Buck Bunny' }] }];

// Every Mux source fetches its metadata, so no test here reaches the network.
// jsdom has no MediaSource; standing one in keeps these sources on SPF.
beforeEach(() => {
  // Only the metadata document is answered: a manifest would take the engine
  // on to MediaSource, which jsdom does not have.
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request) =>
      String(input).includes('metadata.json')
        ? new Response(JSON.stringify(DOCUMENT), { status: 200 })
        : new Promise<Response>(() => {})
    )
  );
  vi.stubGlobal('MediaSource', class {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MuxAudioAdapter', () => {
  it('plays through the MPEG-TS audio engine', () => {
    const media = new MuxAudioAdapter();

    media.source = { playbackId: 'abc123' };

    expect(media.engineName).toBe('spf-hls-audio-mpeg-ts');
  });

  it('plays natively when the browser has no Media Source Extensions', () => {
    vi.stubGlobal('MediaSource', undefined);
    const media = new MuxAudioAdapter();
    const audio = document.createElement('audio');

    // SAFETY: the host adapter is the video one, as on the hls.js-backed flavor;
    // `<mux-audio>` attaches an `<audio>` to it the same way.
    media.attach(audio as unknown as HTMLVideoElement);
    media.source = { playbackId: 'abc123' };

    expect(media.engineName).toBe('browser');
    expect(media.engine).toBe(null);
    expect(audio.getAttribute('src')).toBe('https://stream.mux.com/abc123.m3u8');
  });

  it('plays natively when preferPlayback asks for it, and keeps asking on the next src', () => {
    const media = new MuxAudioAdapter();

    media.source = { playbackId: 'abc123', preferPlayback: 'native' };
    media.src = 'https://stream.mux.com/def456';

    expect(media.source).toEqual({ playbackId: 'def456', preferPlayback: 'native' });
    expect(media.engineName).toBe('browser');
  });

  it('defaults source to null', () => {
    expect(new MuxAudioAdapter().source).toBe(null);
  });

  it('defaults preload to metadata, which is what the engine does', () => {
    const media = new MuxAudioAdapter();

    media.source = { playbackId: 'abc123' };

    expect(media.preload).toBe('metadata');
    expect(media.engine?.state.preload.get()).toBe('metadata');
  });

  it('derives src from source.playbackId', () => {
    const media = new MuxAudioAdapter();

    media.source = { playbackId: 'abc123' };

    expect(media.src).toBe('https://stream.mux.com/abc123.m3u8');
  });

  it('parses a Mux src into a structured source', () => {
    const media = new MuxAudioAdapter();

    media.src = 'https://stream.mux.com/abc123.m3u8?max_resolution=720p';

    expect(media.source).toEqual({ playbackId: 'abc123', playback: { maxResolution: '720p' } });
  });

  it('keeps a non-Mux src as a plain source.src', () => {
    const media = new MuxAudioAdapter();

    media.src = 'https://example.com/audio.m3u8';

    expect(media.source).toEqual({ src: 'https://example.com/audio.m3u8' });
    expect(media.src).toBe('https://example.com/audio.m3u8');
  });

  it('dispatches sourcechange when source changes', () => {
    const media = new MuxAudioAdapter();
    const onSourceChange = vi.fn();

    media.addEventListener('sourcechange', onSourceChange);

    media.source = { playbackId: 'abc123' };

    expect(onSourceChange).toHaveBeenCalledTimes(1);
  });

  it('derives poster and storyboard URLs, for a video asset played as audio', () => {
    // Kept rather than dropped: a playback ID played as audio is usually a video
    // asset, whose images exist. The element ignores them.
    const media = new MuxAudioAdapter();

    media.source = { playbackId: 'abc123' };

    expect(media.contentData).toEqual({
      poster: 'https://image.mux.com/abc123/thumbnail.webp',
      storyboard: 'https://image.mux.com/abc123/storyboard.vtt?format=webp',
    });
  });

  it('dispatches contentdatachange when the derived urls change', () => {
    const media = new MuxAudioAdapter();
    const onContentDataChange = vi.fn();

    media.addEventListener('contentdatachange', onContentDataChange);

    media.source = { playbackId: 'abc123' };

    expect(onContentDataChange).toHaveBeenCalledTimes(1);
  });

  it('loads the title from the asset metadata, like the video flavor', async () => {
    const media = new MuxAudioAdapter();

    media.attach(document.createElement('audio'));
    media.source = { playbackId: 'abc123' };
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });

    expect(fetch).toHaveBeenCalledWith('https://stream.mux.com/abc123/metadata.json', expect.anything());
    expect(media.contentData.title).toBe('Big Buck Bunny');
  });

  it('points unplayable-source copy at the hls.js-backed Media', () => {
    // The audio-only adapter gained the suggestion seam for this: SPF plays
    // neither MPEG-TS nor DRM whichever engine variant is underneath. Named by
    // flavor rather than by import path, as on the video Media.
    expect(MuxAudioAdapter.alternativeMediaSuggestion).toContain('hls-js');
    expect(MuxAudioAdapter.alternativeMediaSuggestion).not.toContain('@videojs/');
  });
});
