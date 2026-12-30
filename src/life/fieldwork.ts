// SPDX-License-Identifier: GPL-3.0-or-later
//
// Work in the fields, side by side as it was done: reapers in a row before the standing corn with the stubble behind
// them, sheaves bound where it has fallen, women who glean there from the seventh age on; hoers abreast in the wet mud
// and the sower ahead of them. Between sowing and harvest the corn is left alone, and one only goes to see how it
// stands. (docs/research/life/work-steps.md 2; docs/research/visual/people-animals.md, "sowHoe", "reap", "sheaves".)
//
// The rules cut and sow by the day, tile after tile (src/core/farming.ts). The rows stand where the corn is painted,
// whose edges are bent and not those of the tiles, and go after it when a piece of it has fallen.
import { daysToRipe, isSowable } from '../core/farming';
import { type Plots, plotsOf } from '../core/plots';
import { Crop, CropStage, type MapState } from '../core/types';
import type { Being } from './being';
import { G } from './land';
import { type Ended, setsDown, takesUp, type Work } from './loads';
import { go, type Step, stay } from './steps';
import type { Town } from './town';

/** From this age on one reaps almost upright, and pulls flax hardly stooping; before it both were done bent. */
const UPRIGHT = 8;
/** Women are first seen gleaning in the seventh age, and pulling flax beside the men in the eighth. */
const GLEANING = 7;
/** Before this age nobody knows who did what in the fields; from it on no woman is shown at men's work there. */
const KNOWN = 3;
/** Sheaves are bound in these ages; before them nobody knows, and later the ears were cut short and put into baskets. */
const SHEAVES = { from: 3, to: 7 };
/** One plays the long pipe among the reapers: c. 2450 and 2330 BC. */
const PIPES = { from: 5, to: 6 };

/** Three to six stand in a row; so far apart, in tiles, the first of them in the middle. */
const REAPERS = [0, 0.27, -0.27, 0.54, -0.54];
const HOERS = [0, 0.36, -0.36];
/** So far before the edge of the corn one stands who cuts it, and who only looks at it. */
const ARM = 0.11;
const LOOKS = 0.24;
/** Two rows keep so far apart, in tiles. */
const APART = 2.4;
/** Tiles that one goes to join a row that has room, and so many more for everybody who is in it; and tiles to a new one of one's own. */
const JOINS = 12;
const COMPANY = 2.5;
const FAR = 34;
/** Days before the corn is ripe from which on one stands ready before it. */
const EARLY = 14;
/** Days for which ears are picked up behind the reapers, and for which the cut corn is taken in. [guess] */
const GLEANED = 10;
const LIES = 20;
/** Of what waits the rules take about this share within the next eight seconds: a row does not begin there. */
const SOON = 0.45;
/** Seconds between two looks at the fields. */
const AGAIN = 1.5;
/** The hoers go forward together: a step of so many tiles after so many seconds. */
const STRIDE = { far: 0.2, seconds: 7.6 };
/** Seconds after which a place in a row is given up by whoever does not come back to it. */
const KEPT = 45;

/** The sides of a tile: the way from it to its neighbour. */
const SIDES = [
  { dx: 1, dy: 0, face: Math.PI },
  { dx: 0, dy: 1, face: -Math.PI / 2 },
  { dx: -1, dy: 0, face: 0 },
  { dx: 0, dy: -1, face: Math.PI / 2 },
];

/** Ground on which one stands to work at the corn before one. */
const FOOTING: ReadonlySet<number> = new Set([
  G.Grass,
  G.Bare,
  G.Stubble,
  G.Road,
  G.Sand,
  G.Dike,
  G.Shelf,
  G.Parched,
]);

/** A side of a tile with corn, seen from the free ground before it: the number of the tile, four times over, and the side. */
type Side = number;

type Sort = 'reap' | 'pull' | 'hoe';

