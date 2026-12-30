// SPDX-License-Identifier: GPL-3.0-or-later
//
// The kinds of ground that have a picture (public/art/land/, made by art/blender/ground.py), in the order
// in which they lie in the chip's stack of pictures. The tone is what the ground looks like from far away;
// it stands in for the picture until that has been read.

export interface Ground {
  name: string;
  /** Mean colour, 0xrrggbb. */
  tone: number;
  /** The height in tiles that the picture's height map shows as white (`top` in ground.py). */
  top: number;
}

export const GROUNDS: readonly Ground[] = [
  { name: 'sand', tone: 0xd3b98f, top: 0.05 },
  { name: 'gravel', tone: 0xbda27c, top: 0.06 },
  { name: 'dry', tone: 0x8b7760, top: 0.03 },
  { name: 'mud', tone: 0x5a4838, top: 0.03 },
  { name: 'grass', tone: 0x645c3c, top: 0.09 },
  { name: 'trodden', tone: 0xb39a78, top: 0.03 },
  { name: 'sown', tone: 0x665240, top: 0.04 },
  { name: 'grain1', tone: 0x67603f, top: 0.12 },
  { name: 'grain2', tone: 0x606436, top: 0.18 },
  { name: 'grain3', tone: 0x67713c, top: 0.32 },
  { name: 'grain4', tone: 0xb39a66, top: 0.32 },
  { name: 'stubble', tone: 0xb19a6e, top: 0.18 },
  { name: 'flax1', tone: 0x645c40, top: 0.12 },
  { name: 'flax2', tone: 0x5f6a52, top: 0.24 },
  { name: 'flax3', tone: 0x7f764a, top: 0.24 },
  { name: 'reeds', tone: 0x575d38, top: 0.62 },
  { name: 'rock', tone: 0xcbb28a, top: 0.09 },
  { name: 'limestone', tone: 0xc2ab85, top: 0.12 },
  { name: 'granite', tone: 0xa97f69, top: 0.22 },
];

/** The waves of the water lie last in the stack: slopes to the east and south, level at half. */
export const RIPPLES = GROUNDS.length;
export const LAYERS = GROUNDS.length + 1;

/** Side of a picture in pixels, and the tiles it covers. */
export const PICTURE = 512;
export const SPAN = 4;

/** The part of a file below the picture: the height map at half size on the left. */
export const FILE_HEIGHT = PICTURE + PICTURE / 2;

/**
 * The kinds of ground for the shaders: which layer of the stack each is, and how high it rises. The two go together
 * because a list of heights, from which the shader takes one by its number, is what the software renderer of the
 * Android emulator cannot bear: it puts such a list where the shader's own numbers lie, and the land turns black.
 */
export function groundConstants(): string {
  return GROUNDS.map((g, i) => `const vec2 ${g.name.toUpperCase()} = vec2(${i}., ${g.top.toFixed(3)});`).join(
    '\n',
  );
}

/**
 * Joins the two parts of a file, colour above and height map below, into one picture with the height in
 * the fourth channel. The height map is smoothed to the picture's size; it repeats like the picture.
 */
export function joinHeight(file: Uint8ClampedArray, out: Uint8Array): void {
  const n = PICTURE;
  const half = n / 2;
  for (let y = 0; y < n; y++) {
    const v = y / 2 - 0.25;
    const j = Math.floor(v);
    const fy = v - j;
    const above = (n + ((j + half) % half)) * n;
    const below = (n + ((j + 1) % half)) * n;
    for (let x = 0; x < n; x++) {
      const u = x / 2 - 0.25;
      const i = Math.floor(u);
      const fx = u - i;
      const l = (i + half) % half;
      const r = (i + 1) % half;
      const o = (y * n + x) * 4;
      out[o] = file[o] as number;
      out[o + 1] = file[o + 1] as number;
      out[o + 2] = file[o + 2] as number;
      const a = (file[(above + l) * 4] as number) * (1 - fx) + (file[(above + r) * 4] as number) * fx;
      const b = (file[(below + l) * 4] as number) * (1 - fx) + (file[(below + r) * 4] as number) * fx;
      out[o + 3] = a * (1 - fy) + b * fy + 0.5;
    }
  }
}

/** The file of the waves: slopes to the east above, slopes to the south below, both whole pictures in grey. */
export function joinSlopes(file: Uint8ClampedArray, out: Uint8Array): void {
  const n = PICTURE * PICTURE;
  for (let i = 0; i < n; i++) {
    out[i * 4] = file[i * 4] as number;
    out[i * 4 + 1] = file[(n + i) * 4] as number;
    out[i * 4 + 2] = 128;
    out[i * 4 + 3] = 255;
  }
}

/** Fills one picture of the stack with a plain tone: level water, or ground lying at its middle height. */
export function plainLayer(layer: number, out: Uint8Array): void {
  const ground = GROUNDS[layer];
  const tone = ground ? ground.tone : 0x808080;
  for (let i = 0; i < out.length; i += 4) {
    out[i] = (tone >> 16) & 255;
    out[i + 1] = (tone >> 8) & 255;
    out[i + 2] = tone & 255;
    out[i + 3] = ground ? 80 : 255;
  }
}
