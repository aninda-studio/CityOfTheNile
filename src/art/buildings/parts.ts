// SPDX-License-Identifier: GPL-3.0-or-later
//
// The props that tell one building from another: jars and baskets, people and animals, palms, boats,
// flags, ladders and stacks. All sizes are in tiles; `base` is always the y of the thing's foot.
import { vary } from '../brush';
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { type Mass, MAT, Pen } from './kit';

type Draw = (p: Pen, s: BuildingSprite) => void;

/** The trodden plot a building stands on; the terrain shows round its chamfered edge. */
export function plot(p: Pen, w: number, h: number, fill: string = PAL.road, edge: string = PAL.roadEdge): void {
  const m = 0.04;
  const k = 0.1;
  p.poly(
    [m + k, m, w - m - k, m, w - m, m + k, w - m, h - m - k, w - m - k, h - m, m + k, h - m, m, h - m - k, m, m + k],
    fill,
    edge,
  );
}

/** A pot standing on the ground. `slim` gives the tall beer and wine jar. */
export function jar(p: Pen, x: number, base: number, s: number, fill: string = MAT.terracotta, slim = false): void {
  const rx = s * (slim ? 0.2 : 0.3);
  p.oval(x, base - s * 0.4, rx, s * 0.4, fill);
  if (p.t * s >= 6) p.rect(x - rx * 0.5, base - s, rx, s * 0.24, fill);
}

/** A row of jars, the commonest sign of a workshop or store. */
export function jarRow(p: Pen, x: number, base: number, n: number, s: number, fill?: string, slim = false): void {
  for (let i = 0; i < n; i++) jar(p, x + i * s * (slim ? 0.52 : 0.7), base, s, fill, slim);
}

/** A woven basket, heaped with something if `content` is given. */
export function basket(p: Pen, x: number, base: number, s: number, content?: string): void {
  if (content) p.oval(x, base - s * 0.72, s * 0.4, s * 0.26, content);
  p.poly(
    [x - s * 0.45, base - s * 0.7, x + s * 0.45, base - s * 0.7, x + s * 0.32, base, x - s * 0.32, base],
    PAL.thatch,
  );
  if (p.fine) p.line(x - s * 0.38, base - s * 0.35, x + s * 0.38, base - s * 0.35, PAL.thatchDark);
}

/** A tied bundle or pack. */
export function pack(p: Pen, x: number, base: number, s: number, fill: string = PAL.linen): void {
  p.oval(x, base - s * 0.35, s * 0.5, s * 0.35, fill);
  if (p.fine) p.line(x, base - s * 0.7, x, base, PAL.inkSoft);
}

function skinOf(seed: number): string {
  return PAL.skin[Math.floor(vary(seed, 7) * PAL.skin.length)] ?? PAL.skin[0];
}

/** A standing figure in profile: brown skin, black hair, a white kilt (or a long dress). */
export function person(p: Pen, x: number, base: number, s = 0.34, seed = 0, facing: -1 | 1 = 1): void {
  const skin = skinOf(seed);
  const long = vary(seed, 3) > 0.62;
  p.flat(x - s * 0.1, base - s * 0.32, s * 0.08, s * 0.32, skin);
  p.flat(x + s * 0.03, base - s * 0.32, s * 0.08, s * 0.32, skin);
  p.flat(x - s * 0.11, base - s * 0.8, s * 0.22, s * 0.3, skin);
  const waist = base - s * (long ? 0.7 : 0.55);
  const hem = base - s * (long ? 0.16 : 0.27);
  p.flatPoly([x - s * 0.13, waist, x + s * 0.13, waist, x + s * 0.18, hem, x - s * 0.18, hem], PAL.kilt);
  p.blob(x + facing * s * 0.02, base - s * 0.89, s * 0.11, s * 0.11, skin);
  p.blob(x - facing * s * 0.04, base - s * 0.94, s * 0.12, s * 0.09, PAL.hair);
}

/** A figure sitting on the ground with the knees drawn up, as scribes and pupils are shown. */
export function seated(p: Pen, x: number, base: number, s = 0.24, seed = 0, facing: -1 | 1 = 1): void {
  const skin = skinOf(seed);
  p.flatPoly(
    [x - s * 0.34, base, x + s * 0.36, base, x + s * 0.22, base - s * 0.42, x - s * 0.26, base - s * 0.42],
    PAL.kilt,
  );
  p.flat(x - s * 0.2, base - s * 0.78, s * 0.36, s * 0.38, skin);
  p.blob(x + facing * s * 0.03, base - s * 0.92, s * 0.17, s * 0.17, skin);
  p.blob(x - facing * s * 0.05, base - s * 1.0, s * 0.18, s * 0.12, PAL.hair);
}