/** A few who work side by side, and what they have before them. */
interface Row {
  readonly sort: Sort;
  /** The middle of the row, and the way they all face. */
  readonly x: number;
  readonly y: number;
  readonly face: number;
  readonly since: number;
  /** Who stands where, and up to which second the place is kept. */
  readonly folk: ({ me: Being; until: number } | undefined)[];
}

/** A place in a row, or by oneself, and the tile whose corn is before it. */
interface Seat {
  readonly x: number;
  readonly y: number;
  readonly face: number;
  readonly tile: number;
}

export class Fields {
  private map: MapState | null = null;
  private plots: Plots | null = null;
  private looked = Number.NEGATIVE_INFINITY;
  /** In the order in which the rules go: corn to cut, corn that grows, earth to hoe and to sow, and what has been cut. */
  private corn: Side[] = [];
  private green: Side[] = [];
  private soil: number[] = [];
  private cut: number[] = [];
  private ripe = false;
  private rows: Row[] = [];
  /** Up to which second somebody plays the pipe somewhere. */
  private piped = Number.NEGATIVE_INFINITY;

  constructor(private readonly town: Town) {}

  /** Whether corn is ripe or has just been cut. */
  get harvest(): boolean {
    this.look();
    return this.ripe || this.cut.length > 0;
  }

  /** What somebody does in the fields for as long as `on` says. */
  *work(me: Being, on: () => boolean): Work {
    const { age } = this.town;
    const woman = me.role === 'woman' && age >= KNOWN;
    let did = false;
    while (on()) {
      this.look();
      let ended: Ended = 'nothing';
      if (!woman || age >= UPRIGHT) ended = yield* this.reaps(me, on, woman);
      if (ended === 'nothing' && woman && age >= GLEANING) ended = yield* this.gleans(me, on);
      if (ended === 'nothing' && !woman) ended = yield* this.takesIn(me, on);
      if (ended === 'nothing' && !woman) ended = yield* this.sows(me, on);
      if (ended === 'nothing' && !woman) ended = yield* this.tends(me);
      if (ended === 'cutOff') return ended;
      if (ended === 'nothing') return did ? 'done' : ended;
      did = true;
    }
    return 'done';
  }

  // ---------------------------------------------------------------- what there is to do

  private look(): void {
    const { town } = this;
    const { map, missionId } = town.state;
    if (this.map === map && town.seconds - this.looked < AGAIN) return;
    if (this.map !== map) {
      this.map = map;
      this.plots = plotsOf(map, missionId);
      this.rows = [];
    }
    this.looked = town.seconds;
    this.corn = [];
    this.green = [];
    this.soil = [];
    this.cut = [];
    this.ripe = false;
    const { crop, cropStage, cropAge } = map;
    const { order } = this.plots as Plots;
    for (let k = 0; k < order.length; k++) {
      const i = order[k];
      if (crop[i] === Crop.None) continue;
      const stage = cropStage[i];
      if (stage === CropStage.Stubble) {
        if (cropAge[i] <= LIES) this.cut.push(i);
      } else if (this.isToCut(i)) {
        if (stage === CropStage.Ripe) this.ripe = true;
        this.sidesOf(i, this.corn);
      } else if (stage === CropStage.Growing) this.sidesOf(i, this.green);
      else if (this.isSoil(i)) this.soil.push(i);
    }
    this.rows = this.rows.filter((row) => this.held(row) > 0);
  }

  /** Corn that is ripe, or will be in some days. */
  private isToCut(i: number): boolean {
    const { crop, cropStage, cropAge } = this.map as MapState;
    const stage = cropStage[i];
    return (
      stage === CropStage.Ripe || (stage === CropStage.Growing && cropAge[i] >= daysToRipe(crop[i]) - EARLY)
    );
  }

