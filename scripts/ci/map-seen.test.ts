// SPDX-License-Identifier: GPL-3.0-or-later
// The look at the pictures of the self-tests: an empty map is found out, whatever lies above it, and a map
// is seen in a PNG file however its rows are packed.
import { deflateSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';

/** scripts/ci/map-seen.mjs, which is plain JavaScript. */
interface MapSeen {
  shareOfOneColour(file: Buffer): number;
  showsMap(file: Buffer): boolean;
}
let look: MapSeen;
beforeAll(async () => {
  look = (await import(new URL('map-seen.mjs', import.meta.url).href)) as MapSeen;
});

const SIZE = 48;
type Colour = [number, number, number];

/** A small PNG picture, its rows stored with the given filter (0 none, 1 left, 2 up, 3 mean, 4 Paeth). */
function png(colourAt: (x: number, y: number) => Colour, filter: number, alpha: boolean): Buffer {
  const size = alpha ? 4 : 3;
  const at = (x: number, y: number, k: number) =>
    x < 0 || y < 0 ? 0 : k === 3 ? 255 : (colourAt(x, y)[k] ?? 0);
  const rows: number[] = [];
  for (let y = 0; y < SIZE; y++) {
    rows.push(filter);
    for (let x = 0; x < SIZE; x++) {
      for (let k = 0; k < size; k++) {
        const [left, up, corner] = [at(x - 1, y, k), at(x, y - 1, k), at(x - 1, y - 1, k)];
        const guess = left + up - corner;
        const nearest = [left, up, corner].reduce((best, one) =>
          Math.abs(guess - one) < Math.abs(guess - best) ? one : best,
        );
        rows.push((at(x, y, k) - ([0, left, up, (left + up) >> 1, nearest][filter] ?? 0)) & 255);
      }
    }
  }
  const chunk = (name: string, body: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(body.length);
    return Buffer.concat([length, Buffer.from(name, 'latin1'), body, Buffer.alloc(4)]);
  };
  const head = Buffer.from([0, 0, 0, SIZE, 0, 0, 0, SIZE, 8, alpha ? 6 : 2, 0, 0, 0]);
  const packed = deflateSync(Buffer.from(rows));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    // Browsers and Android cut the contents into pieces.
    chunk('IDAT', packed.subarray(0, 20)),
    chunk('IDAT', packed.subarray(20)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const valley = (x: number, y: number): Colour => [(x * 5) & 255, (y * 5) & 255, ((x ^ y) * 3) & 255];

describe('the look at a picture of the self-test', () => {
  it('finds an empty map out, though words lie above it', () => {
    const empty = png((x, y) => (y < SIZE / 3 ? valley(x, y) : [0x24, 0x1b, 0x14]), 1, true);
    expect(look.shareOfOneColour(empty)).toBe(1);
    expect(look.showsMap(empty)).toBe(false);
  });

  it('sees a map in every kind of row', () => {
    for (const alpha of [true, false]) {
      for (const filter of [0, 1, 2, 3, 4]) {
        // One colour in the left half, so that a row undone wrongly would show.
        const half = png((x, y) => (x < SIZE / 2 ? [90, 60, 30] : valley(x, y)), filter, alpha);
        expect(look.shareOfOneColour(half), `filter ${filter}`).toBeCloseTo(0.5, 2);
        expect(look.showsMap(half)).toBe(true);
      }
    }
  });
});
