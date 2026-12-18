/**
 * The CDN a Mux Video playlist URL is served through, for the SPF engine's `getCdnId` config.
 *
 * A Mux `redundant_streams` manifest lists each rendition once per pair of a playlist host and a segment CDN: the
 * playlist URL's origin is the host that serves the media playlist, and its `cdn` query parameter picks the CDN that
 * serves its segments (`https://manifest-….fastly.mux.com/….m3u8?cdn=cloudflare`). Each pair is its own delivery path,
 * so the id keys on both. Keying on the origin alone treats every segment CDN behind one host as a single CDN, so a
 * segment-CDN outage fails the host and then every other host; keying on `cdn` alone does the same to a playlist-host
 * outage. A URL without `cdn` is keyed on its origin, as the engine's default does.
 *
 * @internal
 */
export function getMuxCdnId(url: string): string {
  try {
    const { origin, searchParams } = new URL(url);
    const cdn = searchParams.get('cdn');

    return cdn ? `${origin} cdn=${cdn}` : origin;
  } catch {
    return url;
  }
}