  /** Wet earth that waits for the seed, or has just got it. */
  private isSoil(i: number): boolean {
    const map = this.map as MapState;
    return (
      map.crop[i] !== Crop.None &&
      this.town.land.soon[i] < 0.02 &&
      (map.cropStage[i] === CropStage.Sown || isSowable(map, i, this.town.day))
    );
  }

  private sidesOf(i: number, into: Side[]): void {
    const { w, h, ground, soon } = this.town.land;
    const x = i % w;
    const y = (i - x) / w;
    for (let side = 0; side < 4; side++) {
      const nx = x + SIDES[side].dx;
      const ny = y + SIDES[side].dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (FOOTING.has(ground[j]) && soon[j] < 0.02) into.push(i * 4 + side);
    }
  }

  // ---------------------------------------------------------------- rows

  /** How many of a row are still there. */
  private held(row: Row): number {
    let n = 0;
    for (let k = 0; k < row.folk.length; k++) {
      const one = row.folk[k];
      if (!one) continue;
      if (one.me.gone || one.me.leaving || one.until < this.town.seconds) row.folk[k] = undefined;
      else n++;
    }
    return n;
  }

  /** How many others of a row are there already and at work. */
  private atIt(row: Row, me: Being): number {
    let n = 0;
    for (const one of row.folk)
      if (one && one.me !== me && one.me.step?.do === 'stay' && one.me.step.why === row.sort) n++;
    return n;
  }

  private keeps(row: Row, nth: number, me: Being, seconds = 0): void {
    row.folk[nth] = { me, until: this.town.seconds + seconds + KEPT };
  }

  private leaves(row: Row, me: Being): void {
    for (let k = 0; k < row.folk.length; k++) if (row.folk[k]?.me === me) row.folk[k] = undefined;
  }

  /** A place in a row of a sort that has room: rather with some others than a little nearer by. */
  private joins(me: Being, sorts: readonly Sort[]): { row: Row; nth: number; seat: Seat } | null {
    const near = this.rows
      .filter((row) => sorts.includes(row.sort))
      .map((row) => ({ row, far: me.distanceTo(row.x, row.y) - this.held(row) * COMPANY }))
      .filter(({ far }) => far < JOINS)
      .sort((a, b) => a.far - b.far);
    for (const { row } of near) {
      const found = this.placeIn(row, me);
      if (found) return { row, ...found };
    }
    return null;
  }

  private placeIn(row: Row, me: Being): { nth: number; seat: Seat } | null {
    this.held(row);
    const places = row.sort === 'hoe' ? HOERS : REAPERS;
    for (let nth = 0; nth < places.length; nth++) {
      if (row.folk[nth]) continue;
      const seat = row.sort === 'hoe' ? this.hoersPlace(row, nth) : this.reapersPlace(row, nth);
      if (seat && this.hasRoom(me, seat)) return { nth, seat };
    }
    return null;
  }

  private hasRoom(me: Being, { x, y }: Seat): boolean {
    return !this.town.taken(x, y, me.room + 0.04, me) && this.town.reaches(me, x, y);
  }

  /** The nearest place where a new row can begin: not beside another, nor where the corn will be gone before one is there. */
  private begins(me: Being, sorts: readonly Sort[]): { row: Row; nth: number; seat: Seat } | null {
    const { w } = this.town.land;
    const { crop } = this.map as MapState;
    const hoes = sorts.includes('hoe');
    const list = hoes ? this.soil : this.corn;
    const tried = new Set<number>();
    for (let tries = 0; tries < 5; tries++) {
      let best = -1;
      let least = FAR;
      for (let k = 0; k < list.length; k++) {
        const i = hoes ? list[k] : list[k] >> 2;
        if (!hoes && !sorts.includes(crop[i] === Crop.Flax ? 'pull' : 'reap')) continue;
        const x = (i % w) + 0.5;
        const y = Math.floor(i / w) + 0.5;
        let d = Math.abs(x - me.x) + Math.abs(y - me.y);
        if (k < list.length * SOON) d += 9;
        if (d >= least || tried.has(list[k]) || this.isBeside(x, y)) continue;
        least = d;
        best = list[k];
      }
      if (best < 0) return null;
      tried.add(best);
      const row = hoes ? this.hoersRow(best) : this.reapersRow(best);
      const found = row && this.placeIn(row, me);
      if (!row || !found) continue;
      this.rows.push(row);
      return { row, ...found };
    }
    return null;
  }

