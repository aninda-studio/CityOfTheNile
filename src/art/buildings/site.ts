// SPDX-License-Identifier: GPL-3.0-or-later
//
// The three looks every ordinary building shares, whatever its type: the building site while it is
// going up, the damaged look after a flood, and the idle look when nobody works there. `dress` is the
// one way in: the art index calls it for every building, so no drawing has to think about these.
//
// Great works are not dressed here; they show their own stages as they rise.
import { vary } from '../brush';
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { MAT, type Mass, Pen } from './kit';
import { brickStack, bundle, heap, plot, scaffold, sheaf, stakes, stone } from './parts';

type Draw = (p: Pen, s: BuildingSprite) => void;

/** Below this condition a building is shown cracked and mud-stained. */
export const DAMAGED_BELOW = 60;
/** Below this condition both corners have slumped and more of the plot lies under mud. */
export const RUINOUS_BELOW = 30;

/** The first courses are laid once this much of the work is done; before that the plot is only pegged out. */
const WALLS_FROM = 0.12;
/** The scaffold goes up once the walls are this far. */
const SCAFFOLD_FROM = 0.35;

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

function largest(masses: readonly Mass[]): Mass | null {
  let big: Mass | null = null;
  for (const m of masses) if (!big || m.w * m.h > big.w * big.h) big = m;
  return big;
}

/**
 * What the builders have brought: bricks and mud for walls (cut blocks too where the walls are of
 * stone), or poles and reeds for lighter works.
 */
function supplies(p: Pen, s: BuildingSprite, masses: readonly Mass[]): void {
  const base = s.h - 0.16;
  const wide = s.w > 1;
  const x = s.w - (wide ? 0.66 : 0.5);
  if (masses.length > 0) {
    brickStack(p, x, base, wide ? 0.4 : 0.26, wide ? 0.2 : 0.17);
    if (wide) {
      brickStack(p, x - 0.3, base + 0.04, 0.24, 0.11);
      heap(p, 0.36, base, 0.36, 0.1, PAL.siltDry);
    }
    if (wide && masses.some((m) => m.stone)) {
      stone(p, 0.66, base - 0.12, 0.3, 0.14, 0.13);
      stone(p, 1.02, base - 0.1, 0.3, 0.14, 0.13);
    }
  } else {
    sheaf(p, x + 0.08, base, 0.3);
    sheaf(p, x + 0.24, base, 0.26);
    if (wide) bundle(p, 0.2, base - 0.1, 0.46, PAL.wood);
  }
}

/** The plan of the walls marked on the ground: the footing trenches, cut before the first brick is laid. */
function footings(p: Pen, masses: readonly Mass[]): void {
  for (const m of masses) {
    if (m.w < 0.2 && m.d < 0.2) continue;
    p.frame(m.x, m.y, m.w, m.d, PAL.roadEdge);
  }
}

/** An unfinished wall: bare brick (or stone) to the height reached, the top course still ragged. */
function risingWall(p: Pen, m: Mass, k: number): void {
  const h = Math.max(0.05, m.h * k);
  p.walls(m.x, m.y, m.w, m.d, h, m.stone ? 'stone' : 'mud', false);
  if (m.w < 0.5 || h < 0.12) return;
  p.courses(m.x, m.y + m.d - h, m.w, h, Math.max(1, Math.round(h / 0.12)));
  if (!p.fine) return;
  // bricks of the next course, laid here and there
  const n = Math.max(2, Math.round(m.w / 0.3));
  for (let i = 0; i < n; i++) {
    if (vary(i, Math.round(m.x * 16), 71) < 0.4) continue;
    const fill = m.stone ? PAL.limestoneShade : PAL.mudbrick;
    p.rect(m.x + (m.w * (i + 0.2)) / n, m.y + m.d - h - 0.045, (m.w * 0.5) / n, 0.045, fill);
  }
}

/**
 * A building site. The plot is pegged out with stakes and cord and the footings are marked; then the
 * walls of the finished building rise as bare brick, with pole scaffolding against the largest, to a
 * height that follows `built`. Works with no walls (gardens, pens, camps) stay pegged out until they
 * are half done and then show their finished state.
 */
export function site(p: Pen, s: BuildingSprite, draw: Draw): void {
  const k = Math.min(1, Math.max(0, s.built));
  const masses = survey(p, s, draw);
  p.working = false;
  plot(p, s.w, s.h);
  if (masses.length === 0) {
    if (k >= 0.5) draw(p, { ...s, built: 1, active: false });
  } else if (k < WALLS_FROM) {
    footings(p, masses);
  } else {
    for (const m of masses) risingWall(p, m, k);
    const big = largest(masses);
    if (big && k >= SCAFFOLD_FROM && big.w >= 0.6) {
      scaffold(p, big.x + 0.05, big.y + big.d + 0.03, big.w - 0.1, big.h * k + 0.1);
    }
  }
  stakes(p, 0.1, 0.12, s.w - 0.2, s.h - 0.22);
  supplies(p, s, masses);
}

