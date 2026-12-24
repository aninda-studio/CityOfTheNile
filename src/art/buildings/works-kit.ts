// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the great works share: how far a work has come (read from its stage and overall progress), the
// leaning solids that pyramids, podiums and obelisks are made of, and the things of a great building
// site: ramps, hauling teams and stacks of cut stone.
//
// The solids keep to the projection of the pen: a point of the building at height h is drawn h tiles
// up the screen from its place on the ground. A leaning solid therefore shows its west and east faces
// as slivers beside the south face, and a pyramid shows three faces: the west one lit, the south one
// plain, the east one shaded.
import { MONUMENTS } from '../../content/monuments';
import type { BuildingId } from '../../core/types';
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { MAT, type Pen } from './kit';
import { person } from './parts';

/** Stone colours only the great works need. */
export const STONE = {
  coreLight: '#e9d6a8', // rough core stone in full light
  graniteLight: '#cd9189', // Aswan granite in full light
} as const;

/** The colours of a solid: its top and the three faces that can be seen. */
export interface Tones {
  top: string;
  west: string;
  south: string;
  east: string;
}

/** Fine white limestone, as on a finished pyramid. */
export const CASING: Tones = {
  top: PAL.white,
  west: PAL.white,
  south: PAL.limestone,
  east: PAL.limestoneShade,
};
/** Rough local stone, laid in courses and later hidden by the casing. */
export const CORE: Tones = {
  top: STONE.coreLight,
  west: STONE.coreLight,
  south: MAT.coreStone,
  east: MAT.coreStoneDark,
};
export const BRICK: Tones = {
  top: PAL.mudbrickLight,
  west: PAL.mudbrickLight,
  south: PAL.mudbrick,
  east: PAL.mudbrickDark,
};
/** Brick under a coat of gypsum whitewash. */
export const WASHED: Tones = {
  top: PAL.white,
  west: PAL.white,
  south: PAL.plaster,
  east: PAL.plasterShade,
};
export const GRANITE: Tones = {
  top: STONE.graniteLight,
  west: STONE.graniteLight,
  south: PAL.granite,
  east: PAL.graniteDark,
};
export const GILT: Tones = { top: PAL.gold, west: PAL.gold, south: PAL.gold, east: PAL.yellow };

/** How far a great work has come. */
export interface Rise {
  /** Stages finished plus the share of the present one done: 2.5 is half-way through the third stage. */
  at: number;
  /** The last stage has ended: the work stands finished. */
  done: boolean;
}

const ENDS = new Map<BuildingId, readonly number[]>();

/** For each stage of a work, the overall progress at which it ends (by labour-days, as the game counts). */
function stageEnds(type: BuildingId): readonly number[] {
  const known = ENDS.get(type);
  if (known) return known;
  const works = (MONUMENTS[type]?.stages ?? []).map((stage) => stage.work);
  const total = works.reduce((sum, work) => sum + work, 0) || 1;
  const ends: number[] = [];
  let done = 0;
  for (const work of works) {
    done += work;
    ends.push(done / total);
  }
  ENDS.set(type, ends);
  return ends;
}

/** The stage a work is in at a given overall progress (for the development sheet and for tests). */
export function stageAt(type: BuildingId, progress: number): number {
  const ends = stageEnds(type);
  const stage = ends.findIndex((end) => progress < end);
  return stage < 0 ? Math.max(0, ends.length - 1) : stage;
}