  private isBeside(x: number, y: number): boolean {
    for (const row of this.rows) if (Math.abs(row.x - x) < APART && Math.abs(row.y - y) < APART) return true;
    return false;
  }

  private newRow(sort: Sort, x: number, y: number, face: number): Row {
    return { sort, x, y, face, since: this.town.seconds, folk: [] };
  }

  // ---------------------------------------------------------------- reaping and pulling

  /** The row before a side of a tile. */
  private reapersRow(side: Side): Row {
    const i = side >> 2;
    const { dx, dy, face } = SIDES[side & 3];
    const { w } = this.town.land;
    const x = (i % w) + 0.5 + dx / 2;
    const y = Math.floor(i / w) + 0.5 + dy / 2;
    return this.newRow((this.map as MapState).crop[i] === Crop.Flax ? 'pull' : 'reap', x, y, face);
  }

  private reapersPlace(row: Row, nth: number): Seat | null {
    const off = REAPERS[nth];
    const x = row.x - Math.sin(row.face) * off;
    const y = row.y + Math.cos(row.face) * off;
    return this.before(x, y, row.face, ARM, (i) => this.isFor(row.sort, i));
  }

  private isFor(sort: Sort, i: number): boolean {
    return this.isToCut(i) && ((this.map as MapState).crop[i] === Crop.Flax) === (sort === 'pull');
  }

  /**
   * Where one stands before what is painted there, `arm` tiles from its edge. Looked for along a line from half a tile
   * before a point to a little beyond it; null where nothing stands, or there is no ground for the feet.
   */
  private before(
    x: number,
    y: number,
    face: number,
    arm: number,
    is: (tile: number) => boolean,
    from = -0.6,
    to = 0.6,
  ): Seat | null {
    const { land } = this.town;
    const c = Math.cos(face);
    const s = Math.sin(face);
    const at = (d: number): number => land.fieldAt(x + c * d, y + s * d);
    for (let d = from; d <= to; d += 0.04) {
      const tile = at(d);
      if (tile < 0 || !is(tile)) continue;
      // Not a mere corner of it: a little farther in it stands too.
      const deeper = at(d + 0.12);
      if (deeper < 0 || !is(deeper)) continue;
      const sx = x + c * (d - arm);
      const sy = y + s * (d - arm);
      return d > from && this.isFooting(sx, sy) ? { x: sx, y: sy, face, tile } : null;
    }
    return null;
  }

  private isFooting(x: number, y: number): boolean {
    const { land, ways } = this.town;
    if (!FOOTING.has(land.groundAt(x, y)) || !this.town.dry(x, y) || !ways.open('person', x, y)) return false;
    const tile = land.fieldAt(x, y);
    if (tile < 0) return true;
    const stage = (this.map as MapState).cropStage[tile];
    return stage === CropStage.Stubble || stage === CropStage.Empty;
  }

