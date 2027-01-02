// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ways over a small piece of the bank beside a boat: from a point on her rail to whatever can be reached from there,
// round trunks, walls and whoever lies there already. The great net of the town's ways knows neither her nor the water
// in which one wades from her side; and here everything is nearer together than a tile.
interface At {
  readonly x: number;
  readonly y: number;
}

/** The side of a cell in tiles; and as many cells as that are looked at to each side of the point at which the ways begin. */
export const CELL = 0.12;
const HALF = 30;
const SIDE = 2 * HALF + 1;
/** The eight steps from cell to cell, with their length in fifths of a cell; those from corner to corner last. */
const STEPS = [
  [1, 0, 5],
  [-1, 0, 5],
  [0, 1, 5],
  [0, -1, 5],
  [1, 1, 7],
  [1, -1, 7],
  [-1, 1, 7],
  [-1, -1, 7],
] as const;
const FIFTH = CELL / 5;

/** How somebody gets over a point: not at all, on his feet, or swimming. */
export type Goes = 'barred' | 'walks' | 'swims';
/** What is known of a cell. */
const [UNKNOWN, FREE, WET, BARRED] = [0, 1, 2, 3];
const KNOWN: Readonly<Record<Goes, number>> = { walks: FREE, swims: WET, barred: BARRED };
/** Whoever has something with him swims no farther than so many cells, and walks a longer way sooner than that. */
const SWIMS = 5;
const TOIL = 3;

export class Bank {
  private readonly known = new Uint8Array(SIDE * SIDE).fill(UNKNOWN);
  /** For each cell the length of the shortest way there, in fifths of a cell, and the cell before it on that way. */
  private readonly far = new Uint16Array(SIDE * SIDE).fill(0xffff);
  private readonly before = new Int16Array(SIDE * SIDE).fill(-1);
  /** Over so many cells of that way he swims. */
  private readonly swum = new Uint8Array(SIDE * SIDE);

  constructor(
    private readonly from: At,
    private readonly goes: (at: At) => Goes,
  ) {
    this.known[HALF * SIDE + HALF] = FREE;
  }

  private at(cell: number): At {
    const { x, y } = this.from;
    return { x: x + ((cell % SIDE) - HALF) * CELL, y: y + (Math.floor(cell / SIDE) - HALF) * CELL };
  }

  private look(i: number, j: number): number {
    if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) return BARRED;
    const cell = j * SIDE + i;
    if (this.known[cell] === UNKNOWN) this.known[cell] = KNOWN[this.goes(this.at(cell))];
    return this.known[cell] as number;
  }

  /**
   * Goes from cell to cell, the nearest first, and tells of each how far it is from the beginning, until it is told that
   * this is enough.
   */
  spreads(isEnough: (at: At, far: number) => boolean): void {
    const { far, before, swum } = this;
    const start = HALF * SIDE + HALF;
    const rings: number[][] = [[start]];
    far[start] = 0;
    for (let ring = 0; ring < rings.length; ring++)
      for (const cell of rings[ring] ?? []) {
        // A shorter way there has been found meanwhile.
        if (far[cell] !== ring) continue;
        if (isEnough(this.at(cell), ring * FIFTH)) return;
        const [i, j] = [cell % SIDE, Math.floor(cell / SIDE)];
        for (const [di, dj, long] of STEPS) {
          const look = this.look(i + di, j + dj);
          const swims = (swum[cell] as number) + (look === WET ? 1 : 0);
          if (look === BARRED || swims > SWIMS) continue;
          // Nobody cuts a corner.
          if (long > 5 && (this.look(i + di, j) === BARRED || this.look(i, j + dj) === BARRED)) continue;
          const next = cell + dj * SIDE + di;
          const there = ring + (look === WET ? long * TOIL : long);
          if (there >= (far[next] as number)) continue;
          far[next] = there;
          before[next] = cell;
          swum[next] = swims;
          while (rings.length <= there) rings.push([]);
          rings[there]?.push(next);
        }
      }
  }

  /** The bends of the way to a cell that has been reached, and that point itself as the last; none if it has not. */
  wayTo({ x, y }: At): At[] {
    const [i, j] = [x - this.from.x, y - this.from.y].map((d) => Math.round(d / CELL) + HALF) as [
      number,
      number,
    ];
    if (i < 0 || j < 0 || i >= SIDE || j >= SIDE || this.far[j * SIDE + i] === 0xffff) return [];
    const cells: At[] = [];
    for (let cell = j * SIDE + i; cell >= 0; cell = this.before[cell] as number) cells.push(this.at(cell));
    cells.reverse();
    const way: At[] = [];
    // From each bend straight on to the farthest cell that is in sight from there.
    for (let k = 0; k < cells.length - 1; ) {
      let next = cells.length - 1;
      while (next > k + 1 && !this.sees(cells[k] as At, cells[next] as At)) next--;
      way.push(cells[next] as At);
      k = next;
    }
    return way;
  }

  private sees(a: At, b: At): boolean {
    const parts = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL / 2));
    for (let k = 1; k < parts; k++) {
      const [x, y] = [a.x + ((b.x - a.x) * k) / parts, a.y + ((b.y - a.y) * k) / parts];
      const [i, j] = [x - this.from.x, y - this.from.y].map((d) => Math.round(d / CELL) + HALF) as [
        number,
        number,
      ];
      if (this.look(i, j) !== FREE) return false;
    }
    return true;
  }
}