const HIDES = [PAL.plaster, PAL.red, PAL.black] as const;

/** Long-horned cattle in profile. `hide` 0 is pied, 1 red, 2 black. */
export function cow(p: Pen, x: number, base: number, s: number, hide: number, facing: -1 | 1 = 1): void {
  const fill = HIDES[hide % HIDES.length] ?? PAL.plaster;
  const f = facing;
  for (const lx of [-0.24, -0.14, 0.12, 0.22]) p.flat(x + lx * s, base - s * 0.26, s * 0.06, s * 0.26, PAL.inkSoft);
  p.line(x - f * s * 0.3, base - s * 0.44, x - f * s * 0.35, base - s * 0.14, PAL.ink);
  p.oval(x, base - s * 0.38, s * 0.3, s * 0.17, fill);
  if (hide % HIDES.length === 0) {
    p.blob(x - f * s * 0.1, base - s * 0.42, s * 0.1, s * 0.09, PAL.black);
    p.blob(x + f * s * 0.14, base - s * 0.33, s * 0.07, s * 0.07, PAL.black);
  }
  const hx = x + f * s * 0.36;
  const hy = base - s * 0.46;
  p.oval(hx, hy, s * 0.11, s * 0.085, fill);
  p.bend(hx - f * s * 0.04, hy - s * 0.07, hx - f * s * 0.2, hy - s * 0.26, hx - f * s * 0.06, hy - s * 0.36);
  p.bend(hx + f * s * 0.03, hy - s * 0.07, hx + f * s * 0.22, hy - s * 0.22, hx + f * s * 0.1, hy - s * 0.36);
}

/** A pack donkey: grey-brown, long-eared, with panniers. */
export function donkey(p: Pen, x: number, base: number, s: number, facing: -1 | 1 = 1): void {
  const f = facing;
  for (const lx of [-0.22, -0.13, 0.1, 0.19]) p.flat(x + lx * s, base - s * 0.28, s * 0.055, s * 0.28, PAL.inkSoft);
  p.oval(x, base - s * 0.4, s * 0.28, s * 0.15, PAL.rockDark);
  const hx = x + f * s * 0.36;
  const hy = base - s * 0.52;
  p.oval(hx, hy, s * 0.12, s * 0.075, PAL.rockDark);
  p.line(hx - f * s * 0.05, hy - s * 0.06, hx - f * s * 0.09, hy - s * 0.24, PAL.ink, 1.4);
  p.line(hx, hy - s * 0.06, hx - f * s * 0.01, hy - s * 0.25, PAL.ink, 1.4);
  p.rect(x - s * 0.15, base - s * 0.62, s * 0.3, s * 0.2, PAL.thatch);
}

/** A date palm. `seed` varies the lean of the crown; ripe fruit hangs under it when `dates` is set. */
export function palm(p: Pen, x: number, base: number, h: number, seed = 0, dates = false): void {
  const top = base - h;
  const lean = (vary(seed, 11) - 0.5) * 0.08;
  const tx = x + lean;
  p.blob(x + 0.07, base + 0.01, 0.13, 0.05, PAL.shade);
  p.poly([x - 0.045, base, x + 0.045, base, tx + 0.028, top, tx - 0.028, top], PAL.palmTrunk);
  const len = Math.min(0.42, 0.16 + h * 0.26);
  for (let i = 0; i < 7; i++) {
    const a = (Math.PI * i) / 6;
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    const ex = tx + cs * len;
    const ey = top - sn * len * 0.5 + (1 - sn) * len * 0.42;
    p.bend(tx, top, tx + cs * len * 0.6, top - sn * len * 0.75 - len * 0.2, ex, ey, PAL.ink, 3.2);
    p.bend(
      tx,
      top,
      tx + cs * len * 0.6,
      top - sn * len * 0.75 - len * 0.2,
      ex,
      ey,
      i % 2 ? PAL.leaf : PAL.leafDark,
      1.9,
    );
  }
  if (dates) {
    p.blob(tx - 0.05, top + 0.07, 0.035, 0.055, PAL.yellow);
    p.blob(tx + 0.055, top + 0.08, 0.035, 0.055, PAL.red);
  }
}

