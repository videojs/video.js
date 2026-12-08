import { render } from '@testing-library/react';
import type { OpenMoqAdapter, OpenMoqSource } from '@videojs/openmoq-video';
import { createRef, useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { OpenMoqVideo } from '../openmoq-video';

const url = 'https://relay.example.com/moq';
const otherUrl = 'https://relay.example.com/other';
const certHash = () => new Uint8Array([0x3b, 0x59, 0x05, 0x2b]).buffer;

describe('OpenMoqVideo', () => {
  beforeEach(() => {
    // Playa opens a WebTransport session on load; one that never connects keeps the load pending.
    vi.stubGlobal(
      'WebTransport',
      class {
        ready = new Promise(() => {});
        closed = new Promise(() => {});
        close() {}
      }
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders a video with its fallback and a hidden canvas with no bitmap beside it', () => {
    const { container } = render(<OpenMoqVideo className="frame" style={{ borderRadius: 8 }} />);
    const video = container.querySelector('video')!;
    const canvas = video.parentElement!.querySelector('canvas')!;

    expect(video.className).toBe('frame');
    expect(video.style.borderRadius).toBe('8px');
    expect(video.querySelector('a')?.getAttribute('href')).toBe('https://videojs.org/help');
    expect(canvas.className).toBe('frame');
    expect(canvas.hidden).toBe(true);
    expect([canvas.width, canvas.height]).toEqual([0, 0]);
  });

  it('puts the canvas defaults and the hidden rule in the base layer, scoped to its own wrapper', () => {
    const { container } = render(<OpenMoqVideo />);
    const wrapper = container.firstElementChild!;
    const canvas = wrapper.querySelector('canvas')!;
    const css = document.querySelector('style[data-href="videojs-openmoq-video"]')!.textContent!;
    const [, defaultsSelector, declarations, hiddenSelector, hiddenDeclarations] = css.match(
      /^@layer base\{(.+?)\{(.*?)\}(.+?)\{(.*?)\}\}$/
    )!;

    expect(wrapper.hasAttribute('data-openmoq-video')).toBe(true);
    expect(defaultsSelector).toBe(':where([data-openmoq-canvas])');
    expect(canvas.matches(defaultsSelector!)).toBe(true);
    expect(declarations!.split(';')).toEqual([
      'width:100%',
      'height:100%',
      'vertical-align:top',
      'border-radius:var(--media-video-border-radius)',
      'object-fit:var(--media-object-fit,contain)',
      'object-position:var(--media-object-position,center)',
    ]);
    expect(hiddenSelector).toBe('[data-openmoq-video]>[hidden]');
    expect(canvas.matches(hiddenSelector!)).toBe(true);
    expect(hiddenDeclarations).toBe('display:none!important');
    expect(canvas.style).toMatchObject({ width: '', height: '', verticalAlign: '', borderRadius: '', objectFit: '' });
  });

  it('renders the default rule once however many players there are, and hydrates the server markup', () => {
    const players = (
      <>
        <OpenMoqVideo />
        <OpenMoqVideo />
      </>
    );
    const html = renderToString(players);
    const client = render(players).container;
    const server = document.body.appendChild(document.createElement('div'));
    const onRecoverableError = vi.fn();
    const consoleError = vi.spyOn(console, 'error');

    server.innerHTML = html;
    render(players, { container: server, hydrate: true, onRecoverableError });

    expect(html.match(/<style /g)).toHaveLength(1);
    expect(html.match(/<canvas hidden="" width="0" height="0" data-openmoq-canvas="">/g)).toHaveLength(2);
    expect(client.querySelector('style')).toBeNull();
    expect(document.head.querySelectorAll('style[data-href="videojs-openmoq-video"]')).toHaveLength(1);
    expect(server.querySelectorAll('style')).toHaveLength(1);
    expect(server.querySelectorAll('canvas[data-openmoq-canvas]')).toHaveLength(2);
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('gives the canvas the className and style the video gets, and nothing else', () => {
    const { container } = render(
      <OpenMoqVideo id="player" className="frame" style={{ width: 320, borderRadius: 8 }} />
    );
    const canvas = container.querySelector('canvas')!;

    expect(canvas.className).toBe('frame');
    expect(canvas.style).toMatchObject({ width: '320px', height: '', verticalAlign: '', borderRadius: '8px' });
    expect(canvas.hidden).toBe(true);
    expect(canvas.id).toBe('');
  });

  it('keeps the surface the adapter shows when className or style change', () => {
    const { container, rerender } = render(<OpenMoqVideo className="frame" style={{ display: 'block' }} />);
    const video = container.querySelector('video')!;
    const canvas = container.querySelector('canvas')!;

    // As the adapter leaves them once a LOC catalog is ready.
    video.hidden = true;
    canvas.hidden = false;
    rerender(<OpenMoqVideo className="other" style={{ display: 'flex', opacity: 0.5 }} />);

    expect(video.hidden).toBe(true);
    expect(video.style.display).toBe('flex');
    expect(canvas.hidden).toBe(false);
    expect(canvas.className).toBe('other');
    expect(canvas.style.opacity).toBe('0.5');
  });

  it('loads the source it is given and hands out the media that plays it', async () => {
    const source: OpenMoqSource = { url, namespace: 'live/room', certHash: certHash(), draftVersion: 18 };
    const ref = createRef<HTMLVideoElement>();
    const mediaRef = createRef<OpenMoqAdapter>();
    const onLoadStart = vi.fn();
    const { container } = render(
      <OpenMoqVideo ref={ref} mediaRef={mediaRef} source={source} onLoadStart={onLoadStart} />
    );
    const video = container.querySelector('video')!;

    expect(ref.current).toBe(video);
    expect(mediaRef.current?.source).toEqual(source);
    expect(video.hasAttribute('source')).toBe(false);

    await vi.waitFor(() => expect(onLoadStart).toHaveBeenCalledOnce());

    expect(mediaRef.current?.engine).not.toBeNull();
  });

  it('keeps the stream when a re-render passes an equal source as a new object', async () => {
    const mediaRef = createRef<OpenMoqAdapter>();
    const onLoadStart = vi.fn();
    const onEmptied = vi.fn();
    const props = { mediaRef, onLoadStart, onEmptied };
    const { rerender } = render(
      <OpenMoqVideo {...props} source={{ url, namespace: 'live/room', certHash: certHash() }} />
    );

    await vi.waitFor(() => expect(mediaRef.current?.engine).not.toBeNull());

    const engine = mediaRef.current?.engine;

    rerender(<OpenMoqVideo {...props} source={{ url, namespace: 'live/room', certHash: certHash() }} />);

    expect(mediaRef.current?.engine).toBe(engine);
    expect(onEmptied).not.toHaveBeenCalled();
    expect(onLoadStart).toHaveBeenCalledOnce();
  });

  it('keeps one stream under a parent that re-renders on its media events, whatever src it is handed', async () => {
    const mediaRef = createRef<OpenMoqAdapter>();
    const onLoadStart = vi.fn();
    const onEmptied = vi.fn();
    // A plain-JS caller can still pass `src`; it must reach neither the adapter nor the video.
    const stray = { src: otherUrl } satisfies Record<string, string>;

    function Parent() {
      const [, setRenders] = useState(0);
      const rerender = () => setRenders((renders) => renders + 1);

      return (
        <OpenMoqVideo
          {...stray}
          mediaRef={mediaRef}
          source={{ url, namespace: 'live/room', certHash: certHash() }}
          onLoadStart={() => {
            onLoadStart();
            rerender();
          }}
          onEmptied={() => {
            onEmptied();
            rerender();
          }}
        />
      );
    }

    const { container } = render(<Parent />);

    await vi.waitFor(() => expect(onLoadStart).toHaveBeenCalledOnce());
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(onLoadStart).toHaveBeenCalledOnce();
    expect(onEmptied).not.toHaveBeenCalled();
    expect(mediaRef.current?.src).toBe(url);
    expect(container.querySelector('video')!.hasAttribute('src')).toBe(false);
  });

  it('moves to another namespace, and releases the stream when the source is removed or it unmounts', async () => {
    const mediaRef = createRef<OpenMoqAdapter>();
    const onLoadStart = vi.fn();
    const onEmptied = vi.fn();
    const props = { mediaRef, onLoadStart, onEmptied };
    const { rerender, unmount } = render(<OpenMoqVideo {...props} source={{ url, namespace: 'live/room' }} />);

    await vi.waitFor(() => expect(onLoadStart).toHaveBeenCalledOnce());

    rerender(<OpenMoqVideo {...props} source={{ url, namespace: 'live/other' }} />);

    expect(onEmptied).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(onLoadStart).toHaveBeenCalledTimes(2));
    expect(mediaRef.current?.engine).not.toBeNull();

    rerender(<OpenMoqVideo {...props} />);

    expect(mediaRef.current?.engine).toBeNull();

    rerender(<OpenMoqVideo {...props} source={{ url, namespace: 'live/room' }} />);
    await vi.waitFor(() => expect(mediaRef.current?.engine).not.toBeNull());

    const media = mediaRef.current!;

    unmount();

    expect(media.engine).toBeNull();
  });
});
