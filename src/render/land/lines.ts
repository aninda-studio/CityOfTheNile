// SPDX-License-Identifier: GPL-3.0-or-later
//
// Roads, yards under buildings, dikes and canals as distances: for each of a fine grid of points, how far
// it lies from the middle of the nearest road, from the nearest building's ground, from the crest of the
// nearest dike and from the middle of the nearest canal. The shader makes all their shapes from these four
// numbers (a ragged edge, a bank with its slopes, a cut with its walls), and because a distance changes
// evenly from point to point, the shapes stay sharp however far the player zooms in.
//
// The curves are the same ones the old painting uses (src/art/cover-lines.ts). They are drawn with a pen
// that writes distances instead of colours, so no canvas is needed and the work can be tested.
import { joinMask, middleX, middleY, sideDx, sideDy, traceTrack } from '../../art/cover-lines';
import { type Building, type BuildingId, Feature, type MapState, Terrain } from '../../core/types';
import { crosses } from './crossing';
import { LANE, theLandings, type WayPoint } from './landings';

/** Points a tile. */
export const LINE_SCALE = 8;

/** The distance, in tiles, that is written as 255: beyond it nothing is drawn. */
export const LINE_REACH = 0.8;

/** Side of a block of tiles that is drawn again as a whole when anything in or beside it changes. */
export const BLOCK = 16;

/** How far a line may stray from the middle of its tiles, as a share of a tile. */
const ROAD_STRAY = 0.2;
const DIKE_STRAY = 0.12;
const CANAL_STRAY = 0.08;

/** So many tiles farther from the line than it is seems the very end of a dike or of a canal: it is that much lower. */
const DIKE_FADES = 0.32;
const CANAL_FADES = 0.2;

/** The four distances of a point, in the order in which they are stored. */
export const Line = { Road: 0, Yard: 1, Dike: 2, Canal: 3 } as const;

/**
 * Ground that is used but not beaten bare: herds graze, palms and vegetables grow there. Such a yard
 * counts as this much further away, so only patches of it are worn. A quarry's ground is rock.
 */
const SOFT_YARDS: Partial<Record<BuildingId, number>> = {
  pasture: 0.2,
  dateGrove: 0.24,
  garden: 0.2,
  quarry: 0.24,
};

/** The ground of a building reaches so far in from the edge of its tiles. */
const YARD_IN = 0.04;

/** What each tile is of the ground under and round buildings, written into `out`: 0 nothing, else 1 plus hundredths of a tile. */
export function layYards(map: MapState, buildings: readonly Building[], out: Uint8Array): void {
  out.fill(0);
  for (const b of buildings) {
    const value = 1 + Math.round((SOFT_YARDS[b.type] ?? 0) * 100);
    for (let y = Math.max(0, b.y); y < Math.min(map.h, b.y + b.h); y++) {
      for (let x = Math.max(0, b.x); x < Math.min(map.w, b.x + b.w); x++) out[y * map.w + x] = value;
    }
  }
}

/** The distance that is drawn round buildings, for one point: in tiles, 1 where none stands on the tiles beside. */
export function toYard(yards: Uint8Array, w: number, h: number, x: number, y: number): number {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  let least = 1;
  for (let j = Math.max(0, ty - 1); j <= Math.min(h - 1, ty + 1); j++) {
    for (let i = Math.max(0, tx - 1); i <= Math.min(w - 1, tx + 1); i++) {
      const yard = yards[j * w + i] as number;
      if (yard === 0) continue;
      const dx = Math.max(0, i + YARD_IN - x, x - i - 1 + YARD_IN);
      const dy = Math.max(0, j + YARD_IN - y, y - j - 1 + YARD_IN);
      least = Math.min(least, Math.sqrt(dx * dx + dy * dy) + (yard - 1) / 100);
    }
  }
  return least;
}

