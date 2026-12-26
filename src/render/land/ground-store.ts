// SPDX-License-Identifier: GPL-3.0-or-later
//
// Brings the pictures of the ground onto the graphics chip: first a plain tone for each, so that the map
// can be used at once, then the pictures themselves, one by one, as they have been read and decoded.
import type { WebGLRenderer } from 'pixi.js';
import { PictureStack } from './chip';
import {
  FILE_HEIGHT,
  GROUNDS,
  joinHeight,
  joinSlopes,
  LAYERS,
  PICTURE,
  plainLayer,
  RIPPLES,
} from './grounds';

/** While pictures are still coming in, the land is painted again at most this often (milliseconds). */
const FINISH_MS = 260;

interface Arrival {
  layer: number;
  pixels: Uint8Array;
}

/** Reads one file and gives its pixels as the chip wants them. */
async function readPicture(layer: number): Promise<Uint8Array> {
  const name = GROUNDS[layer]?.name ?? 'ripples';
  const answer = await fetch(`${import.meta.env.BASE_URL}art/land/${name}.webp`);
  if (!answer.ok) throw new Error(`The picture of the ground "${name}" is missing.`);
  const bitmap = await createImageBitmap(await answer.blob(), {
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
  const high = layer === RIPPLES ? PICTURE * 2 : FILE_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE;
  canvas.height = high;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('No canvas to read the pictures of the ground with.');
  c.drawImage(bitmap, 0, 0);
  bitmap.close();
  const file = c.getImageData(0, 0, PICTURE, high).data;
  // Gives the canvas's memory back at once.
  canvas.width = canvas.height = 0;
  const out = new Uint8Array(PICTURE * PICTURE * 4);
  if (layer === RIPPLES) joinSlopes(file, out);
  else joinHeight(file, out);
  return out;
}

export class GroundStore {
  readonly stack: PictureStack;
  /** Pictures that are on the chip. */
  shown = 0;
  private arrived: Arrival[] = [];
  /** Pictures that have been handed over but have no smaller copies yet. */
  private unfinished = false;
  private finishedAt = Number.NEGATIVE_INFINITY;
  private reading = 0;
  /** Counts how often reading was started; an older reading sees that it is no longer wanted. */
  private round = 0;
  /** Kept when every picture has been read, or is known to be missing. Never breaks. */
  read: Promise<void> = Promise.resolve();

  constructor(renderer: WebGLRenderer) {
    this.stack = new PictureStack(renderer, PICTURE, LAYERS);
    this.refill();
  }

  /** Plain tones everywhere, and all pictures from the start: at first, and when the chip has lost them. */
  refill(): void {
    const plain = new Uint8Array(PICTURE * PICTURE * 4);
    for (let layer = 0; layer < LAYERS; layer++) {
      plainLayer(layer, plain);
      this.stack.put(layer, plain);
    }
    this.stack.finish();
    this.arrived = [];
    this.shown = 0;
    this.read = this.readAll(++this.round);
  }

  /** True once every picture has arrived, or is known to be missing. */
  get settled(): boolean {
    return this.reading === 0 && this.arrived.length === 0 && !this.unfinished;
  }

  /**
   * Puts what has arrived onto the chip: all of it before anything has been shown, later one picture with
   * each frame. True when the land has to be painted again.
   */
  take(now: number): boolean {
    for (let k = this.shown === 0 ? this.arrived.length : 1; k > 0; k--) {
      const next = this.arrived.shift();
      if (!next) break;
      this.stack.put(next.layer, next.pixels);
      this.shown++;
      this.unfinished = true;
    }
    const last = this.reading === 0 && this.arrived.length === 0;
    if (!this.unfinished || (!last && now - this.finishedAt < FINISH_MS)) return false;
    this.stack.finish();
    this.unfinished = false;
    this.finishedAt = now;
    return true;
  }

  destroy(): void {
    this.round++;
    this.arrived = [];
    this.stack.destroy();
  }

  private async readAll(round: number): Promise<void> {
    this.reading = 1;
    // The water first: it is on every map, and it moves.
    const order = [RIPPLES, ...GROUNDS.keys()];
    for (const layer of order) {
      try {
        const pixels = await readPicture(layer);
        if (round !== this.round) return;
        this.arrived.push({ layer, pixels });
      } catch (error) {
        // The plain tone stays. Nothing else depends on the picture.
        console.warn(error);
      }
      if (round !== this.round) return;
    }
    this.reading = 0;
  }
}