/** A broad shade tree (sycamore fig or acacia) in two greens. */
export function tree(p: Pen, x: number, base: number, r: number): void {
  p.blob(x + r * 0.3, base, r * 0.9, r * 0.3, PAL.shade);
  p.rect(x - r * 0.12, base - r * 1.1, r * 0.24, r * 1.1, PAL.wood);
  p.oval(x, base - r * 1.55, r, r * 0.8, PAL.leafDark);
  p.blob(x - r * 0.24, base - r * 1.75, r * 0.6, r * 0.42, PAL.leaf);
}

/** Smoke from a fire: three soft puffs that drift a little with time. */
export function smoke(p: Pen, x: number, y: number, s = 0.14): void {
  for (let i = 0; i < 3; i++) {
    const sway = Math.sin(p.timeMs / 900 + i * 1.7) * s * 0.18;
    p.blob(x + i * s * 0.45 + sway, y - i * s * 0.95, s * (0.5 + i * 0.22), s * (0.42 + i * 0.16), MAT.smoke);
  }
}

/** A fire: red ochre with a yellow heart. */
export function fire(p: Pen, x: number, base: number, s: number): void {
  p.crown(x, base, s * 0.5, s, s * 0.2, PAL.red, PAL.redDeep);
  p.blob(x, base - s * 0.3, s * 0.22, s * 0.28, PAL.yellow);
}

/** A flag mast with a long pennant, the Egyptian sign for a holy or official place. */
export function flag(p: Pen, x: number, base: number, h: number, colour: string, len = 0.3): void {
  const top = base - h;
  const wag = Math.sin(p.timeMs / 700 + x * 5) * 0.02;
  p.line(x, base, x, top, PAL.ink, 2.2);
  p.line(x, base, x, top, PAL.wood, 1);
  p.poly([x, top, x + len, top + 0.05 + wag, x + len * 0.92, top + 0.09 + wag, x, top + 0.13], colour);
}

/** A column with a painted capital, standing on a south face or at a porch front. */
export function column(p: Pen, x: number, base: number, h: number, r: number, shaft: string, cap: string): void {
  p.rect(x - r, base - h, r * 2, h, shaft);
  p.poly([x - r * 1.7, base - h, x + r * 1.7, base - h, x + r, base - h + r * 2.2, x - r, base - h + r * 2.2], cap);
  p.rect(x - r * 1.4, base - r * 0.9, r * 2.8, r * 0.9, shaft);
}

/**
 * A shade roof on posts over the ground rectangle x, y, w, d: cloth or reed matting, `h` high. What
 * stands under it is drawn afterwards, in the open front between the posts.
 */
export function awning(
  p: Pen,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  cloth: string = PAL.thatch,
  stripe?: string,
): void {
  p.flat(x, y + d - h, w, h, PAL.shadeLight);
  p.line(x + 0.025, y + d, x + 0.025, y + d - h, PAL.woodDark, 1.3);
  p.line(x + w - 0.025, y + d, x + w - 0.025, y + d - h, PAL.woodDark, 1.3);
  p.flat(x, y - h, w, d, cloth);
  if (stripe && p.t >= 12) {
    const n = Math.max(2, Math.round(w / 0.2));
    for (let i = 0; i < n; i++) p.flat(x + (w * (i + 0.3)) / n, y - h, (w * 0.34) / n, d, stripe);
  } else if (p.fine) {
    const n = Math.max(1, Math.round(d / 0.12));
    for (let i = 1; i <= n; i++) p.line(x, y - h + (d * i) / (n + 1), x + w, y - h + (d * i) / (n + 1), PAL.thatchDark);
  }
  p.frame(x, y - h, w, d);
}

/** A squat cylinder seen from above and in front: well-heads, kilns, furnaces, round plinths. */
export function drum(
  p: Pen,
  cx: number,
  base: number,
  rx: number,
  ry: number,
  h: number,
  top: string,
  side: string,
): void {
  p.oval(cx, base, rx, ry, side);
  p.flat(cx - rx, base - h, rx * 2, h, side);
  p.line(cx - rx, base - h, cx - rx, base);
  p.line(cx + rx, base - h, cx + rx, base);
  p.oval(cx, base - h, rx, ry, top);
}

/** A ladder from a foot to a top point. */
export function ladder(p: Pen, x1: number, y1: number, x2: number, y2: number, w = 0.09): void {
  p.line(x1 - w / 2, y1, x2 - w / 2, y2, PAL.woodDark, 1.2);
  p.line(x1 + w / 2, y1, x2 + w / 2, y2, PAL.woodDark, 1.2);
  if (!p.fine) return;
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 0.1));
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const x = x1 + (x2 - x1) * k;
    const y = y1 + (y2 - y1) * k;
    p.line(x - w / 2, y, x + w / 2, y, PAL.woodDark);
  }
}

