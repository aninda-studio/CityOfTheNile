// SPDX-License-Identifier: GPL-3.0-or-later
//
// The building painter's pen. Building drawings are written in tile units (1 = one ground tile) and
// the pen turns them into canvas pixels, snapping straight edges to whole pixels so that outlines stay
// crisp at every zoom. It also knows the few solids every building is made of.
//
// The projection: the ground is seen from straight above; anything that stands up shows its top at its
// ground position moved up the screen by its height, and its south face below that. Light comes from
// the upper left, so tops are light, south faces carry a shaded eave and shadows fall to the south-east.
import type { BuildingId } from '../../core/types';
import { type Ctx2D, lineW } from '../brush';
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';

/** Material colours the shared palette does not carry. */
export const MAT = {
  terracotta: '#c47c4e', // fired Nile clay
  terracottaDark: '#9c5c38',
  copper: '#cc7a42',
  stoneDeep: '#b7aa88', // limestone turned away from the light
  coreStone: '#d9c08e', // rough local stone inside a pyramid, before the fine casing
  coreStoneDark: '#b89c68',
  smoke: 'rgba(110,96,86,0.42)',
  mud: '#4a372a', // flood mud left on a wall
  mudWet: '#5d4a3a', // a plot the flood stands on
} as const;

/** What a wall is made of: sun-dried brick, whitewashed brick, or dressed limestone. */
export type Wall = 'mud' | 'white' | 'stone';

interface WallTones {
  top: string;
  floor: string;
  face: string;
  eave: string;
}

export const WALLS: Record<Wall, WallTones> = {
  mud: { top: PAL.mudbrickLight, floor: PAL.mudbrick, face: PAL.mudbrick, eave: PAL.mudbrickDark },
  white: { top: PAL.white, floor: PAL.mudbrickLight, face: PAL.plaster, eave: PAL.plasterShade },
  stone: { top: PAL.limestone, floor: PAL.limestoneShade, face: PAL.limestone, eave: PAL.limestoneShade },
};

/** How one building type is drawn: its painter and how far the picture rises above the footprint. */
export interface BuildingArt {
  draw: (p: Pen, s: BuildingSprite) => void;
  /** Tiles above the footprint's north edge; homes give it by rank. */
  rise: number | ((level: number) => number);
  /**
   * The part of the drawing its icon shows, in tiles from the footprint's top-left corner. Only for a
   * building too large to be told when shown whole in a small square; the others show everything.
   */
  icon?: Frame;
}

/** A rectangle of a drawing, in tiles. */
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The buildings one module draws. The art index gathers these groups into its look-up table. */
export type ArtGroup = Partial<Record<BuildingId, BuildingArt>>;

/** A standing solid: ground rectangle and height, all in tiles. */
export interface Mass {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  /** Built of dressed limestone rather than brick: a site raises it in stone, and it breaks as stone. */
  stone: boolean;
}

export class Pen {
  readonly lw: number;
  /** Every structural solid drawn so far, in drawing order; the building site raises these as bare walls. */
  readonly masses: Mass[] = [];
  /**
   * The largest solid drawn so far; the damage look cracks this one. A drawing whose largest wall is
   * hidden (behind a colonnade, say) may point this at the wall that should show the damage instead.
   */
  mass: Mass | null = null;
  /**
   * False while an idle building is drawn: doors stay shut and no fire or smoke is lit, whatever the
   * drawing asks for. The state looks in `site.ts` set it.
   */
  working = true;
  /** Flood water stands on the building's ground: the plot is drawn as wet mud with water at its edge. */
  flooded = false;

  constructor(
    readonly c: Ctx2D,
    readonly t: number,
    readonly timeMs = 0,
  ) {
    this.lw = lineW(t);
    c.lineJoin = 'round';
    c.lineCap = 'round';
  }

  /** Is there room for small detail (jar rims, brick courses)? Below this it turns to noise. */
  get fine(): boolean {
    return this.t >= 20;
  }

  /** Very small drawings (far zoom, icons of great works): main shapes only. */
  get tiny(): boolean {
    return this.t < 9;
  }

  /** Tile units to whole pixels. */
  private r(v: number): number {
    return Math.round(v * this.t);
  }

  /** Half a pixel for odd line widths, so that a stroke fills whole pixels. */
  private get o(): number {
    return (this.lw % 2) / 2;
  }

  private ink(colour: string, width = 1): void {
    this.c.lineWidth = Math.max(1, this.lw * width);
    this.c.strokeStyle = colour;
  }

  /** Filled rectangle without an outline. */
  flat(x: number, y: number, w: number, h: number, fill: string): void {
    const x0 = this.r(x);
    const y0 = this.r(y);
    this.c.fillStyle = fill;
    this.c.fillRect(x0, y0, Math.max(1, this.r(x + w) - x0), Math.max(1, this.r(y + h) - y0));
  }

