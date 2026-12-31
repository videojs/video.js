import { describe, expect, it } from 'vite-plus/test';

import { StatsGraphs, StatsSnapshot } from '../utils';
import { createReading } from './reading';

function snapshot(...args: Parameters<typeof createReading>) {
  return new StatsSnapshot(createReading(...args), { readStats: async () => undefined }, new StatsGraphs());
}

describe('StatsSnapshot', () => {
  it('formats each figure it knows', () => {
    const reading = new StatsSnapshot(
      createReading({
        engine: 'hlsjs',
        delivery: 'mse',
        viewportWidth: 679,
        viewportHeight: 382,
        pixelRatio: 2,
        videoWidth: 1920,
        videoHeight: 1080,
        frameRate: 29.97,
        decodedFrames: 90,
        droppedFrames: 0,
        bandwidthEstimate: 27_008_700,
        bytesLoaded: 12_345_678,
        bufferAhead: 18.734,
        liveLatency: 4.2,
        targetLiveLatency: 3,
        startupTime: 321.6,
        stalls: 2,
        stallTime: 1.5,
      }),
      {
        readStats: async () => undefined,
        activeVideoRendition: {
          id: '1',
          width: 1920,
          height: 1080,
          bitrate: 5_000_000,
          codec: 'avc1.64002A',
          selected: false,
        },
        videoRenditionList: [{ id: '1', selected: false }],
      },
      new StatsGraphs()
    );
    const ids = ['engine', 'viewport', 'resolution', 'frames', 'rendition', 'codecs', 'bandwidth'];
    const more = ['downloaded', 'buffer', 'latency', 'startup', 'stalls'];

    expect([...ids, ...more].map((id) => [reading.row(id)?.label, reading.row(id)?.value])).toEqual([
      ['Engine', 'hlsjs / Media Source'],
      ['Viewport', '679×382 (2×)'],
      ['Resolution', '1920×1080 @ 29.97 fps'],
      ['Frames', '0 dropped of 90'],
      ['Rendition', '1920×1080 · 5 Mbps (auto)'],
      ['Codecs', 'avc1.64002A'],
      ['Connection speed', '27.01 Mbps'],
      ['Downloaded', '12.3 MB'],
      ['Buffer health', '18.73 s'],
      ['Live latency', '4.20 s (target 3.00 s)'],
      ['Startup time', '322 ms'],
      ['Stalls', '2 (1.50 s)'],
    ]);
  });

  it('has no row for a figure it does not have', () => {
    expect(snapshot({ engine: 'youtube' }).row('buffer')).toBeUndefined();
  });

  it('shows a source URL without its protocol or query, but copies it whole', () => {
    const url = 'https://example.com/a.mp4?token=secret#t=10';

    expect(snapshot({ sourceUrl: url }).row('url')).toEqual({
      id: 'url',
      label: 'Source',
      value: 'example.com/a.mp4',
      copy: url,
    });
  });

  it('shows any other number or string the media has under its property name', () => {
    const reading = snapshot({}, { fragmentLoadTime: 84.126, relay: 'relay.example.com' });

    expect(reading.row('fragmentLoadTime')).toEqual({
      id: 'fragmentLoadTime',
      label: 'fragmentLoadTime',
      value: '84.13',
    });
    expect(reading.row('relay')?.value).toBe('relay.example.com');
    expect(reading.row('missing')).toBeUndefined();
  });

  it('lists the media diagnostics, each by its stat', () => {
    const reading = snapshot({
      diagnostics: [
        { id: 'relay', label: 'Relay', value: 'relay.example.com' },
        { id: 'session', label: 'Session', value: 'a1b2c3', copy: true },
        { id: 'catalog', label: 'Catalog', value: '5 tracks', copy: '{"tracks":[]}' },
      ],
    });

    expect(reading.diagnostics).toEqual([
      { id: 'diagnostic:relay', label: 'Relay', value: 'relay.example.com', copy: undefined },
      { id: 'diagnostic:session', label: 'Session', value: 'a1b2c3', copy: 'a1b2c3' },
      { id: 'diagnostic:catalog', label: 'Catalog', value: '5 tracks', copy: '{"tracks":[]}' },
    ]);
    expect(reading.row('diagnostic:relay')).toBe(reading.diagnostics[0]);
  });
});