  /** Women pull flax only. */
  private *reaps(me: Being, on: () => boolean, woman: boolean): Work {
    const sorts: readonly Sort[] = woman ? ['pull'] : ['reap', 'pull'];
    const found = this.joins(me, sorts) ?? this.begins(me, sorts);
    if (!found) return 'nothing';
    const { row, nth } = found;
    const { age } = this.town;
    const up = age >= UPRIGHT ? '-up' : '';
    const act = row.sort === 'reap' ? `reap${up}` : `pluck${up}`;
    this.keeps(row, nth, me, 40);
    me.hold(row.sort === 'reap' ? 'sickle' : '');
    if (!(yield go(found.seat, 'field', { near: 0.03 }))) {
      this.leaves(row, me);
      return 'cutOff';
    }
    if (yield* this.plays(me, row, nth, on)) return 'done';
    let { seat } = found;
    while (on()) {
      const { tile } = seat;
      this.keeps(row, nth, me);
      yield stay(act, me.dice.between(7, 13), row.sort, {
        face: seat.face,
        until: () => !this.isFor(row.sort, tile),
      });
      if (this.isFor(row.sort, tile)) continue;
      // It has fallen: after it, as long as there is more of it before them.
      const next = this.before(me.x, me.y, seat.face, ARM, (i) => this.isFor(row.sort, i), 0, 1.7);
      if (!next || this.town.taken(next.x, next.y, me.room, me)) break;
      seat = next;
      yield go(seat, row.sort, { pace: 0.6, near: 0.03 });
    }
    this.leaves(row, me);
    return 'done';
  }

  /** One of a row plays for the others: he stands behind them with the long pipe. */
  private *plays(me: Being, row: Row, nth: number, on: () => boolean): Generator<Step, boolean, boolean> {
    const { age } = this.town;
    if (row.sort !== 'reap' || age < PIPES.from || age > PIPES.to || this.atIt(row, me) < 3) return false;
    // One is enough for all the fields.
    if (this.piped > this.town.seconds) return false;
    const x = row.x - Math.cos(row.face) * 0.62;
    const y = row.y - Math.sin(row.face) * 0.62;
    if (!this.isFooting(x, y) || this.town.taken(x, y, me.room + 0.05, me)) return false;
    this.piped = this.town.seconds + 30;
    me.hold('pipe');
    yield go({ x, y, face: row.face }, 'reap', { near: 0.05 });
    const listened = (): boolean => this.atIt(row, me) >= 2;
    while (on() && listened()) {
      this.keeps(row, nth, me);
      this.piped = this.town.seconds + 30;
      yield stay('flute', me.dice.between(8, 14), 'reap', { face: row.face, until: () => !listened() });
    }
    me.hold('');
    this.leaves(row, me);
    return true;
  }

  // ---------------------------------------------------------------- behind the reapers

  /** Where something lies that has been cut within so many days, not far off; null when nothing does. */
  private fallen(me: Being, days: number, is: (tile: number) => boolean): Seat | null {
    const { w } = this.town.land;
    const { cropAge } = this.map as MapState;
    let best: Seat | null = null;
    let least = FAR;
    // A few of them, drawn by chance: so not all go to the same.
    for (let k = 0; k < 24 && this.cut.length > 0; k++) {
      const tile = me.dice.pick(this.cut);
      if (cropAge[tile] > days || !is(tile)) continue;
      const x = (tile % w) + me.dice.between(0.15, 0.85);
      const y = Math.floor(tile / w) + me.dice.between(0.15, 0.85);
      const d = me.distanceTo(x, y);
      if (d >= least || this.town.land.fieldAt(x, y) !== tile || !this.isFooting(x, y)) continue;
      const seat = { x, y, face: me.dice.between(-Math.PI, Math.PI), tile };
      if (!this.hasRoom(me, seat)) continue;
      least = d;
      best = seat;
    }
    return best;
  }

  private readonly isGrain = (tile: number): boolean => (this.map as MapState).crop[tile] === Crop.Grain;

