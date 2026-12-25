// SPDX-License-Identifier: GPL-3.0-or-later
//
// The old drawings as textures: they stand in the scene wherever there is no photograph yet, and for
// trees, people and boats. Each is painted once, at a size that fits the zoom, handed to the chip with
// smaller copies, and the canvas it was painted on is let go. When the zoom moves on to another size the
// picture there is stays in use until its turn comes to be painted again, a few in each frame.
import type { Texture } from 'pixi.js';
import type { BoatKind, BuildingSprite, PersonKind } from '../../art';
import {
  boatStandIn,
  buildingStandIn,
  paintStandIn,
  personIndex,
  personStandIn,
  roomFor,
  type StandIn,
  TREE_FRAMES,
  treeStandIn,
} from '../sprites';
import { contextOf, makeSurface, releaseSurface } from '../surface';
import { BYTES_PER_PIXEL, surfaceTexture, type Uploader } from './textures';

/** The sizes the old drawings are painted at, in pixels to the tile. */
const SIZES: readonly number[] = [32, 64, 128];
/** A drawing is not made larger than this, in pixels; great works are painted at a smaller size instead. */
const PIXELS_MAX = 4_200_000;
/** Pictures painted again at another size in one frame. */
const REPAINT_PER_FRAME = 6;
/** Bytes kept before drawings that are no longer shown are dropped. */
const BUDGET = 48 * 1024 * 1024;
/** Moments of a boat's rocking that have a picture. */
export const BOAT_PHASES = 8;

/** The size a drawing is painted at for a tile of so many pixels: the first that is not much too small. */
export function sizeFor(tilePx: number): number {
  return SIZES.find((size) => size >= tilePx * 0.9) ?? (SIZES[SIZES.length - 1] as number);
}

/** The size at which a drawing of this room fits below the limit. */
export function fittingSize(d: StandIn, wanted: number): number {
  let size = wanted;
  for (;;) {
    const room = roomFor(d, size);
    if (room.w * room.h <= PIXELS_MAX || size <= 8) return size;
    size /= 2;
  }
}

export interface Drawn {
  texture: Texture;
  /** Pixels to the tile, and where the drawing's origin lies in the picture. */
  px: number;
  ox: number;
  oy: number;
  /** The size it was asked for; `px` is smaller for a very large drawing. */
  asked: number;
  bytes: number;
  used: number;
}

/** Keys of figures, trees and boats lie below zero, a building's at zero and above. */
const TREE_KEYS = -1;
const BOAT_KEYS = -100;
const PERSON_KEYS = -1000;

export class StandIns {
  private readonly kept = new Map<number, Drawn>();
  private bytes = 0;
  private frame = 0;
  private size = 64;
  private painted = 0;

  constructor(private readonly chip: Uploader) {}

  get count(): number {
    return this.kept.size;
  }

  /** True if a picture shown in this frame is waiting to be painted at another size. */
  behind = false;

  beginFrame(tilePx: number): void {
    this.frame++;
    this.size = sizeFor(tilePx);
    this.painted = 0;
    this.behind = false;
  }

  building(desc: BuildingSprite, key: number): Drawn {
    return this.known(key) ?? this.paint(key, buildingStandIn(desc));
  }

  tree(variant: number, frame: number): Drawn {
    const key = TREE_KEYS - (variant * TREE_FRAMES + frame);
    return this.known(key) ?? this.paint(key, treeStandIn(variant, frame));
  }

  person(kind: PersonKind, facing: -1 | 1, step: number, look: number): Drawn {
    const key = PERSON_KEYS - personIndex(kind, facing, step, look);
    return this.known(key) ?? this.paint(key, personStandIn(kind, facing, step, look));
  }

  boat(kind: BoatKind, facing: -1 | 1, phase: number): Drawn {
    const moment = Math.floor((phase - Math.floor(phase)) * BOAT_PHASES);
    const key = BOAT_KEYS - ((kind === 'skiff' ? 0 : 1) * 2 + (facing < 0 ? 0 : 1)) * BOAT_PHASES - moment;
    return this.known(key) ?? this.paint(key, boatStandIn(kind, facing, moment / BOAT_PHASES));
  }

  /** Drops what was shown longest ago while there is too much of it. */
  endFrame(): void {
    if (this.bytes <= BUDGET) return;
    const old = [...this.kept].filter(([, d]) => d.used < this.frame);
    old.sort(([, a], [, b]) => a.used - b.used);
    for (const [key, d] of old) {
      if (this.bytes <= BUDGET) break;
      this.drop(key, d);
    }
  }

  reset(): void {
    for (const [key, d] of this.kept) this.drop(key, d);
  }

  /** The kept picture, if it was made at the present size or if enough has been painted in this frame. */
  private known(key: number): Drawn | null {
    const d = this.kept.get(key);
    if (!d) return null;
    if (d.asked !== this.size) {
      if (this.painted < REPAINT_PER_FRAME) return null;
      this.behind = true;
    }
    d.used = this.frame;
    return d;
  }

  private paint(key: number, what: StandIn): Drawn {
    const old = this.kept.get(key);
    if (old) this.drop(key, old);
    const px = fittingSize(what, this.size);
    const room = roomFor(what, px);
    const surface = makeSurface(room.w, room.h);
    paintStandIn(contextOf(surface), what, room, px);
    const texture = surfaceTexture(surface, true);
    this.chip.upload(texture.source);
    releaseSurface(surface);
    this.painted++;
    const bytes = Math.round(room.w * room.h * BYTES_PER_PIXEL);
    const d = { texture, px, ox: room.ox, oy: room.oy, asked: this.size, bytes, used: this.frame };
    this.kept.set(key, d);
    this.bytes += bytes;
    return d;
  }

  private drop(key: number, d: Drawn): void {
    d.texture.destroy(true);
    this.bytes -= d.bytes;
    this.kept.delete(key);
  }
}
