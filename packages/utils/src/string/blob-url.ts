/**
 * Whether a URL is an object URL, such as one a Media Source attaches through, which names nothing outside the page.
 *
 * @internal
 */
export function isBlobUrl(url: string): boolean {
  return url.startsWith('blob:');
}