  /** Picks up ears, a step, a few more, and on. */
  private *gleans(me: Being, on: () => boolean): Work {
    let seat: Seat | null = this.fallen(me, GLEANED, this.isGrain);
    if (!seat) return 'nothing';
    me.hold('armbasket');
    if (!(yield go(seat, 'field', { near: 0.1 }))) return 'cutOff';
    const { cropAge } = this.map as MapState;
    for (let k = 0; k < 6 && seat && on(); k++) {
      const { face, tile }: Seat = seat;
      yield stay('glean', me.dice.between(5, 9), 'glean', { face, until: () => cropAge[tile] > GLEANED });
      const turn: number = face + me.dice.between(-0.6, 0.6);
      const x = me.x + Math.cos(turn) * 0.3;
      const y = me.y + Math.sin(turn) * 0.3;
      const next = this.town.land.fieldAt(x, y);
      seat = null;
      if (next < 0 || !this.cut.includes(next) || cropAge[next] > GLEANED || !this.isGrain(next)) break;
      seat = { x, y, face: turn, tile: next };
      if (!this.isFooting(x, y) || !this.hasRoom(me, seat)) break;
      yield go(seat, 'glean', { pace: 0.5 });
    }
    return 'done';
  }

  /** Binds what has fallen into a sheaf, or fills a basket with the ears, and takes it to the edge of the field. */
  private *takesIn(me: Being, on: () => boolean): Work {
    const seat = this.fallen(me, LIES, () => true);
    if (!seat) return 'nothing';
    const { town } = this;
    const binds = !this.isGrain(seat.tile) || (town.age >= SHEAVES.from && town.age <= SHEAVES.to);
    if (!(yield go(seat, 'field', { near: 0.1 }))) return 'cutOff';
    me.hold(binds ? 'sheaf' : '');
    if (binds) yield stay('bind', me.dice.between(7, 13), 'bind');
    me.hold('');
    if (!on()) return 'done';
    yield* takesUp(me, binds ? 'sheaf' : 'grain', binds ? 'shoulder' : 'hands', 'bind');
    const edge = town.places.near('road', me.x, me.y, me.dice, {
      reach: 8,
      by: 'person',
      room: 0.12,
      roam: 0.2,
    });
    if (edge) yield go(edge, 'carry', { near: 0.2 });
    yield* setsDown(me, 'bind');
    return 'done';
  }

  // ---------------------------------------------------------------- sowing

  /** A row of hoers on a tile, looking along the plot to where more of it lies before them. */
  private hoersRow(i: number): Row | null {
    const { w } = this.town.land;
    const x = i % w;
    const y = (i - x) / w;
    let face = 0;
    let most = 0;
    for (let side = 0; side < 4; side++) {
      const { dx, dy } = SIDES[side];
      let far = 0;
      while (far < 8 && this.isSamePlot(i, x + dx * (far + 1), y + dy * (far + 1))) far++;
      if (far <= most) continue;
      most = far;
      face = Math.atan2(dy, dx);
    }
    return most >= 1 ? this.newRow('hoe', x + 0.5, y + 0.5, face) : null;
  }

  private isSamePlot(i: number, x: number, y: number): boolean {
    const j = this.town.land.tile(x, y);
    const { of } = this.plots as Plots;
    return j >= 0 && of[j] === of[i] && this.isSoil(j);
  }

  /** How far a row of hoers has come. */
  private readonly steps = (row: Row): number => Math.floor((this.town.seconds - row.since) / STRIDE.seconds);

  private hoersPlace(row: Row, nth: number, on = 0): Seat | null {
    const far = this.steps(row) * STRIDE.far + on;
    const off = HOERS[nth];
    const x = row.x + Math.cos(row.face) * far - Math.sin(row.face) * off;
    const y = row.y + Math.sin(row.face) * far + Math.cos(row.face) * off;
    const tile = this.town.land.fieldAt(x, y);
    return tile >= 0 && this.isSoil(tile) && this.town.dry(x, y) ? { x, y, face: row.face, tile } : null;
  }

