// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where people go about: how many of them, and of their dogs and boats, have been round a place in the last
// minutes. The shy choose their ground by it, so that a flock that was put up at one road does not come down
// beside the next.
import type { Building, MapState } from '../core/types';
import { Feature } from '../core/types';

/** Edge of a cell in tiles: about the distance from which a duck minds a man. */
const CELL = 4;
/** Seconds after which a third is left of what was counted. */
const FADES = 90;
/** Seconds between two times that it fades. */
const EVERY = 3;
/** What a tile of road and a workplace promise as long as nobody has been seen there yet, in people. */
const ROAD = 0.03;
const PLACE = 0.15;
const HAND = 0.06;

export class Unrest {
  private w = 0;
  private h = 0;
  private cells = new Float32Array(0);
  private since = 0;

  /** A town is opened: until people have been seen, its roads and workplaces say where they will be. */
  open(map: MapState, buildings: readonly Building[]): void {
    this.w = Math.ceil(map.w / CELL);
    this.h = Math.ceil(map.h / CELL);
    this.cells = new Float32Array(this.w * this.h);
    this.since = 0;
    for (let i = 0; i < map.feature.length; i++) {
      if (map.feature[i] === Feature.Road) this.add(i % map.w, Math.floor(i / map.w), ROAD);
    }
    for (const b of buildings) this.add(b.x + b.w / 2, b.y + b.h, PLACE + HAND * b.staff);
  }

  /** Somebody who frightens the shy was about at a point for so many seconds. */
  note(x: number, y: number, seconds: number): void {
    this.add(x, y, seconds / FADES);
  }

  pass(seconds: number): void {
    this.since += seconds;
    if (this.since < EVERY) return;
    const left = Math.exp(-this.since / FADES);
    this.since = 0;
    for (let i = 0; i < this.cells.length; i++) this.cells[i] *= left;
  }

  /** About how many are round a point, over the last minutes: those in the next cells count for less. */
  at(x: number, y: number): number {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    let sum = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) continue;
        sum += this.cells[ny * this.w + nx] * (dx === 0 && dy === 0 ? 1 : dx === 0 || dy === 0 ? 0.6 : 0.3);
      }
    }
    return sum;
  }

  private add(x: number, y: number, much: number): void {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return;
    this.cells[cy * this.w + cx] += much;
  }
}
