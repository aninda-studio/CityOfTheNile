// SPDX-License-Identifier: GPL-3.0-or-later
//
// What lives in the water shows itself by signs, for from July to November the river is brown and nobody sees a
// fish in it: one slow ring where something rose; a warm pool pricked all over by small mouths; the gulp and the
// swirl of a catfish that takes air; small silver fish that spray out of the water because a perch is under them; a
// frog that goes in before somebody's feet. And on still water, early and late, the mullet leaps: a metre high and
// three or four metres on, and again, and again.
//
// From the cards, part 4 and "Rings on the water" of docs/research/life/small-life.md. How often: [guess].
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { G } from '../land';
import { scatter } from '../scatter';
import { leap, type Row, stay } from '../steps';
import { line } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import { type Hours, within } from './common';
import { from, inSeason, type Season, shareOf, visits } from './presence';

const m = (metres: number): number => metres / 4.6;

/** From so many device pixels to the tile on, a ring on the water is worth drawing. */
const SEEN_FROM = 20;
/** Points of the picture that are looked at in a second, for each tile in it; and never more than so many at once. */
const LOOKS = 0.02;
const MOST_LOOKS = 14;

/** The hours at which fish rise most, and those of the catfish. */
const RIM_OF_THE_DAY: readonly Hours[] = [
  [5, 8],
  [17, 19],
];
const NIGHT: readonly Hours[] = [[19, 5]];
/** Fry in the warm hollows that the flood fills. */
const FRY: Season = from(8, 1, 12, 15);
const FRY_HOURS: readonly Hours[] = [[8, 17]];
/** The great shoals of silverfish by the bank, common only in the south; and the perch that hunts there in winter. */
const SHOALS: Season = from(7, 25, 9, 15);
const SHOAL_HOURS: readonly Hours[] = [[7, 17]];
const PERCH: Season = from(11, 1, 2, 28);
const PERCH_HOURS: readonly Hours[] = [
  [6, 9],
  [16, 18],
];
/** In the cold months fish move less. */
const WINTER: Season = from(12, 1, 2, 28);
/** Frogs are about from February to November. */
const FROGS: Season = from(2, 1, 11, 30);
/** A frog goes in when somebody is so near; and it is some time before one sits there again. */
const FROG_SHY = m(2);
const FROG_BACK = [25, 70] as const;

/** A fish rises; small mouths prick a pool; a catfish takes air; small fish spray up before a big one. */
type Sign = 'ring' | 'fry' | 'gulp' | 'spray';

/** Nobody belongs to it: it only has the water in mind. */
class Waters extends Company {
  /** Where no frog sits at this moment, and until when. */
  private readonly left = new Map<number, number>();

  override muster(): void {}

  override *live(): Row {}

  override think(seconds: number): void {
    const { town, dice } = this;
    const n = Math.min(MOST_LOOKS, Math.floor(town.tilesInSight * LOOKS * seconds + dice.roll()));
    for (let k = 0; k < n; k++) {
      const { x, y, tile } = town.somewhereInSight(dice);
      if (tile < SEEN_FROM) return;
      const depth = town.land.depthAt(x, y);
      const sign = depth > 0.015 ? this.signAt(x, y, depth) : null;
      if (sign) this.show(sign, x, y);
    }
    if (n > 0) this.frogs();
  }

  private show(sign: Sign, x: number, y: number): void {
    if (sign === 'ring') ring(this.town, x, y, this.dice.between(m(0.45), m(0.95)), 0.55);
    else if (sign === 'fry') this.pinpricks(x, y);
    else if (sign === 'gulp') this.gulp(x, y);
    else this.spray(x, y);
  }