  /** The first of a row sows, if there is still something to sow; the others hoe behind him. */
  private *sows(me: Being, on: () => boolean): Work {
    const found = this.joins(me, ['hoe']) ?? this.begins(me, ['hoe']);
    if (!found) return 'nothing';
    const { row, nth } = found;
    this.keeps(row, nth, me, 40);
    if (nth === 0) return yield* this.walksTheSeed(me, row, on);
    me.hold('hoe');
    me.bearing = 'tool';
    const there: boolean = yield go(found.seat, 'field', { near: 0.05 });
    me.bearing = '';
    if (!there) {
      this.leaves(row, me);
      return 'cutOff';
    }
    while (on()) {
      this.keeps(row, nth, me);
      const next = this.steps(row) + 1;
      const late = me.dice.roll() * 0.7;
      yield stay('hoe', STRIDE.seconds + 1, 'hoe', {
        face: row.face,
        until: () => this.town.seconds > row.since + next * STRIDE.seconds + late,
      });
      const seat = this.hoersPlace(row, nth);
      if (!seat) break;
      yield go(seat, 'hoe', { pace: 0.5, near: 0.03 });
    }
    this.leaves(row, me);
    return 'done';
  }

  /** Up and down before the hoers, and at every second step a throw. */
  private *walksTheSeed(me: Being, row: Row, on: () => boolean): Work {
    me.hold('seedbag');
    const c = Math.cos(row.face);
    const s = Math.sin(row.face);
    const soilAt = (far: number, off: number): boolean => {
      const tile = this.town.land.fieldAt(row.x + c * far - s * off, row.y + s * far + c * off);
      return tile >= 0 && this.isSoil(tile);
    };
    const to = (far: number, off: number) => ({
      x: row.x + c * far - s * off,
      y: row.y + s * far + c * off,
    });
    let did = false;
    for (let lane = 0; on(); lane++) {
      this.keeps(row, 0, me, 20);
      const off = [0, 0.42, -0.42][lane % 3];
      const near = this.steps(row) * STRIDE.far + 0.6;
      let far = near;
      while (far < near + 5 && soilAt(far + 0.4, off)) far += 0.4;
      if (far < near + 0.8) break;
      if (!(yield go(to(near, off), did ? 'sow' : 'field', { near: 0.08, gait: did ? 'sow' : '' }))) {
        this.leaves(row, me);
        return 'cutOff';
      }
      did = true;
      yield go(to(far, off), 'sow', { near: 0.08, gait: 'sow', pace: 0.8 });
      yield go(to(far, off + 0.2), 'sow', { near: 0.08, gait: 'sow', pace: 0.8 });
    }
    this.leaves(row, me);
    return did ? 'done' : 'nothing';
  }

  // ---------------------------------------------------------------- between sowing and harvest

  /** Goes along the fields, stops, and looks how the corn stands. */
  private *tends(me: Being): Work {
    let best: Seat | null = null;
    let least = FAR;
    for (let k = 0; k < 14 && this.green.length > 0; k++) {
      const side = me.dice.pick(this.green);
      const row = this.reapersRow(side);
      const d = me.distanceTo(row.x, row.y);
      if (d >= least || d < 1.5) continue;
      const seat = this.before(row.x, row.y, row.face, LOOKS, (i) => this.isGreen(i), -0.7);
      if (!seat || !this.hasRoom(me, seat)) continue;
      least = d;
      best = seat;
    }
    if (!best) return 'nothing';
    if (!(yield go(best, me.why === 'tend' ? 'tend' : 'field', { near: 0.1 }))) return 'cutOff';
    const { face } = best;
    yield stay('stand', me.dice.between(3, 6), 'tend', { face });
    yield stay(me.dice.pick(['shade', 'squat', 'stand']), me.dice.between(5, 10), 'tend', { face });
    return 'done';
  }

  private isGreen(i: number): boolean {
    return (this.map as MapState).cropStage[i] === CropStage.Growing;
  }
}

const FIELDS = new WeakMap<Town, Fields>();

/** The fields of a town, as those see them who work there. */
export function fieldsOf(town: Town): Fields {
  let fields = FIELDS.get(town);
  if (!fields) {
    fields = new Fields(town);
    FIELDS.set(town, fields);
  }
  return fields;
}
