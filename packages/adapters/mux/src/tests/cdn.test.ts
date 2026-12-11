import { describe, expect, it } from 'vite-plus/test';

import { getMuxCdnId } from '../cdn';

describe('getMuxCdnId', () => {
  it('keys on the playlist host and the segment CDN together', () => {
    expect(getMuxCdnId('https://manifest-a.fastly.mux.com/r.m3u8?cdn=cloudflare&expires=1')).toBe(
      'https://manifest-a.fastly.mux.com cdn=cloudflare'
    );
  });

  it('tells apart the same segment CDN behind different playlist hosts', () => {
    expect(getMuxCdnId('https://manifest-a.fastly.mux.com/r.m3u8?cdn=fastly')).not.toBe(
      getMuxCdnId('https://manifest-a.cfcdn.mux.com/r.m3u8?cdn=fastly')
    );
  });

  it('tells apart different segment CDNs behind the same playlist host', () => {
    expect(getMuxCdnId('https://manifest-a.fastly.mux.com/r.m3u8?cdn=fastly')).not.toBe(
      getMuxCdnId('https://manifest-a.fastly.mux.com/r.m3u8?cdn=cloudflare')
    );
  });

  it('keys a URL without a cdn parameter on its origin', () => {
    expect(getMuxCdnId('https://stream.mux.com/abc.m3u8?token=t')).toBe('https://stream.mux.com');
  });

  it('returns an unparseable URL as is', () => {
    expect(getMuxCdnId('not a url')).toBe('not a url');
  });
});
