// SPDX-License-Identifier: GPL-3.0-or-later
//
// How pictures become textures. Every texture of the scene is made here, so that all have the same
// settings: smooth, with smaller copies (mipmaps) where a picture is shown smaller than it was made, and
// never thrown out behind our back: the stores that ask for them count the memory themselves.
import { CanvasSource, ImageSource, Rectangle, Texture, type TextureSource } from 'pixi.js';
import type { Cell } from '../pictures';
import type { Surface } from '../surface';

/** A picture with its smaller copies takes a third more room than the picture alone. */
export const BYTES_PER_PIXEL = (4 * 4) / 3;

interface Settings {
  autoGenerateMipmaps: boolean;
  scaleMode: 'linear';
  antialias: false;
}

const settings = (small: boolean): Settings => ({
  autoGenerateMipmaps: small,
  scaleMode: 'linear',
  antialias: false,
});

/**
 * A decoded picture as a texture. `small`: with smaller copies, for pictures that are shown reduced. `exact`: a
 * sheet of numbers, read point by point and never smoothed.
 */
export function pictureTexture(picture: ImageBitmap, small: boolean, exact = false): Texture {
  // `loadPicture` has the colours thinned by the alpha already; the chip must not do it a second time.
  const source = new ImageSource({
    resource: picture,
    alphaMode: 'premultiplied-alpha',
    ...settings(small && !exact),
    ...(exact ? { scaleMode: 'nearest' as const } : {}),
  });
  // Pixi would unload a texture that has not been drawn for a minute, and could not load it again: the
  // decoded picture is closed as soon as the chip has it.
  source.autoGarbageCollect = false;
  return new Texture({ source });
}

/** A painted surface as a texture. */
export function surfaceTexture(surface: Surface, small: boolean): Texture {
  const source = new CanvasSource({ resource: surface as HTMLCanvasElement, ...settings(small) });
  source.autoGarbageCollect = false;
  return new Texture({ source });
}

/** A fetched picture on the chip. A sheet of small pictures is cut up as its parts are asked for. */
export class Photo {
  private readonly cells = new Map<string, Texture>();

  constructor(readonly texture: Texture) {}

  /** The part of a sheet at `at`; `name` is what it is remembered by. */
  cell(name: string, at: Cell): Texture {
    const known = this.cells.get(name);
    if (known) return known;
    const [sx, sy, , , w, h] = at;
    const texture = new Texture({ source: this.texture.source, frame: new Rectangle(sx, sy, w, h) });
    this.cells.set(name, texture);
    return texture;
  }

  destroy(): void {
    for (const cell of this.cells.values()) cell.destroy(false);
    this.cells.clear();
    this.texture.destroy(true);
  }
}

/** What the scene asks of the chip beside drawing: to take a texture now, not when it is first drawn. */
export interface Uploader {
  upload(source: TextureSource): void;
}