  /** Outline of a rectangle. */
  frame(x: number, y: number, w: number, h: number, ink: string = PAL.ink): void {
    const x0 = this.r(x);
    const y0 = this.r(y);
    this.ink(ink);
    this.c.strokeRect(
      x0 + this.o,
      y0 + this.o,
      Math.max(1, this.r(x + w) - x0),
      Math.max(1, this.r(y + h) - y0),
    );
  }

  /** Outlined rectangle. */
  rect(x: number, y: number, w: number, h: number, fill: string, ink: string = PAL.ink): void {
    this.flat(x, y, w, h, fill);
    this.frame(x, y, w, h, ink);
  }

  private trace(pts: readonly number[], snap: number): void {
    const c = this.c;
    c.beginPath();
    c.moveTo(this.r(pts[0] ?? 0) + snap, this.r(pts[1] ?? 0) + snap);
    for (let i = 2; i + 1 < pts.length; i += 2) {
      c.lineTo(this.r(pts[i] ?? 0) + snap, this.r(pts[i + 1] ?? 0) + snap);
    }
  }

  /** Outlined polygon from a flat list of x, y pairs. */
  poly(pts: readonly number[], fill: string, ink: string = PAL.ink): void {
    this.trace(pts, this.o);
    this.c.closePath();
    this.c.fillStyle = fill;
    this.c.fill();
    this.ink(ink);
    this.c.stroke();
  }

  /** Filled polygon without an outline. */
  flatPoly(pts: readonly number[], fill: string): void {
    this.trace(pts, 0);
    this.c.closePath();
    this.c.fillStyle = fill;
    this.c.fill();
  }

  /** Open line through the points. */
  path(pts: readonly number[], colour: string = PAL.ink, width = 1): void {
    this.trace(pts, this.o);
    this.ink(colour, width);
    this.c.stroke();
  }

  line(x1: number, y1: number, x2: number, y2: number, colour: string = PAL.ink, width = 1): void {
    this.path([x1, y1, x2, y2], colour, width);
  }

  /** A sagging or bending line (ropes, horns, a bent pole). */
  bend(
    x1: number,
    y1: number,
    cx: number,
    cy: number,
    x2: number,
    y2: number,
    colour: string = PAL.ink,
    width = 1,
  ): void {
    const { c, t } = this;
    c.beginPath();
    c.moveTo(x1 * t, y1 * t);
    c.quadraticCurveTo(cx * t, cy * t, x2 * t, y2 * t);
    this.ink(colour, width);
    c.stroke();
  }

  /** Fill and outline a path that the caller has just traced on the context (free shapes such as hulls). */
  paint(fill: string, ink: string = PAL.ink): void {
    this.c.fillStyle = fill;
    this.c.fill();
    this.ink(ink);
    this.c.stroke();
  }

  /** Outlined ellipse. */
  oval(cx: number, cy: number, rx: number, ry: number, fill: string, ink: string = PAL.ink): void {
    this.blob(cx, cy, rx, ry, fill);
    this.ink(ink);
    this.c.stroke();
  }