  /** What shows itself at a point of the water, if anything does: one after another has its chance. */
  private signAt(x: number, y: number, depth: number): Sign | null {
    const { town, clock, dice } = this;
    const { land, day, age } = town;
    const river = land.shore[land.tile(x, y)] === 0;
    const shallow = depth < m(1.2);
    const quiet = inSeason(day, [WINTER]) ? 0.5 : 1;
    let left = dice.roll() - (within(clock, RIM_OF_THE_DAY) ? 0.34 : 0.17) * quiet;
    if (left < 0) return 'ring';
    if (shallow) left -= within(clock, NIGHT) ? 0.16 : 0.03;
    if (left < 0) return 'gulp';
    if (!river)
      return shallow && inSeason(day, [FRY]) && within(clock, FRY_HOURS) && left < 0.3 ? 'fry' : null;
    if (depth > m(1.6)) return null;
    if (inSeason(day, [SHOALS]) && within(clock, SHOAL_HOURS)) left -= 0.07 * shareOf('silverfish', age);
    if (inSeason(day, [PERCH]) && within(clock, PERCH_HOURS)) left -= 0.05 * shareOf('perch', age);
    return left < 0 ? 'spray' : null;
  }

  /** The surface of a warm pool, pricked by the mouths of hundreds of small fish. */
  private pinpricks(x: number, y: number): void {
    const { town, dice } = this;
    for (let k = 8 + Math.floor(dice.roll() * 8); k > 0; k--) {
      const a = dice.roll() * Math.PI * 2;
      const r = 0.32 * Math.sqrt(dice.roll());
      ring(town, x + Math.cos(a) * r, y + Math.sin(a) * r, dice.between(0.022, 0.04), 0.5, dice.roll() * 2.2);
    }
  }

  /** A catfish comes up for air. */
  private gulp(x: number, y: number): void {
    const { town, dice } = this;
    town.traces.add('splash', x, y, dice.between(0.05, 0.08), 0, 0.45);
    ring(town, x, y, dice.between(m(0.7), m(1.1)), 0.85, 0.08);
  }

  /** Something big rushes from below, and the small ones burst out before it, a dozen at a time. */
  private spray(x: number, y: number): void {
    const { town, dice } = this;
    const heading = dice.between(-Math.PI, Math.PI);
    town.traces.add('splash', x, y, 0.13, heading, 0.7);
    ring(town, x, y, m(1.3), 0.9, 0.1);
    for (let k = 1 + Math.floor(dice.between(7, 13)); k > 0; k--) {
      const along = 0.08 + k * 0.045;
      const px = x + Math.cos(heading) * along + dice.between(-0.09, 0.09);
      const py = y + Math.sin(heading) * along + dice.between(-0.09, 0.09);
      if (town.land.depthAt(px, py) <= 0) continue;
      const later = k * 0.055 + dice.roll() * 0.1;
      town.traces.add('splash', px, py, dice.between(0.035, 0.06), heading, 0.9, later);
      ring(town, px, py, dice.between(0.04, 0.07), 0.45, later + 0.1);
    }
  }

  /** Before the feet of whoever walks along still water one frog after another goes in. */
  private frogs(): void {
    const { town, dice, left } = this;
    if (!inSeason(town.day, [FROGS])) return;
    const { land, seconds } = town;
    if (left.size > 200) for (const [tile, until] of left) if (until < seconds) left.delete(tile);
    for (const me of town.beings) {
      if (!me.seen || me.hidden || me.air || me.door || me.speed < 0.02 || me.length < 0.05) continue;
      if (land.depthAt(me.x, me.y) > 0) continue;
      const a = me.heading + dice.between(-2.2, 2.2);
      const edge = wetWithin(town, me.x, me.y, a, FROG_SHY);
      if (!edge) continue;
      const i = land.tile(edge.x, edge.y);
      // In the current of the river sits none.
      const still = i >= 0 && (land.shore[i] > 0 || land.ground[i] === G.Marsh);
      if (!still || (left.get(i) ?? 0) > seconds) continue;
      left.set(i, seconds + dice.between(FROG_BACK[0], FROG_BACK[1]));
      if (dice.chance(0.35)) continue;
      town.traces.add('splash', edge.x, edge.y, dice.between(0.03, 0.045), a, 0.8);
      ring(town, edge.x, edge.y, dice.between(0.07, 0.12), 0.7, 0.06);
    }
  }
}

function ring(town: Town, x: number, y: number, size: number, strength: number, later = 0): void {
  if (town.land.depthAt(x, y) > 0) town.traces.add('ring', x, y, size, 0, strength, later);
}