/** A neat stack of mud bricks (or, in another colour, cut blocks). */
export function brickStack(
  p: Pen,
  x: number,
  base: number,
  w: number,
  h: number,
  fill: string = PAL.mudbrickLight,
): void {
  p.blob(x + w * 0.6, base, w * 0.55, 0.035, PAL.shade);
  p.rect(x, base - h, w, h, fill);
  if (!p.fine) return;
  const rows = Math.max(2, Math.round(h / 0.065));
  for (let i = 1; i < rows; i++) p.line(x, base - (h * i) / rows, x + w, base - (h * i) / rows, PAL.inkSoft);
  const cols = Math.max(2, Math.round(w / 0.13));
  for (let i = 1; i < cols; i++) {
    const xx = x + (w * i) / cols;
    p.line(xx, base - h, xx, base - h + h / rows, PAL.inkSoft);
  }
}

/** A squared stone block: light top, shaded face, so that it reads as a cube even when small. */
export function stone(p: Pen, x: number, y: number, w: number, d: number, h: number): void {
  p.block(x, y, w, d, h, PAL.limestone, PAL.limestoneShade, false, false);
}

/** A sheaf of cut reeds standing on end, tied round the middle. */
export function sheaf(p: Pen, x: number, base: number, h: number, fill: string = PAL.reed): void {
  p.poly(
    [x - 0.05, base, x + 0.05, base, x + 0.032, base - h * 0.5, x + 0.085, base - h, x - 0.085, base - h, x - 0.032, base - h * 0.5],
    fill,
  );
  p.line(x - 0.04, base - h * 0.5, x + 0.04, base - h * 0.5, PAL.ink);
}

/** A bundle of reeds or stalks lying on the ground. */
export function bundle(p: Pen, x: number, y: number, len: number, fill: string = PAL.reed): void {
  p.rect(x, y, len, 0.09, fill);
  p.line(x + len * 0.3, y, x + len * 0.3, y + 0.09, PAL.ink);
  p.line(x + len * 0.7, y, x + len * 0.7, y + 0.09, PAL.ink);
}

/** Logs stacked and seen end-on. */
export function logPile(p: Pen, x: number, base: number, n: number, r: number): void {
  p.blob(x + n * r + r * 0.4, base, n * r, r * 0.5, PAL.shade);
  for (let row = 0; row < n; row++) {
    for (let i = 0; i < n - row; i++) {
      const cx = x + r + i * r * 2 + row * r;
      const cy = base - r - row * r * 1.72;
      p.oval(cx, cy, r, r, PAL.wood);
      if (p.fine) p.blob(cx, cy, r * 0.45, r * 0.45, PAL.mudbrickLight);
    }
  }
}

function hull(p: Pen, cx: number, cy: number, len: number, rise: number, belly: number, sheer: number): void {
  const { c, t } = p;
  const half = (len * t) / 2;
  const x = cx * t;
  const y = cy * t;
  c.beginPath();
  c.moveTo(x - half, y - half * rise);
  c.quadraticCurveTo(x, y + half * belly, x + half, y - half * rise);
  c.quadraticCurveTo(x, y + half * sheer, x - half, y - half * rise);
  c.closePath();
}

/** A papyrus skiff: a bound crescent of reeds with both ends turned up. */
export function skiff(p: Pen, cx: number, cy: number, len: number, fill: string = PAL.thatch): void {
  hull(p, cx, cy, len, 0.36, 0.66, 0.1);
  p.paint(fill);
  if (!p.fine) return;
  for (const k of [-0.5, -0.2, 0.2, 0.5]) {
    const x = cx + (len / 2) * k;
    const y = cy + len * 0.5 * (0.1 - Math.abs(k) * 0.34);
    p.line(x, y - len * 0.06, x, y + len * 0.04, PAL.thatchDark);
  }
}