function unit(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Where `v` lies between `from` and `to`, held to 0..1: for one part of a stage's work. */
export function span(v: number, from: number, to: number): number {
  return unit((v - from) / (to - from));
}

/**
 * Reads a sprite's stage and overall progress as one number. The stage decides which part of the work
 * is going up; the progress says how far that part has come. A finished work counts every stage as
 * done, so a painter needs no special case for it beyond what only the finished work has.
 */
export function riseOf(s: BuildingSprite): Rise {
  const ends = stageEnds(s.type);
  const n = ends.length;
  if (s.progress >= 1 || n === 0) return { at: Math.max(1, n), done: true };
  const stage = Math.min(n - 1, Math.max(0, Math.floor(s.stage) || 0));
  const from = stage > 0 ? (ends[stage - 1] ?? 0) : 0;
  const to = ends[stage] ?? 1;
  const share = to > from ? unit((s.progress - from) / (to - from)) : 0;
  return { at: stage + share, done: false };
}

/**
 * How much of one stage is done, 0 to 1. With `from` and `to`, how much of that part of the stage:
 * `grown(r, 2, 0.5, 1)` runs from 0 to 1 over the second half of the third stage.
 */
export function grown(r: Rise, stage: number, from = 0, to = 1): number {
  return unit((r.at - stage - from) / (to - from));
}

/**
 * A solid whose sides lean inwards as they rise, standing on the ground rectangle x, y, w, d: its top
 * is smaller than its base by `lean` on every side, and a lean of half the width brings it to a point.
 * `lift` raises the whole solid, for one that stands on another.
 */
export function solid(
  p: Pen,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  lean: number,
  tones: Tones,
  lift = 0,
): void {
  const lx = Math.min(lean, w / 2);
  const ly = Math.min(lean, d / 2);
  const north = y - lift;
  const south = y + d - lift;
  const topNorth = y + ly - h - lift;
  const topSouth = y + d - ly - h - lift;
  // a slope gentler than 45 degrees shows its north side too
  if (ly > h) p.poly([x, north, x + w, north, x + w - lx, topNorth, x + lx, topNorth], tones.top);
  if (lx > 0) {
    p.poly([x, north, x, south, x + lx, topSouth, x + lx, topNorth], tones.west);
    p.poly([x + w, north, x + w, south, x + w - lx, topSouth, x + w - lx, topNorth], tones.east);
  }
  p.poly([x, south, x + w, south, x + w - lx, topSouth, x + lx, topSouth], tones.south);
  if (w - 2 * lx > 0.004 && d - 2 * ly > 0.004) p.rect(x + lx, topNorth, w - 2 * lx, d - 2 * ly, tones.top);
}

/** Faint courses of masonry round the three faces of a solid drawn with `solid`. */
export function coursed(
  p: Pen,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  lean: number,
  n: number,
  lift = 0,
  colour: string = PAL.inkSoft,
): void {
  if (!p.fine) return;
  // never closer than five pixels, or the lines merge into a tone
  const lines = Math.min(n, Math.floor((h * p.t) / 5));
  if (lines < 1) return;
  // the side faces are seen at a slant, where every course would crowd its neighbours: every other one
  const sparse = lines > 6;
  p.faint(0.32, () => {
    for (let i = 1; i <= lines; i++) {
      const k = i / (lines + 1);
      const lx = Math.min(lean, w / 2) * k;
      const ly = Math.min(lean, d / 2) * k;
      const south = y + d - ly - h * k - lift;
      const north = y + ly - h * k - lift;
      if (sparse && i % 2 === 1) p.line(x + lx, south, x + w - lx, south, colour);
      else p.path([x + lx, north, x + lx, south, x + w - lx, south, x + w - lx, north], colour);
    }
  });
}

/** The short shadow a large solid casts to the south-east. */
export function cast(p: Pen, x: number, y: number, w: number, d: number, len: number): void {
  const drop = len * 0.55;
  p.flatPoly(
    [
      x + w,
      y,
      x + w + len,
      y + drop,
      x + w + len,
      y + d + drop,
      x + len,
      y + d + drop,
      x,
      y + d,
      x + w,
      y + d,
    ],
    PAL.shade,
  );
}

/**
 * A building ramp of brick rubble and earth that climbs a south face. Its trodden top is a strip `w`
 * wide from the foot (at `footX`, `foot`, on the ground) to the head (at `headX`, `head`, where the
 * builders are laying); the banks at its sides are widest where the ramp meets the foot of the face
 * (`meet`).
 */
export function ramp(
  p: Pen,
  footX: number,
  headX: number,
  w: number,
  foot: number,
  meet: number,
  head: number,
): void {
  if (foot - head < 0.12) return;
  const bank = Math.min(0.34, (foot - head) * 0.11);
  const widest = Math.min(foot - 0.05, Math.max(head + 0.05, meet));
  const mx = footX + ((headX - footX) * (foot - widest)) / (foot - head);
  p.poly([footX, foot, mx - bank, widest, headX, head], PAL.mudbrickLight);
  p.poly([footX + w, foot, mx + w + bank, widest, headX + w, head], PAL.mudbrickDark);
  p.poly([footX, foot, footX + w, foot, headX + w, head, headX, head], PAL.road);
  if (!p.fine) return;
  // timbers laid across the track, on which the sledges slide
  const ties = Math.max(2, Math.round((foot - head) / 0.26));
  p.faint(0.6, () => {
    for (let i = 1; i < ties; i++) {
      const k = i / ties;
      const x = footX + (headX - footX) * k;
      const y = foot + (head - foot) * k;
      p.line(x + 0.04, y, x + w - 0.04, y, PAL.wood);
    }
  });
}

/**
 * A gang dragging a loaded sledge up a ramp drawn with `ramp`: the sledge `at` of the way up (0 to 1),
 * the haulers in file above it on the rope.
 */
export function rampGang(
  p: Pen,
  footX: number,
  headX: number,
  w: number,
  foot: number,
  head: number,
  at: number,
  n: number,
  seed: number,
): void {
  if (p.t < 12 || foot - head < 0.9) return;
  const x = footX + (headX - footX) * at + w / 2;
  const y = foot + (head - foot) * at;
  const lead = y - 0.2 - n * 0.2;
  p.line(x, y - 0.1, x + ((headX - footX) * (y - lead)) / (foot - head), lead - 0.1, PAL.inkSoft);
  p.block(x - 0.11, y - 0.09, 0.22, 0.07, 0.12, PAL.limestone, PAL.limestoneShade, false, false);
  p.rect(x - 0.14, y - 0.03, 0.28, 0.035, PAL.woodDark);
  for (let i = 0; i < n; i++) {
    const py = y - 0.2 - i * 0.2;
    person(p, x + ((headX - footX) * (y - py)) / (foot - head), py, 0.3, seed + i, i % 2 ? 1 : -1);
  }
}

/** The outline of a set of points (their convex hull), as a flat list of x, y pairs. */
function outline(points: readonly (readonly [number, number])[]): number[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: readonly [number, number], a: readonly [number, number], b: readonly [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (pts: readonly (readonly [number, number])[]): (readonly [number, number])[] => {
    const chain: (readonly [number, number])[] = [];
    for (const pt of pts) {
      while (chain.length >= 2) {
        const a = chain[chain.length - 2];
        const b = chain[chain.length - 1];
        if (!a || !b || turn(a, b, pt) > 0) break;
        chain.pop();
      }
      chain.push(pt);
    }
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half(sorted.reverse())].flat();
}

/**
 * The shadow a leaning solid (see `solid`) casts to the south-east: the shape of its top thrown on the
 * ground so that it falls `out` tiles beyond the east foot, joined to its base. A pyramid's is a
 * triangle, a platform's a band.
 */
export function castLeaning(
  p: Pen,
  x: number,
  y: number,
  w: number,
  d: number,
  lean: number,
  out: number,
): void {
  const lx = Math.min(lean, w / 2);
  const ly = Math.min(lean, d / 2);
  const sx = lx + out;
  const sy = sx * 0.5;
  p.flatPoly(
    outline([
      [x, y],
      [x + w, y],
      [x + w, y + d],
      [x, y + d],
      [x + lx + sx, y + ly + sy],
      [x + w - lx + sx, y + ly + sy],
      [x + w - lx + sx, y + d - ly + sy],
      [x + lx + sx, y + d - ly + sy],
    ]),
    PAL.shade,
  );
}

/** People in single file, as a gang on the move is drawn: `n` figures from x, a step apart. */
export function gang(p: Pen, x: number, base: number, n: number, seed: number, facing: -1 | 1 = 1): void {
  if (p.t < 12) return;
  for (let i = 0; i < n; i++) person(p, x + facing * i * 0.17, base, 0.3, seed + i, facing);
}

/**
 * A loaded sledge and the gang that drags it by a rope. `x` is the end of the sledge nearest the gang;
 * a `red` load is granite.
 */
export function sledgeTeam(
  p: Pen,
  x: number,
  base: number,
  n: number,
  seed: number,
  facing: -1 | 1 = 1,
  red = false,
): void {
  if (p.t < 12) return;
  const len = 0.36;
  const sx = facing > 0 ? x - len : x;
  p.block(
    sx + 0.05,
    base - 0.1,
    len - 0.1,
    0.07,
    0.13,
    red ? STONE.graniteLight : PAL.limestone,
    red ? PAL.granite : PAL.limestoneShade,
    false,
    false,
  );
  p.rect(sx, base - 0.04, len, 0.04, PAL.woodDark);
  p.line(x, base - 0.04, x + facing * (0.1 + n * 0.17), base - 0.16, PAL.inkSoft);
  gang(p, x + facing * 0.14, base + 0.01, n, seed, facing);
}

/** Cut blocks waiting to be laid: a row with a shorter row on top. A `red` pile is granite. */
export function blockPile(p: Pen, x: number, base: number, n: number, red = false): void {
  const w = 0.2;
  const top = red ? STONE.graniteLight : PAL.limestone;
  const face = red ? PAL.granite : PAL.limestoneShade;
  p.blob(x + n * w * 0.55, base, n * w * 0.55, 0.035, PAL.shade);
  for (let i = 0; i < n; i++) p.block(x + i * w, base - 0.1, w, 0.1, 0.11, top, face, false, false);
  if (p.t < 14) return;
  for (let i = 0; i + 1 < n; i++) {
    p.block(x + (i + 0.5) * w, base - 0.1, w, 0.1, 0.22, top, face, false, false);
  }
}

const BAND_TONES = [PAL.blue, PAL.red, PAL.green] as const;

/** A painted cornice: a white band with upright strokes of blue, red and green. */
export function paintedBand(p: Pen, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, PAL.white);
  if (p.t < 14) return;
  const n = Math.max(3, Math.round(w / 0.09));
  for (let i = 0; i < n; i++) {
    p.flat(x + (w * (i + 0.3)) / n, y + h * 0.2, (w * 0.4) / n, h * 0.6, BAND_TONES[i % 3] ?? PAL.blue);
  }
  p.frame(x, y, w, h);
}

/** Run a drawing so that only what falls inside a rectangle shows (a wall half whitewashed, say). */
export function within(p: Pen, x: number, y: number, w: number, h: number, draw: () => void): void {
  if (w <= 0 || h <= 0) return;
  const { c, t } = p;
  c.save();
  c.beginPath();
  c.rect(
    Math.round(x * t),
    Math.round(y * t),
    Math.max(1, Math.round(w * t)),
    Math.max(1, Math.round(h * t)),
  );
  c.clip();
  draw();
  c.restore();
}

/** Name the wall that a flood would mark and crack, for the damaged look. */
export function marks(p: Pen, x: number, y: number, w: number, d: number, h: number, stone: boolean): void {
  p.mass = { x, y, w, d, h, stone };
}