/** A pen that follows a path and writes, for every point near it, the distance to the path. */
export class DistancePen implements CanvasPath {
  private x = 0;
  private y = 0;
  private startX = 0;
  private startY = 0;
  /** The kind of line being drawn. */
  channel = 0;
  /**
   * What is added to the distance at the beginning of the next line and at its end. A line that fades runs out into the
   * ground; with less than 0 it is broader than others of its kind.
   */
  first = 0;
  last = 0;
  /** The points that may be written: x0..x1-1 by y0..y1-1. */
  x0 = 0;
  y0 = 0;
  x1 = 0;
  y1 = 0;

  constructor(
    private readonly out: Uint8Array,
    private readonly across: number,
  ) {}

  moveTo(x: number, y: number): void {
    this.x = this.startX = x;
    this.y = this.startY = y;
  }

  lineTo(x: number, y: number): void {
    this.stamp(this.x, this.y, x, y);
    this.x = x;
    this.y = y;
  }

  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void {
    const { x: ax, y: ay } = this;
    for (let k = 1; k <= 6; k++) {
      const t = k / 6;
      const u = 1 - t;
      this.lineTo(u * u * ax + 2 * u * t * cx + t * t * x, u * u * ay + 2 * u * t * cy + t * t * y);
    }
  }

  bezierCurveTo(bx: number, by: number, cx: number, cy: number, x: number, y: number): void {
    const { x: ax, y: ay } = this;
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      this.lineTo(a * ax + b * bx + c * cx + d * x, a * ay + b * by + c * cy + d * y);
    }
  }

  closePath(): void {
    this.lineTo(this.startX, this.startY);
  }

  // The lines of the map use none of these.
  arc(): void {}
  arcTo(): void {}
  ellipse(): void {}
  rect(): void {}
  roundRect(): void {}

  /** Writes the distance to the line from a to b wherever it is the shortest yet. Lengths are in tiles. */
  private stamp(ax: number, ay: number, bx: number, by: number): void {
    const s = LINE_SCALE;
    const reach = LINE_REACH + Math.max(0, -this.first, -this.last);
    const left = Math.max(this.x0, Math.floor((Math.min(ax, bx) - reach) * s));
    const right = Math.min(this.x1, Math.ceil((Math.max(ax, bx) + reach) * s) + 1);
    const top = Math.max(this.y0, Math.floor((Math.min(ay, by) - reach) * s));
    const foot = Math.min(this.y1, Math.ceil((Math.max(ay, by) + reach) * s) + 1);
    const dx = bx - ax;
    const dy = by - ay;
    const long = dx * dx + dy * dy;
    for (let j = top; j < foot; j++) {
      const py = (j + 0.5) / s;
      for (let i = left; i < right; i++) {
        const px = (i + 0.5) / s;
        const t = long > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / long)) : 0;
        const more = this.first + (this.last - this.first) * t;
        this.write(i, j, Math.hypot(ax + dx * t - px, ay + dy * t - py) + more);
      }
    }
  }

  /** Writes the distance to a rectangle: 0 inside it. `further` is added to all of it. */
  stampBox(left: number, top: number, right: number, foot: number, further = 0): void {
    const s = LINE_SCALE;
    const i0 = Math.max(this.x0, Math.floor((left - LINE_REACH) * s));
    const i1 = Math.min(this.x1, Math.ceil((right + LINE_REACH) * s) + 1);
    const j0 = Math.max(this.y0, Math.floor((top - LINE_REACH) * s));
    const j1 = Math.min(this.y1, Math.ceil((foot + LINE_REACH) * s) + 1);
    for (let j = j0; j < j1; j++) {
      const py = (j + 0.5) / s;
      const dy = Math.max(top - py, py - foot, 0);
      for (let i = i0; i < i1; i++) {
        const px = (i + 0.5) / s;
        this.write(i, j, Math.hypot(Math.max(left - px, px - right, 0), dy) + further);
      }
    }
  }

  private write(i: number, j: number, distance: number): void {
    const v = distance >= LINE_REACH ? 255 : Math.round((Math.max(0, distance) / LINE_REACH) * 255);
    const o = (j * this.across + i) * 4 + this.channel;
    if (v < (this.out[o] as number)) this.out[o] = v;
  }
}

