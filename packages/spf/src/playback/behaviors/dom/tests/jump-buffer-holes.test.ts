import { describe, expect, it, vi } from 'vite-plus/test';

import { signal } from '../../../../core/signals/primitives';
import type { SourceBufferActor, SourceBufferActorContext } from '../../../actors/dom/source-buffer';
import { jumpBufferHoles } from '../jump-buffer-holes';

type Segments = SourceBufferActorContext['segments'];

/** Four 5 s segments, all fully appended. */
const appended = (): Segments =>
  [0, 5, 10, 15].map((startTime) => ({ id: `s${startTime}`, startTime, duration: 5, trackId: 't' }));

/** A 33 ms hole at 10 s, where the third segment's media starts. */
const SPLICE: Array<[number, number]> = [
  [0, 10],
  [10.033, 20],
];

function makeMediaElement(
  buffered: Array<[number, number]>,
  overrides: Partial<Record<'currentTime' | 'paused' | 'seeking' | 'ended' | 'readyState', number | boolean>> = {}
) {
  const mediaElement = document.createElement('video');
  const ranges = {
    length: buffered.length,
    start: (index: number) => buffered[index]![0],
    end: (index: number) => buffered[index]![1],
  };
  const values = {
    currentTime: 9.95,
    paused: false,
    seeking: false,
    ended: false,
    readyState: HTMLMediaElement.HAVE_CURRENT_DATA,
    buffered: ranges,
    ...overrides,
  };

  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(mediaElement, key, { value, writable: true });
  }

  return mediaElement;
}

function makeBufferActor(segments: Segments) {
  const snapshot = signal({ value: 'idle', context: { segments, bufferedRanges: [] } });

  // SAFETY: the behavior reads only `snapshot.context.segments`.
  return { actor: { snapshot } as unknown as SourceBufferActor, snapshot };
}

function setup(
  mediaElement: HTMLMediaElement,
  { video = appended(), audio = appended() }: { video?: Segments; audio?: Segments } = {},
  config: { maxBufferHole?: number } = {}
) {
  const videoBuffer = makeBufferActor(video);
  const audioBuffer = makeBufferActor(audio);
  // The buffer actors are read without being declared (see the behavior), so
  // they ride along on the context object rather than its declared type.
  const context = {
    mediaElement: signal<HTMLMediaElement | undefined>(mediaElement),
    videoBufferActor: signal<SourceBufferActor | undefined>(videoBuffer.actor),
    audioBufferActor: signal<SourceBufferActor | undefined>(audioBuffer.actor),
  };
  // SAFETY: the setup returns a cleanup function; `BehaviorCleanup` also allows `void` and `{ destroy }`.
  const cleanup = jumpBufferHoles.setup({ state: {}, context, config }) as () => void;

  mediaElement.dispatchEvent(new Event('waiting'));

  return { audioBuffer, cleanup };
}

describe('jumpBufferHoles', () => {
  it('moves a playhead stalled at a permanent hole into the next range', () => {
    const mediaElement = makeMediaElement(SPLICE);

    setup(mediaElement);

    expect(mediaElement.currentTime).toBeCloseTo(10.043, 6);
  });

  it.each([
    {
      name: 'a segment spanning the hole is still to load',
      media: {},
      buffers: { audio: appended().filter((segment) => segment.startTime !== 10) },
    },
    {
      name: 'a segment spanning the hole is still appending',
      media: {},
      buffers: {
        audio: appended().map((segment) => (segment.startTime === 10 ? { ...segment, partial: true } : segment)),
      },
    },
    { name: 'playback has not stalled', media: { readyState: HTMLMediaElement.HAVE_ENOUGH_DATA }, buffers: {} },
    { name: 'it is paused', media: { paused: true }, buffers: {} },
    { name: 'it has ended', media: { ended: true }, buffers: {} },
    { name: 'the playhead is not near the end of its range', media: { currentTime: 5 }, buffers: {} },
  ])('leaves the playhead when $name', ({ media, buffers }) => {
    const mediaElement = makeMediaElement(SPLICE, media);
    const before = mediaElement.currentTime;

    setup(mediaElement, buffers);

    expect(mediaElement.currentTime).toBe(before);
  });

  it('leaves a hole longer than maxBufferHole', () => {
    const wide: Array<[number, number]> = [
      [0, 10],
      [11.5, 20],
    ];
    const mediaElement = makeMediaElement(wide);

    setup(mediaElement);
    expect(mediaElement.currentTime).toBe(9.95);

    const tolerant = makeMediaElement(wide);

    setup(tolerant, {}, { maxBufferHole: 2 });
    expect(tolerant.currentTime).toBeCloseTo(11.51, 6);
  });

  it('moves a seek that lands inside a permanent hole, even while paused', () => {
    const mediaElement = makeMediaElement(SPLICE, { currentTime: 10.01, seeking: true, paused: true });

    setup(mediaElement);

    expect(mediaElement.currentTime).toBeCloseTo(10.043, 6);
  });

  it('moves a seek into a hole once the segments spanning it are appended', async () => {
    const mediaElement = makeMediaElement(SPLICE, { currentTime: 10.01, seeking: true });
    const { audioBuffer } = setup(mediaElement, { audio: appended().filter((segment) => segment.startTime !== 10) });

    expect(mediaElement.currentTime).toBe(10.01);

    audioBuffer.snapshot.set({ value: 'idle', context: { segments: appended(), bufferedRanges: [] } });

    await vi.waitFor(() => expect(mediaElement.currentTime).toBeCloseTo(10.043, 6));
  });

  it('stops checking once cleaned up', () => {
    const mediaElement = makeMediaElement(SPLICE, { readyState: HTMLMediaElement.HAVE_ENOUGH_DATA });
    const { cleanup } = setup(mediaElement);

    cleanup();
    Object.defineProperty(mediaElement, 'readyState', { value: HTMLMediaElement.HAVE_CURRENT_DATA });
    mediaElement.dispatchEvent(new Event('waiting'));

    expect(mediaElement.currentTime).toBe(9.95);
  });
});
