// SPDX-License-Identifier: GPL-3.0-or-later
//
// Is there a map in this picture of the game's window? The self-test plays the game and knows nothing of
// what the screen shows: on the Android emulator it once passed in front of an empty map. So the picture
// that is kept of it is looked at as well. An empty map is one colour all over; a real one never is.
//
//   node scripts/ci/map-seen.mjs <picture.png>      ends with 1 if there is no map to be seen
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

/** The self-test's own line of words lies over the top of the map: that part is left out. */
const FROM_TOP = 1 / 3;
/** The commonest colour of a real map covers a quarter of it or so. */
const MOST = 0.8;

/** The rows of a PNG file as they are stored, each undone from its filter: 8 bits, RGB or RGBA. */
function decode(file) {
  if (file.readUInt32BE(0) !== 0x89504e47) throw new Error('This is not a PNG picture.');
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  const [depth, kind, , , interlaced] = file.subarray(24, 29);
  if (depth !== 8 || (kind !== 2 && kind !== 6) || interlaced)
    throw new Error('A kind of PNG not known here.');
  const packed = [];
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT')
      packed.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(packed));
  const size = kind === 6 ? 4 : 3;
  const row = width * size;
  const pixels = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    const from = y * (row + 1) + 1;
    const to = y * row;
    for (let i = 0; i < row; i++) {
      const left = i >= size ? pixels[to + i - size] : 0;
      const up = y > 0 ? pixels[to + i - row] : 0;
      const corner = i >= size && y > 0 ? pixels[to + i - row - size] : 0;
      pixels[to + i] = raw[from + i] + [0, left, up, (left + up) >> 1, nearest(left, up, corner)][filter];
    }
  }
  return { width, height, size, pixels };
}

/** PNG's "Paeth" guess: whichever of the three neighbours is nearest to left + up - corner. */
function nearest(left, up, corner) {
  const guess = left + up - corner;
  const [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
  if (a <= b && a <= c) return left;
  return b <= c ? up : corner;
}

/** The share of the picture, below its top part, that has the commonest colour: 1 if all of it is alike. */
export function shareOfOneColour(file) {
  const { width, height, size, pixels } = decode(file);
  const counts = new Map();
  const first = Math.floor(height * FROM_TOP);
  for (let i = first * width * size; i < pixels.length; i += size) {
    const colour = pixels.readUIntBE(i, 3);
    counts.set(colour, (counts.get(colour) ?? 0) + 1);
  }
  // One by one: a rich map has more colours than a function takes arguments.
  let most = 0;
  for (const count of counts.values()) most = Math.max(most, count);
  return most / (width * (height - first));
}

/** Whether a map can be seen in the picture. */
export const showsMap = (file) => shareOfOneColour(file) < MOST;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const file = readFileSync(process.argv[2]);
  const share = Math.round(shareOfOneColour(file) * 100);
  if (showsMap(file)) console.log(`The map can be seen (its commonest colour covers ${share} per cent).`);
  else {
    console.log(
      `::error::There is no map to be seen in ${process.argv[2]}: ${share} per cent of it is one colour.`,
    );
    process.exit(1);
  }
}