/** A trodden way down to the river, with the box that holds all that is drawn of it, in tiles. */
interface WayDown {
  way: readonly WayPoint[];
  left: number;
  top: number;
  right: number;
  foot: number;
  /** A number that changes with its course. */
  sign: number;
}

function wayDown(way: readonly WayPoint[]): WayDown {
  const wide = LINE_REACH + Math.max(...way.map((p) => p.wide));
  let sign = way.length;
  for (const p of way)
    sign = Math.imul(sign ^ Math.round((p.x * 97 + p.y * 9973 + p.wide * 31) * 64), 16777619);
  return {
    way,
    left: Math.min(...way.map((p) => p.x)) - wide,
    top: Math.min(...way.map((p) => p.y)) - wide,
    right: Math.max(...way.map((p) => p.x)) + wide,
    foot: Math.max(...way.map((p) => p.y)) + wide,
    sign,
  };
}

/** Keeps the distances for one map, block by block. */
export class Lines {
  /** Points across and down. */
  readonly w: number;
  readonly h: number;
  /** Four distances a point: road, yard, dike, canal. 0 is on the line, 255 is out of reach. */
  readonly data: Uint8Array;
  readonly columns: number;
  readonly rows: number;
  /** For each block, a number that changes when anything drawn in it changes. */
  private readonly signs: Int32Array;
  private readonly stale: Uint8Array;
  private readonly pen: DistancePen;
  /** The ground of the buildings, see `layYards`. */
  private readonly yards: Uint8Array;
  private ways: readonly WayDown[] = [];

  constructor(map: MapState) {
    this.w = map.w * LINE_SCALE;
    this.h = map.h * LINE_SCALE;
    this.data = new Uint8Array(this.w * this.h * 4).fill(255);
    this.columns = Math.ceil(map.w / BLOCK);
    this.rows = Math.ceil(map.h / BLOCK);
    this.signs = new Int32Array(this.columns * this.rows);
    this.stale = new Uint8Array(this.columns * this.rows).fill(1);
    this.yards = new Uint8Array(map.w * map.h);
    this.pen = new DistancePen(this.data, this.w);
  }