/** The first wet point in a direction, a little way in from the edge. */
function wetWithin(
  town: Town,
  x: number,
  y: number,
  a: number,
  far: number,
): { x: number; y: number } | null {
  for (let r = 0.08; r <= far; r += 0.06) {
    const at = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
    if (town.land.depthAt(at.x, at.y) > 0.01) {
      const more = { x: x + Math.cos(a) * (r + 0.05), y: y + Math.sin(a) * (r + 0.05) };
      return town.land.depthAt(more.x, more.y) > 0.01 ? more : at;
    }
  }
  return null;
}

// ---------------------------------------------------------------- the mullet

/**
 * It leaps on calm, stale water, and much less when the wind goes beyond some 2.8 m/s. The weather's wind is that of
 * the afternoon, 7 m/s for 1; at dawn and at dusk it blows about half as hard.
 */
const CALM = 0.8;
const HIGH = m(1);
const FAR = [m(3), m(4)] as const;
/** So deep the water has to be where it comes down. */
const DEEP = m(0.45);

export class Shoal extends Company {
  place: { x: number; y: number } | null = null;
  private heading = 0;
  private until = 0;

  override muster(): void {
    this.keep('mullet', 'mullet', 3 + Math.floor(3 * scatter(this.seed, 12)));
  }

  get leaps(): boolean {
    const { town } = this;
    const calm = town.windMean < CALM && town.weather.rain < 0.1;
    return calm && this.place !== null && within(this.clock, RIM_OF_THE_DAY);
  }

  /** A shoal somewhere in the water that one is looking at; after a while it has moved on. */
  override think(seconds: number): void {
    const { town, dice, place } = this;
    this.until -= seconds;
    const good = place && this.wet(place.x, place.y) && town.inSight(place.x, place.y);
    if (good && this.until > 0) return;
    this.until = dice.between(14, 34);
    this.place = null;
    this.heading = dice.between(-Math.PI, Math.PI);
    for (let k = 0; k < 6; k++) {
      const { x, y, tile } = town.somewhereInSight(dice);
      if (tile < SEEN_FROM) return;
      if (!this.wet(x, y)) continue;
      this.place = { x, y };
      return;
    }
  }

  private wet(x: number, y: number): boolean {
    const { land } = this.town;
    return land.depthAt(x, y) >= DEEP;
  }

  override arrive(me: Being): void {
    this.town.putUnder(me, this.place?.x ?? 0.5, this.place?.y ?? 0.5);
  }

  override *depart(): Row {
    yield stay('under', 0.4, 'shoal');
  }

  override *live(me: Being): Row {
    const { town } = this;
    const { dice } = me;
    if (!this.leaps) {
      yield stay('under', 40, 'shoal', { until: () => this.leaps });
      return;
    }
    yield stay('under', dice.between(4, 24), 'shoal', { until: () => !this.leaps });
    const { place } = this;
    if (!this.leaps || !place) return;
    // Where it has swum to meanwhile nobody has seen.
    const x = place.x + dice.between(-1, 1);
    const y = place.y + dice.between(-1, 1);
    if (!this.wet(x, y)) return;
    town.putUnder(me, x, y);
    let a = this.heading + dice.between(-0.5, 0.5);
    for (let k = 2 + Math.floor(dice.roll() * 3); k > 0; k--) {
      const r = dice.between(FAR[0], FAR[1]);
      const to = { x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r };
      if (!this.wet(to.x, to.y) || town.taken(to.x, to.y, 0.12)) return;
      yield leap(to, HIGH * dice.between(0.7, 1.15), 'leap');
      yield stay('under', dice.between(0.35, 0.9), 'leap');
      a += dice.between(-0.16, 0.16);
    }
  }

  override card(): Partial<BeingCard> {
    return { lines: [line('shoal')] };
  }
}

const SHOALS_AT_MOST = 2;

export const WATERS: readonly CompanyKind[] = [
  {
    name: 'waters',
    sites: () => [1],
    found: (town, site, sort) => new Waters(town, site, sort),
  },
  {
    name: 'mullets',
    sites: (town) => {
      if (shareOf('mullet', town.age) <= 0) return [];
      const out: number[] = [];
      for (let k = 1; k <= SHOALS_AT_MOST; k++) if (visits(town, 'mullets', 'mullet', k)) out.push(k);
      return out;
    },
    found: (town, site, sort) => new Shoal(town, site, sort),
  },
];
