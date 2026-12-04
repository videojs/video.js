/** Minimal ISO-BMFF readers and writers for rewriting fMP4 segments in flight. */

/** ISO-BMFF boxes directly inside `[start, end)` of `view`. */
function* boxes(view: DataView, start: number, end: number): Generator<{ type: string; start: number; end: number }> {
  let offset = start;

  while (offset + 8 <= end) {
    const size = view.getUint32(offset);
    const type = String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset + offset + 4, 4));
    const boxEnd = size === 0 ? end : offset + size;

    if (size !== 0 && size < 8) return;

    yield { type, start: offset, end: boxEnd };
    offset = boxEnd;
  }
}

/** The `mdhd` timescale of the (single) track in an fMP4 init segment, or `undefined` for anything else. */
export function readTimescale(bytes: Uint8Array): number | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const containers = new Set(['moov', 'trak', 'mdia']);

  function find(start: number, end: number): number | undefined {
    for (const box of boxes(view, start, end)) {
      if (box.type === 'mdhd') return view.getUint32(box.start + (view.getUint8(box.start + 8) === 1 ? 28 : 20));

      if (containers.has(box.type)) {
        const timescale = find(box.start + 8, box.end);
        if (timescale !== undefined) return timescale;
      }
    }

    return undefined;
  }

  return find(0, bytes.length);
}

/** Move every `tfdt` decode time in an fMP4 media segment forward by `ticks`, in place. */
export function shiftDecodeTime(bytes: Uint8Array, ticks: number): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  for (const moof of boxes(view, 0, bytes.length)) {
    if (moof.type !== 'moof') continue;

    for (const traf of boxes(view, moof.start + 8, moof.end)) {
      if (traf.type !== 'traf') continue;

      for (const tfdt of boxes(view, traf.start + 8, traf.end)) {
        if (tfdt.type !== 'tfdt') continue;

        const at = tfdt.start + 12;

        if (view.getUint8(tfdt.start + 8) === 1) {
          view.setBigUint64(at, view.getBigUint64(at) + BigInt(ticks));
        } else {
          view.setUint32(at, view.getUint32(at) + ticks);
        }
      }
    }
  }
}