  /** Looks for what has changed since the last call, and marks the blocks that have to be drawn again. */
  notice(map: MapState, buildings: readonly Building[]): void {
    layYards(map, buildings, this.yards);
    this.ways = theLandings(map, buildings).flatMap((l) => (l.stair ? [] : [wayDown(l.way)]));
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.columns; c++) {
        const k = r * this.columns + c;
        const sign = this.signOf(map, c * BLOCK, r * BLOCK);
        if (sign === this.signs[k]) continue;
        this.signs[k] = sign;
        this.stale[k] = 1;
      }
    }
  }

  /** The number of the stale block nearest to a tile, or -1 when all are drawn. */
  nextStale(tileX: number, tileY: number): number {
    let best = -1;
    let nearest = Number.POSITIVE_INFINITY;
    for (let k = 0; k < this.stale.length; k++) {
      if (!this.stale[k]) continue;
      const c = k % this.columns;
      const r = (k - c) / this.columns;
      const far = Math.abs((c + 0.5) * BLOCK - tileX) + Math.abs((r + 0.5) * BLOCK - tileY);
      if (far < nearest) {
        nearest = far;
        best = k;
      }
    }
    return best;
  }

  /** Draws one block afresh. */
  draw(map: MapState, block: number): void {
    const c = block % this.columns;
    const r = (block - c) / this.columns;
    const tx = c * BLOCK;
    const ty = r * BLOCK;
    const { pen } = this;
    pen.x0 = tx * LINE_SCALE;
    pen.y0 = ty * LINE_SCALE;
    pen.x1 = Math.min(this.w, (tx + BLOCK) * LINE_SCALE);
    pen.y1 = Math.min(this.h, (ty + BLOCK) * LINE_SCALE);
    for (let j = pen.y0; j < pen.y1; j++)
      this.data.fill(255, (j * this.w + pen.x0) * 4, (j * this.w + pen.x1) * 4);
    // Lines reach a little beyond their own tile, and are seen from as far again.
    for (let y = Math.max(0, ty - 2); y < Math.min(map.h, ty + BLOCK + 2); y++) {
      for (let x = Math.max(0, tx - 2); x < Math.min(map.w, tx + BLOCK + 2); x++) this.drawTile(map, x, y);
    }
    for (const w of this.waysIn(tx, ty)) this.drawWay(w.way);
    this.stale[block] = 0;
  }

  /** The ways down of which something is seen in a block. */
  private waysIn(tx: number, ty: number): readonly WayDown[] {
    return this.ways.filter((w) => w.left < tx + BLOCK && w.right > tx && w.top < ty + BLOCK && w.foot > ty);
  }

  /** A way down to the river is a road that is as broad as its points say. */
  private drawWay(way: readonly WayPoint[]): void {
    const { pen } = this;
    pen.channel = Line.Road;
    for (let k = 1; k < way.length; k++) {
      const [from, to] = [way[k - 1], way[k]];
      pen.first = LANE - from.wide;
      pen.last = LANE - to.wide;
      pen.moveTo(from.x, from.y);
      pen.lineTo(to.x, to.y);
    }
    pen.first = pen.last = 0;
  }

  private drawTile(map: MapState, x: number, y: number): void {
    const i = y * map.w + x;
    const { pen } = this;
    const yard = this.yards[i] as number;
    if (yard) {
      pen.channel = Line.Yard;
      // Neighbouring tiles of a yard overlap, so that the ground under a building is one piece.
      pen.stampBox(x + YARD_IN, y + YARD_IN, x + 1 - YARD_IN, y + 1 - YARD_IN, (yard - 1) / 100);
    }
    const feature = map.feature[i];
    if (feature === Feature.Road || crosses(map, x, y)) this.drawRoad(map, x, y);
    if (feature === Feature.Dike) this.drawDike(map, x, y, i);
    else if (feature === Feature.Canal) this.drawCanal(map, x, y);
  }

  private drawRoad(map: MapState, x: number, y: number): void {
    const { pen } = this;
    const isRoad = (tx: number, ty: number): boolean =>
      tx >= 0 &&
      ty >= 0 &&
      tx < map.w &&
      ty < map.h &&
      (map.feature[ty * map.w + tx] === Feature.Road || crosses(map, tx, ty));
    pen.channel = Line.Road;
    const mask = joinMask(isRoad, x, y);
    traceTrack(pen, mask, x, y, x, y, 1, ROAD_STRAY);
    // Four road tiles in a square are an open yard: no grass is left in the middle.
    if (isRoad(x + 1, y) && isRoad(x, y + 1) && isRoad(x + 1, y + 1))
      pen.stampBox(x + 0.5, y + 0.5, x + 1.5, y + 1.5);
  }

  /** A bank along the middle of the tiles. A breached tile keeps a stump at each side, washed down towards the hole. */
  private drawDike(map: MapState, x: number, y: number, i: number): void {
    const { pen } = this;
    const isDike = (tx: number, ty: number): boolean =>
      tx >= 0 && ty >= 0 && tx < map.w && ty < map.h && map.feature[ty * map.w + tx] === Feature.Dike;
    pen.channel = Line.Dike;
    const mask = joinMask(isDike, x, y);
    if (map.dikeHp[i] === 0) {
      for (let k = 0; k < 4; k++) {
        if (!((mask >> k) & 1)) continue;
        const sx = x + 0.5 + sideDx(k) * 0.5;
        const sy = y + 0.5 + sideDy(k) * 0.5;
        this.fade(sx, sy, sx - sideDx(k) * 0.2, sy - sideDy(k) * 0.2, DIKE_FADES);
      }
      return;
    }
    // Two tiles that touch at a corner hold the water between them, so the bank goes on over the corner.
    let corners = 0;
    for (const dx of [-1, 1]) {
      for (const dy of [-1, 1]) {
        if (!isDike(x + dx, y + dy) || isDike(x + dx, y) || isDike(x, y + dy)) continue;
        if (map.dikeHp[(y + dy) * map.w + x + dx] === 0) continue;
        corners++;
        pen.moveTo(middleX(x, y, x, 1, DIKE_STRAY), middleY(x, y, y, 1, DIKE_STRAY));
        pen.lineTo(x + 0.5 + dx * 0.5, y + 0.5 + dy * 0.5);
      }
    }
    if (mask !== 0 || corners === 0) traceTrack(pen, mask, x, y, x, y, 1, DIKE_STRAY);
    if (corners === 0) this.runOut(mask, x, y, 0.46, DIKE_FADES);
  }

  /** A ditch along the middle of the tiles; it runs on into the river, to meet the water at its lowest. */
  private drawCanal(map: MapState, x: number, y: number): void {
    const { pen } = this;
    const isWater = (tx: number, ty: number): boolean =>
      tx >= 0 && ty >= 0 && tx < map.w && ty < map.h && map.terrain[ty * map.w + tx] === Terrain.Water;
    const joins = (tx: number, ty: number): boolean =>
      isWater(tx, ty) ||
      (tx >= 0 && ty >= 0 && tx < map.w && ty < map.h && map.feature[ty * map.w + tx] === Feature.Canal);
    pen.channel = Line.Canal;
    const mask = joinMask(joins, x, y);
    traceTrack(pen, mask, x, y, x, y, 1, CANAL_STRAY);
    this.runOut(mask, x, y, 0.42, CANAL_FADES);
    for (let k = 0; k < 4; k++) {
      if (!isWater(x + sideDx(k), y + sideDy(k))) continue;
      const sx = x + 0.5 + sideDx(k) * 0.46;
      const sy = y + 0.5 + sideDy(k) * 0.46;
      pen.moveTo(sx, sy);
      pen.lineTo(sx + sideDx(k) * 0.42, sy + sideDy(k) * 0.42);
    }
  }

  /**
   * A line that ends in a tile runs on past the middle of it: water is held (or carried) by the whole
   * tile, so the bank must not look as if there were a gap beside it. On these last steps it gets lower
   * and narrower, for no bank and no ditch ends as if cut off.
   */
  private runOut(mask: number, x: number, y: number, far: number, fades: number): void {
    const mx = x + 0.5;
    const my = y + 0.5;
    if (mask === 0) {
      this.fade(mx, my, mx - far, my, fades);
      this.fade(mx, my, mx + far, my, fades);
      return;
    }
    for (let k = 0; k < 4; k++) {
      if (mask === 1 << k) this.fade(mx, my, mx - sideDx(k) * far, my - sideDy(k) * far, fades);
    }
  }

  /** A line that runs out into the ground. */
  private fade(ax: number, ay: number, bx: number, by: number, fades: number): void {
    const { pen } = this;
    pen.moveTo(ax, ay);
    pen.last = fades;
    pen.lineTo(bx, by);
    pen.last = 0;
  }

  /** Mixes everything that is drawn in and near a block into one number. */
  private signOf(map: MapState, tx: number, ty: number): number {
    let h = 0x811c9dc5 | 0;
    const x0 = Math.max(0, tx - 3);
    const x1 = Math.min(map.w, tx + BLOCK + 3);
    for (let y = Math.max(0, ty - 3); y < Math.min(map.h, ty + BLOCK + 3); y++) {
      for (let x = x0; x < x1; x++) {
        const i = y * map.w + x;
        const f = map.feature[i] as number;
        const line = f === Feature.Road || f === Feature.Dike || f === Feature.Canal ? f : 0;
        const broken = line === Feature.Dike && map.dikeHp[i] === 0 ? 8 : 0;
        h = Math.imul(h ^ (line | broken | ((this.yards[i] as number) << 4)), 16777619);
      }
    }
    for (const w of this.waysIn(tx, ty)) h = Math.imul(h ^ w.sign, 16777619);
    return h;
  }
}