  /** Ellipse without an outline. */
  blob(cx: number, cy: number, rx: number, ry: number, fill: string): void {
    const { c, t } = this;
    c.beginPath();
    c.ellipse(cx * t, cy * t, Math.max(0.5, rx * t), Math.max(0.5, ry * t), 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }

  /**
   * A shape with a rounded top and a flat base (silos, vault ends, stelae, tents): the base runs from
   * x - half to x + half at `base`, the sides stand `side` high and the crown rises to `base - h`.
   */
  crown(
    x: number,
    base: number,
    half: number,
    h: number,
    side: number,
    fill: string,
    ink: string = PAL.ink,
  ): void {
    const { c, t } = this;
    const shoulder = (base - side) * t;
    // A cubic with both handles at one height peaks three quarters of the way up to them.
    const handle = shoulder - ((h - side) * t) / 0.75;
    c.beginPath();
    c.moveTo((x - half) * t, base * t);
    c.lineTo((x - half) * t, shoulder);
    c.bezierCurveTo((x - half) * t, handle, (x + half) * t, handle, (x + half) * t, shoulder);
    c.lineTo((x + half) * t, base * t);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    this.ink(ink);
    c.stroke();
  }

  /** Cast shadow of a standing box, short and flat, to the south-east. */
  shadow(x: number, y: number, w: number, d: number, h: number): void {
    const sx = Math.min(0.22, 0.1 + h * 0.16);
    const sy = sx * 0.55;
    this.flatPoly(
      [x + w, y, x + w + sx, y + sy, x + w + sx, y + d + sy, x + sx, y + d + sy, x, y + d, x + w, y + d],
      PAL.shade,
    );
  }

  /** Remember a structural solid, and the biggest of them for the damage look. */
  private note(x: number, y: number, w: number, d: number, h: number, stone: boolean): void {
    const m = { x, y, w, d, h, stone };
    this.masses.push(m);
    if (!this.mass || w * h > this.mass.w * this.mass.h) this.mass = m;
  }

  /**
   * A standing box: its top, moved up the screen by its height, and its south face below. Loose things
   * that are not part of the structure (cut blocks, benches, crates) pass `structural` false, so that a
   * building site does not raise them as walls.
   */
  block(
    x: number,
    y: number,
    w: number,
    d: number,
    h: number,
    top: string,
    face: string,
    shadow = true,
    structural = true,
  ): void {
    if (shadow) this.shadow(x, y, w, d, h);
    this.rect(x, y + d - h, w, h, face);
    this.rect(x, y - h, w, d, top);
    if (structural) this.note(x, y, w, d, h, top === PAL.limestone);
  }

  /** Flat-roofed walls in a building material: parapet rim, roof floor, shaded eave. */
  walls(x: number, y: number, w: number, d: number, h: number, wall: Wall, shadow = true): void {
    const m = WALLS[wall];
    if (shadow) this.shadow(x, y, w, d, h);
    this.flat(x, y + d - h, w, h, m.face);
    if (this.t >= 14) this.flat(x, y + d - h, w, Math.min(0.06, h * 0.25), m.eave);
    this.frame(x, y + d - h, w, h);
    this.rect(x, y - h, w, d, m.top);
    const rim = Math.min(0.07, w * 0.14, d * 0.22);
    if (this.t >= 12 && d > rim * 3.5) {
      this.rect(x + rim, y - h + rim, w - 2 * rim, d - 2 * rim, m.floor, PAL.inkSoft);
    }
    this.note(x, y, w, d, h, wall === 'stone');
  }

  /**
   * Walls that lean inwards as they rise (pylons, mastabas, podiums): the face is a trapezoid and the
   * top is smaller than the base by `lean` on each side.
   */
  batter(
    x: number,
    y: number,
    w: number,
    d: number,
    h: number,
    lean: number,
    top: string,
    face: string,
    shadow = true,
  ): void {
    if (shadow) this.shadow(x, y, w, d, h);
    const ty = y + d - h;
    this.poly([x, y + d, x + lean, ty, x + w - lean, ty, x + w, y + d], face);
    this.rect(x + lean, y - h + lean, w - 2 * lean, d - lean, top);
    this.note(x, y, w, d, h, top === PAL.limestone);
  }

  /** A doorway on a south face: dark when open, a plank door when the place is idle. */
  door(x: number, base: number, w: number, h: number, open: boolean, jamb?: string): void {
    if (jamb) {
      const j = Math.max(0.025, w * 0.22);
      this.rect(x - j, base - h - j, w + 2 * j, h + j, jamb);
    }
    const shut = !open || !this.working;
    this.rect(x, base - h, w, h, shut ? PAL.wood : PAL.black);
    if (shut && this.fine) this.line(x + w / 2, base - h, x + w / 2, base, PAL.woodDark);
  }

  /** A small high window slit. */
  slit(x: number, y: number, w = 0.07, h = 0.05): void {
    if (this.t >= 14) this.flat(x, y, w, h, PAL.ink);
  }

  /** Faint horizontal courses on a face, to say "brick" or "block" without drawing each one. */
  courses(x: number, y: number, w: number, h: number, n: number, colour: string = PAL.inkSoft): void {
    if (!this.fine) return;
    this.c.globalAlpha = 0.35;
    for (let i = 1; i <= n; i++) {
      const yy = y + (h * i) / (n + 1);
      this.line(x, yy, x + w, yy, colour);
    }
    this.c.globalAlpha = 1;
  }

  /** The rhythm of recesses on a "palace facade" wall: n shaded niches across a face. */
  niches(x: number, y: number, w: number, h: number, n: number, colour: string): void {
    if (this.t < 12) return;
    const step = w / (n * 2 + 1);
    for (let i = 0; i < n; i++) {
      this.flat(x + step * (i * 2 + 1), y + h * 0.18, step, h * 0.82, colour);
    }
  }

  /** Run a drawing turned about a point (leaning poles, a shaft being raised). */
  turned(x: number, y: number, angle: number, draw: () => void): void {
    const { c, t } = this;
    c.save();
    c.translate(x * t, y * t);
    c.rotate(angle);
    c.translate(-x * t, -y * t);
    draw();
    c.restore();
  }

  /** Run a drawing at reduced strength (faint marks, distant smoke). */
  faint(alpha: number, draw: () => void): void {
    this.c.globalAlpha = alpha;
    draw();
    this.c.globalAlpha = 1;
  }
}
