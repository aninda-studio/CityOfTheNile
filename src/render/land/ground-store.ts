// SPDX-License-Identifier: GPL-3.0-or-later
//
// Brings the pictures of the ground onto the graphics chip: first a plain tone for each, so that the map
// can be used at once, then the pictures themselves, as they have been read and decoded.
import type { WebGLRenderer } from 'pixi.js';
import { bring } from '../../art/bring';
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
import { stepsIn } from './pace';

/** Files read and decoded at the same time. The photographs of the town are fetched beside them, six at once. */
const AT_ONCE = 3;
/** A picture that did not come is asked for again after so long, and at most so often. */
const RETRY_MS = 3000;
const TRIES_MAX = 3;
/** While pictures are still coming in, the land is painted again at most this often (milliseconds). */
const FINISH_MS = 260;

/** How many of the pictures that have been read are handed to the chip now: at first all, later bit by bit. */
export const handedOver = (read: number, shown: number, gapMs: number): number =>
  shown === 0 ? read : stepsIn(gapMs, read);

/**
 * Whether the pictures handed over so far are put to use, which means painting the whole land again: when
 * they are the last, or twice as many as the last time, and not too soon.
 */
export const worthPainting = (shown: number, before: number, sinceMs: number, last: boolean): boolean =>
  last || (shown >= before * 2 && sinceMs >= FINISH_MS);

interface Arrival {
  layer: number;
  pixels: Uint8Array;
}

/** Fetches one file; null when there is none. */
async function fetchPicture(layer: number): Promise<Blob | null> {
  const path = `art/land/${GROUNDS[layer]?.name ?? 'ripples'}.webp`;
  for (let tries = 1; ; tries++) {
    try {
      return await bring(path);
    } catch (error) {
      if (tries >= TRIES_MAX) throw error;
      await new Promise((done) => setTimeout(done, RETRY_MS));
    }
  }
}

/** Reads one file and gives its pixels as the chip wants them. */
async function readPicture(layer: number): Promise<Uint8Array> {
  const picture = await fetchPicture(layer);
  if (!picture)
    throw new Error(`The picture of the ground "${GROUNDS[layer]?.name ?? 'ripples'}" is missing.`);
  const bitmap = await createImageBitmap(picture, {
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
  /** How many were on the chip when the land was last painted with them. */
  private finishedWith = 0;
  private takenAt = Number.NEGATIVE_INFINITY;
  /** Readers at work. */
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
    this.finishedWith = 0;
    this.read = this.readAll(++this.round);
  }

  /** True once every picture has arrived, or is known to be missing. */
  get settled(): boolean {
    return this.reading === 0 && this.arrived.length === 0 && !this.unfinished;
  }

  /** Puts what has been read onto the chip, bit by bit. True when the land has to be painted again. */
  take(now: number): boolean {
    const gap = now - this.takenAt;
    this.takenAt = now;
    for (let k = handedOver(this.arrived.length, this.shown, gap); k > 0; k--) {
      const next = this.arrived.shift();
      if (!next) break;
      this.stack.put(next.layer, next.pixels);
      this.shown++;
      this.unfinished = true;
    }
    if (!this.unfinished) return false;
    const last = this.reading === 0 && this.arrived.length === 0;
    if (!worthPainting(this.shown, this.finishedWith, now - this.finishedAt, last)) return false;
    this.stack.finish();
    this.unfinished = false;
    this.finishedAt = now;
    this.finishedWith = this.shown;
    return true;
  }

  destroy(): void {
    this.round++;
    this.arrived = [];
    this.stack.destroy();
  }

  private async readAll(round: number): Promise<void> {
    // The water first: it is on every map, and it moves.
    const order = [RIPPLES, ...GROUNDS.keys()];
    const reader = async (): Promise<void> => {
      for (let layer = order.shift(); layer !== undefined; layer = order.shift()) {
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
      this.reading--;
    };
    this.reading = AT_ONCE;
    await Promise.all(Array.from({ length: AT_ONCE }, reader));
  }
}