/** A wooden river barge with a deck shelter, cargo and a steering oar. */
export function barge(p: Pen, cx: number, cy: number, len: number): void {
  p.line(cx - len * 0.44, cy - len * 0.2, cx - len * 0.52, cy + len * 0.1, PAL.woodDark, 1.6);
  hull(p, cx, cy, len, 0.22, 0.52, -0.06);
  p.paint(PAL.wood);
  p.rect(cx - len * 0.26, cy - len * 0.19, len * 0.2, len * 0.12, PAL.linen);
  stone(p, cx + len * 0.02, cy - len * 0.06, len * 0.13, len * 0.05, len * 0.07);
  stone(p, cx + len * 0.18, cy - len * 0.06, len * 0.13, len * 0.05, len * 0.07);
}

/** A reed fence seen from the front: a mat screen on posts. */
export function fence(p: Pen, x: number, base: number, len: number, h = 0.13): void {
  p.rect(x, base - h, len, h, PAL.thatch);
  if (!p.fine) return;
  const n = Math.max(2, Math.round(len / 0.16));
  for (let i = 1; i < n; i++) p.line(x + (len * i) / n, base - h, x + (len * i) / n, base, PAL.thatchDark);
}

/** The same fence running north to south, of which only the top edge shows. */
export function fenceSide(p: Pen, x: number, y: number, len: number): void {
  p.rect(x - 0.022, y, 0.045, len, PAL.thatchDark);
}

/** Still water in a basin, channel or pool. */
export function pool(p: Pen, x: number, y: number, w: number, h: number, fill: string = PAL.riverLight): void {
  p.rect(x, y, w, h, fill);
  if (!p.fine || h < 0.12) return;
  p.line(x + w * 0.2, y + h * 0.35, x + w * 0.45, y + h * 0.35, PAL.foam);
  p.line(x + w * 0.55, y + h * 0.68, x + w * 0.8, y + h * 0.68, PAL.foam);
}

/** A low heap: spoil, rubble, grain or mud. */
export function heap(p: Pen, x: number, base: number, w: number, h: number, fill: string): void {
  p.crown(x, base, w / 2, h * 1.3, 0, fill);
}

/** Lashed poles: the only scaffold the period had. */
export function scaffold(p: Pen, x: number, base: number, w: number, h: number): void {
  const n = Math.max(1, Math.round(w / 0.45));
  for (let i = 0; i <= n; i++) p.line(x + (w * i) / n, base, x + (w * i) / n, base - h, PAL.woodDark, 1.2);
  const rows = Math.max(1, Math.round(h / 0.4));
  for (let i = 1; i <= rows; i++) p.line(x, base - (h * i) / rows, x + w, base - (h * i) / rows, PAL.wood, 1.2);
  if (p.fine) p.line(x, base, x + w / n, base - h / rows, PAL.wood);
}

/** A hauling sledge on its runners, loaded with a block if `load` is set. */
export function sledge(p: Pen, x: number, base: number, len: number, load = true): void {
  if (load) stone(p, x + len * 0.18, base - 0.1, len * 0.62, 0.07, 0.15);
  p.rect(x, base - 0.045, len, 0.045, PAL.woodDark);
  p.line(x + len, base - 0.02, x + len + 0.06, base - 0.09, PAL.woodDark, 1.4);
}

/** A round-topped stela. */
export function stela(p: Pen, x: number, base: number, s: number, fill: string = PAL.limestone): void {
  p.blob(x + s * 0.35, base, s * 0.4, s * 0.12, PAL.shade);
  p.crown(x, base, s * 0.3, s, s * 0.6, fill);
}

/** Stakes and a taut cord marking a plot that is being laid out. */
export function stakes(p: Pen, x: number, y: number, w: number, h: number): void {
  p.c.setLineDash([Math.max(2, p.t * 0.08), Math.max(2, p.t * 0.06)]);
  p.frame(x, y, w, h, PAL.inkSoft);
  p.c.setLineDash([]);
  for (const [sx, sy] of [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ] as const) {
    p.line(sx, sy + 0.03, sx, sy - 0.1, PAL.woodDark, 1.6);
  }
}

/** A plain mud-brick box, for a building type that has no drawing of its own yet. */
export function plainBox(p: Pen, s: BuildingSprite): void {
  plot(p, s.w, s.h);
  const depth = Math.max(0.3, s.h - 0.75);
  p.walls(0.14, 0.2, s.w - 0.28, depth, 0.4, 'mud');
  p.door(s.w / 2 - 0.1, 0.2 + depth, 0.2, 0.3, s.active);
}

/**
 * The solids a finished building is made of, found by drawing it with nothing showing. This lets one
 * building site serve every type: it raises the real walls, whatever shape they have.
 */
