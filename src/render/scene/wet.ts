// SPDX-License-Identifier: GPL-3.0-or-later
//
// Buildings that stand in flood water. The photograph of a building comes with the outline of the strip
// that lies under water (`flood-…` in the list of pictures); here that strip is rubbed out of the picture,
// once for each look, and the result is kept. In the scene the dry picture fades over the wet one while
// the water comes or goes, so the water seems to climb the walls.
import { Container, RenderTexture, Sprite, Texture, type WebGLRenderer } from 'pixi.js';
import type { Box, Cell } from '../pictures';
import { BYTES_PER_PIXEL } from './textures';

/** Bytes kept before wet pictures that are no longer shown are dropped. */
const BUDGET = 40 * 1024 * 1024;
/** How long the water takes to climb a wall or to leave it; the land moves its water in the same time. */
export const RISE_MS = 1000;

/** Whether a building stands in water, and since when. */
export interface Flood {
  wet: boolean;
  since: number;
}

/** Notes whether a building stands in water now. One that is seen for the first time has always stood so. */
export function noteFlood(flood: Flood | undefined, wet: boolean, now: number): Flood {
  if (!flood) return { wet, since: Number.NEGATIVE_INFINITY };
  if (flood.wet !== wet) {
    // Turned round half way: go back from where it is.
    const left = Math.max(0, RISE_MS - (now - flood.since));
    flood.wet = wet;
    flood.since = now - left;
  }
  return flood;
}

/** How far the water has climbed: 0 dry, 1 wet. */
export function wetness(flood: Flood, now: number, still: boolean): number {
  const share = still ? 1 : Math.min(1, Math.max(0, (now - flood.since) / RISE_MS));
  return flood.wet ? share : 1 - share;
}

export interface WetPicture {
  texture: Texture;
  /** Where its top left corner lies, in picture pixels from the footprint's corner. */
  x: number;
  y: number;
  bytes: number;
  used: number;
}

/** What a wet picture is made of. */
export interface Dry {
  body: Texture;
  bodyBox: Box;
  /** People and goods laid over the building while it is busy. */
  work: Texture | null;
  workBox: Box | undefined;
  strip: Texture;
  stripCell: Cell;
  /** Picture pixels for one pixel of the strip. */
  stripScale: number;
}

export class WetPictures {
  private readonly kept = new Map<string, WetPicture>();
  private bytes = 0;
  private frame = 0;
  private readonly stage = new Container();
  private readonly body = new Sprite();
  private readonly work = new Sprite();
  private readonly strip = new Sprite();

  constructor(private readonly renderer: WebGLRenderer) {
    this.strip.blendMode = 'erase';
    this.stage.addChild(this.body, this.work, this.strip);
  }

  beginFrame(): void {
    this.frame++;
  }

  /** The picture without its strip under water; `key` names the look, `dry` is only called to make it. */
  get(key: string, dry: () => Dry): WetPicture {
    const known = this.kept.get(key);
    if (known) {
      known.used = this.frame;
      return known;
    }
    const made = this.make(dry());
    this.kept.set(key, made);
    this.bytes += made.bytes;
    return made;
  }

  endFrame(): void {
    if (this.bytes <= BUDGET) return;
    const old = [...this.kept].filter(([, p]) => p.used < this.frame);
    old.sort(([, a], [, b]) => a.used - b.used);
    for (const [key, p] of old) {
      if (this.bytes <= BUDGET) break;
      this.drop(key, p);
    }
  }

  destroy(): void {
    for (const [key, p] of this.kept) this.drop(key, p);
    this.stage.destroy({ children: true });
  }

  private make(d: Dry): WetPicture {
    const boxes = d.work && d.workBox ? [d.bodyBox, d.workBox] : [d.bodyBox];
    const x = Math.min(...boxes.map((b) => b[0]));
    const y = Math.min(...boxes.map((b) => b[1]));
    const width = Math.max(...boxes.map((b) => b[0] + b[2])) - x;
    const height = Math.max(...boxes.map((b) => b[1] + b[3])) - y;
    this.body.texture = d.body;
    this.body.position.set(d.bodyBox[0] - x, d.bodyBox[1] - y);
    this.work.visible = d.work !== null && d.workBox !== undefined;
    if (d.work && d.workBox) {
      this.work.texture = d.work;
      this.work.position.set(d.workBox[0] - x, d.workBox[1] - y);
    }
    this.strip.texture = d.strip;
    this.strip.position.set(d.stripCell[2] * d.stripScale - x, d.stripCell[3] * d.stripScale - y);
    this.strip.scale.set(d.stripScale);
    const texture = RenderTexture.create({
      width,
      height,
      autoGenerateMipmaps: true,
      scaleMode: 'linear',
      antialias: false,
    });
    texture.source.autoGarbageCollect = false;
    this.renderer.render({ container: this.stage, target: texture, clear: true, clearColor: [0, 0, 0, 0] });
    texture.source.updateMipmaps();
    for (const sprite of [this.body, this.work, this.strip]) sprite.texture = Texture.EMPTY;
    const bytes = Math.round(width * height * BYTES_PER_PIXEL);
    return { texture, x, y, bytes, used: this.frame };
  }

  private drop(key: string, p: WetPicture): void {
    p.texture.destroy(true);
    this.bytes -= p.bytes;
    this.kept.delete(key);
  }
}