/** A crack running down a wall face from the eave. */
function crack(p: Pen, x: number, top: number, len: number, seed: number): void {
  const pts = [x, top];
  for (let i = 1; i <= 3; i++) pts.push(x + (vary(seed, i, 41) - 0.5) * 0.14, top + (len * i) / 3);
  p.path(pts, PAL.ink, 1.3);
}

/** Flood mud left lying on the plot, with broken stuff in it. */
function litter(p: Pen, s: BuildingSprite, n: number): void {
  for (let i = 0; i < n; i++) {
    const x = 0.25 + vary(s.variant, i, 43) * (s.w - 0.5);
    const y = s.h * 0.55 + vary(s.variant, i, 47) * (s.h * 0.45 - 0.2);
    p.faint(0.7, () => p.blob(x, y, 0.22, 0.09, MAT.mud));
    if (i % 2 === 0) p.line(x - 0.14, y - 0.02, x + 0.1, y - 0.1, PAL.woodDark, 1.4);
  }
}

/** The mark the flood left along the foot of a wall: a band of dark mud with an uneven upper edge. */
function tideLine(p: Pen, m: Mass, seed: number): void {
  const base = m.y + m.d;
  const band = Math.min(0.14, m.h * 0.32);
  const pts = [m.x, base];
  const n = Math.max(3, Math.round(m.w / 0.22));
  for (let i = 0; i <= n; i++) {
    pts.push(m.x + (m.w * i) / n, base - band * (0.6 + vary(seed, i, 59) * 0.4));
  }
  pts.push(m.x + m.w, base);
  p.faint(0.85, () => p.flatPoly(pts, MAT.mud));
}

/** A corner of the wall that has slumped: the broken edge, the dark gap, and the fallen brick below. */
function slump(p: Pen, m: Mass, side: -1 | 1): void {
  const base = m.y + m.d;
  const top = base - m.h;
  const r = Math.min(0.26, m.w * 0.26, m.h * 0.7);
  const x = side > 0 ? m.x + m.w : m.x;
  const k = -side * r;
  // what shows where the face has fallen away: the brick core, or broken stone
  const core = m.stone ? MAT.stoneDeep : PAL.mudbrickDark;
  p.poly(
    [
      x + k,
      top,
      x + k * 0.7,
      top + r * 0.35,
      x + k * 0.4,
      top + r * 0.2,
      x + k * 0.2,
      top + r * 0.7,
      x,
      top + r * 0.5,
      x,
      top - r * 0.5,
      x + k * 0.5,
      top - r * 0.5,
    ],
    core,
  );
  heap(p, x + k * 0.3, base + 0.07, r * 1.5, 0.08, core);
}

/**
 * The damaged look, drawn over the finished building: mud and wreckage on the plot and, where there
 * is a wall, the flood's mud line along its foot, cracks from its eave and a slumped corner. Below
 * `RUINOUS_BELOW` the other corner has gone too and the cracks have spread to the lesser walls.
 */
export function damage(p: Pen, s: BuildingSprite): void {
  const m = p.mass;
  const ruinous = s.hp < RUINOUS_BELOW;
  litter(p, s, (s.w > 1 ? 3 : 2) + (ruinous ? 2 : 0));
  if (!m || m.w < 0.4) return;
  const base = m.y + m.d;
  const top = base - m.h;
  tideLine(p, m, s.variant);
  crack(p, m.x + m.w * (0.22 + vary(s.variant, 1, 53) * 0.2), top, m.h * 0.75, s.variant);
  if (m.w >= 1) crack(p, m.x + m.w * 0.58, top, m.h * 0.5, s.variant + 9);
  slump(p, m, 1);
  if (!ruinous) return;
  if (m.w >= 0.8) slump(p, m, -1);
  let seed = s.variant + 17;
  for (const other of p.masses) {
    if (other === m || other.w < 0.5 || other.h < 0.3) continue;
    crack(p, other.x + other.w * 0.4, other.y + other.d - other.h, other.h * 0.6, seed++);
  }
}

/**
 * Draw one ordinary building in the look its state calls for: a site while `built` is below 1;
 * otherwise the finished drawing, idle (doors shut, no fire or smoke) unless it is working, and
 * damaged on top of that when its condition is low.
 */
export function dress(p: Pen, s: BuildingSprite, draw: Draw): void {
  if (s.built < 1) {
    site(p, s, draw);
    return;
  }
  p.working = s.active;
  draw(p, s);
  if (s.hp < DAMAGED_BELOW) damage(p, s);
}