function survey(p: Pen, s: BuildingSprite, draw: Draw): Mass[] {
  const c = p.c;
  c.save();
  c.beginPath();
  c.rect(0, 0, 0, 0);
  c.clip();
  const scout = new Pen(c, p.t, 0);
  draw(scout, { ...s, built: 1, active: false });
  c.restore();
  return scout.masses;
}

/** What the builders have brought: bricks and mud for walls, or poles and reeds for lighter works. */
function supplies(p: Pen, s: BuildingSprite, brick: boolean): void {
  const base = s.h - 0.16;
  const x = s.w - (s.w > 1 ? 0.62 : 0.5);
  if (brick) {
    brickStack(p, x, base, s.w > 1 ? 0.34 : 0.26, 0.17);
    if (s.w > 1) heap(p, 0.34, base, 0.34, 0.1, PAL.siltDry);
  } else {
    sheaf(p, x + 0.08, base, 0.3);
    sheaf(p, x + 0.24, base, 0.26);
    if (s.w > 1) bundle(p, 0.2, base - 0.1, 0.46, PAL.wood);
  }
}

/**
 * A building site. The plot is pegged out with stakes and cord; then the walls of the finished
 * building rise as bare brick with pole scaffolding against the largest. Works with no walls (gardens,
 * pens, camps) stay pegged out until they are half done and then show their finished state.
 */
export function site(p: Pen, s: BuildingSprite, draw: Draw): void {
  const k = Math.min(1, Math.max(0, s.built));
  const masses = survey(p, s, draw);
  plot(p, s.w, s.h);
  if (masses.length === 0) {
    if (k >= 0.5) draw(p, { ...s, built: 1, active: false });
  } else if (k >= 0.12) {
    let big = masses[0];
    for (const m of masses) {
      p.walls(m.x, m.y, m.w, m.d, Math.max(0.05, m.h * k), 'mud');
      if (big && m.w * m.h > big.w * big.h) big = m;
    }
    if (big && k >= 0.35 && big.w >= 0.6) {
      scaffold(p, big.x + 0.05, big.y + big.d + 0.03, big.w - 0.1, big.h * k + 0.1);
    }
  }
  stakes(p, 0.1, 0.12, s.w - 0.2, s.h - 0.22);
  supplies(p, s, masses.length > 0);
}

/** A crack running down a wall face from the eave. */
function crack(p: Pen, x: number, top: number, len: number, seed: number): void {
  const pts = [x, top];
  for (let i = 1; i <= 3; i++) pts.push(x + (vary(seed, i, 41) - 0.5) * 0.14, top + (len * i) / 3);
  p.path(pts, PAL.ink);
}

/** Damage to a work that has no walls: flood mud lying on the plot and broken stuff. */
function litter(p: Pen, s: BuildingSprite): void {
  for (let i = 0; i < 3; i++) {
    const x = 0.25 + vary(s.variant, i, 43) * (s.w - 0.5);
    const y = 0.3 + vary(s.variant, i, 47) * (s.h - 0.5);
    p.faint(0.6, () => p.blob(x, y, 0.2, 0.08, MAT.mud));
    if (i < 2) p.line(x - 0.14, y - 0.02, x + 0.1, y - 0.1, PAL.woodDark, 1.4);
  }
}

/**
 * The damaged look, drawn over the finished building: the flood's mud line along the foot of the
 * largest wall, cracks from its eave, a fallen corner and the rubble below it.
 */
export function damage(p: Pen, s: BuildingSprite): void {
  const m = p.mass;
  if (!m || m.w < 0.4) {
    litter(p, s);
    return;
  }
  const base = m.y + m.d;
  const top = base - m.h;
  const band = Math.min(0.1, m.h * 0.3);
  p.faint(0.6, () => p.flat(m.x, base - band, m.w, band, MAT.mud));
  crack(p, m.x + m.w * (0.22 + vary(s.variant, 1, 53) * 0.2), top, m.h * 0.75, s.variant);
  if (m.w >= 1) crack(p, m.x + m.w * 0.58, top, m.h * 0.5, s.variant + 9);
  const r = Math.min(0.24, m.w * 0.24);
  const x = m.x + m.w;
  p.poly(
    [x - r, top, x - r * 0.7, top + r * 0.35, x - r * 0.4, top + r * 0.2, x - r * 0.2, top + r * 0.7, x, top + r * 0.5, x, top - r * 0.5, x - r * 0.5, top - r * 0.5],
    PAL.mudbrickDark,
  );
  heap(p, x - r * 0.3, base + 0.07, r * 1.5, 0.08, PAL.mudbrickDark);
}
