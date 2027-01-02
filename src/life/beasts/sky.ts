// SPDX-License-Identifier: GPL-3.0-or-later
//
// Those that live in the air over the town: kites that circle above the market and stoop upon a scrap,
// vultures and griffons high in the noon wind, the kestrel that hangs over the corn, swallows low over the water,
// swifts round the cliffs, the kingfisher that falls into the river like a stone. At dusk the bats take their
// place: small ones that flutter round the houses, and the fruit bat on its way to the palms. And those that only
// pass: storks that wind upwards in a tower, cranes and geese in lines, pelicans low along the stream.
// From docs/research/life/birds.md and, for the bats, animals-wild.md, cards and part 4; heights are drawn in at
// the scale of the map [guess].
import type { BuildingId } from '../../core/types';
import { clumpsOn, type Reed, seatOn, theCut } from '../../render/reedbeds';
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { G } from '../land';
import type { Spot, What } from '../places';
import { scatter } from '../scatter';
import { fly, type Row, soar, stay } from '../steps';
import { counted, temperAmong, together } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import type { Why } from '../whys';
import { atTheWall, type Ground, groundNear, tilesOf } from './grounds';
import { from, inSeason, inTheSouth, type Season, shareOf, visits } from './presence';

type AirManner = 'circle' | 'hang' | 'dart' | 'fish' | 'sally' | 'fruit';

/** So far round the middle of a clump, in tiles, none of this may be: there scenery.ts leaves it out of the picture. */
const ROOM = 0.35;
const NO_REEDS: ReadonlySet<number> = new Set([G.Closed, G.Road, G.Dike, G.Canal, G.Trees]);

/** How one kind lives in the air. */
interface AirHabit {
  readonly kind: string;
  readonly met?: string;
  readonly manner: AirManner;
  readonly group: readonly [few: number, many: number];
  /** Over what it flies, best first; tiles of it that one group wants; and the most groups. */
  readonly over: readonly Ground[];
  readonly each: number;
  readonly most: number;
  readonly quiet: number;
  readonly wakes: readonly [from: number, to: number];
  readonly year?: readonly Season[];
  /** Height in tiles, the width of its rounds, and seconds over one place. */
  readonly high: number;
  readonly wide: number;
  readonly stays: readonly [least: number, most: number];
  /** Tiles from one such place to the next at most; 60 when nothing is said. */
  readonly reach?: number;
  /** Where it sits and sleeps. In the reeds on a stem that stands there, wet or dry. */
  readonly sits: readonly (Ground | 'reeds')[];
  /** It hangs deep in a crown or creeps into a crack of the wall, where nobody sees it. */
  readonly hides?: boolean;
}

const TOWN: readonly Ground[] = ['@market', '@dock', '@granary', 'heap', 'rubbish', '@house'];

const HABITS: readonly AirHabit[] = [
  {
    kind: 'kite',
    manner: 'circle',
    group: [1, 3],
    over: TOWN,
    each: 60,
    most: 3,
    quiet: 0,
    wakes: [6.8, 17.8],
    high: 4.6,
    wide: 3.2,
    stays: [25, 60],
    sits: ['tree', 'heap', 'rubbish'],
  },
  {
    kind: 'vulture',
    manner: 'circle',
    group: [2, 5],
    over: ['desertEdge', 'cliff', 'rubbish'],
    each: 260,
    most: 1,
    quiet: 1,
    wakes: [8, 16.5],
    high: 9,
    wide: 5.5,
    stays: [50, 120],
    sits: ['cliff', 'desertEdge', 'tree'],
  },
  {
    kind: 'griffon',
    manner: 'circle',
    group: [2, 5],
    over: ['cliff', 'desertEdge'],
    each: 320,
    most: 1,
    quiet: 3,
    wakes: [9, 16],
    high: 13,
    wide: 7,
    stays: [60, 150],
    sits: ['cliff', 'desertEdge'],
  },
  {
    kind: 'falcon',
    manner: 'hang',
    group: [1, 1],
    over: ['growing', 'stubble', 'grass', 'ripe'],
    each: 220,
    most: 2,
    quiet: 1,
    wakes: [6.6, 17.2],
    high: 3.1,
    wide: 4,
    stays: [50, 120],
    sits: ['tree', 'cliff', 'desertEdge'],
  },
  {
    kind: 'swallow',
    manner: 'dart',
    group: [3, 8],
    over: ['shallows', '@pasture', 'grass', '@house', 'growing'],
    each: 130,
    most: 4,
    quiet: 0,
    wakes: [5.2, 18.6],
    high: 1.3,
    wide: 3.4,
    stays: [25, 70],
    sits: ['tree'],
  },
  {
    kind: 'swift',
    manner: 'dart',
    group: [7, 18],
    over: ['cliff', '@temple', '@house'],
    each: 200,
    most: 2,
    quiet: 0,
    wakes: [5, 18.8],
    year: [from(1, 15, 11, 15)],
    high: 7,
    wide: 6,
    stays: [40, 100],
    sits: ['cliff'],
  },
  {
    kind: 'kingfisher',
    manner: 'fish',
    group: [1, 2],
    over: ['shallows'],
    each: 70,
    most: 3,
    quiet: 1,
    wakes: [5.8, 18],
    high: 1.15,
    wide: 2.5,
    stays: [60, 150],
    sits: ['reeds', 'tree', 'bank'],
  },
  {
    kind: 'beeeater',
    manner: 'sally',
    group: [2, 6],
    over: ['tree'],
    each: 60,
    most: 2,
    quiet: 1,
    wakes: [6.6, 18],
    high: 1.1,
    wide: 1.6,
    stays: [60, 140],
    sits: ['tree'],
  },
  {
    // High and dead straight to the date palms and the wild figs, a few to a tree, every night to the same ones.
    kind: 'bat',
    manner: 'fruit',
    group: [2, 5],
    over: ['tree'],
    each: 90,
    most: 2,
    quiet: 0,
    wakes: [18, 5.6],
    high: 1.15,
    wide: 1.1,
    stays: [24, 60],
    reach: 30,
    sits: ['tree', 'cliff'],
    hides: true,
  },
  {
    // After moths over roofs, ponds and graves; by day in the cracks of the walls.
    kind: 'housebat',
    met: 'bat',
    manner: 'dart',
    group: [2, 8],
    over: ['@house', '@garden', 'bank', 'tree', '@cemetery', 'shallows'],
    each: 130,
    most: 4,
    quiet: 0,
    wakes: [17.8, 6.2],
    high: 1.6,
    wide: 2.2,
    stays: [18, 50],
    reach: 12,
    sits: ['@house', '@temple', 'cliff', 'tree'],
    hides: true,
  },
];

/** Those whose hunt begins from a seat. */
const NEEDS_A_SEAT: ReadonlySet<AirManner> = new Set(['fish', 'sally', 'fruit']);
/** Tiles to their next place. */
const NEXT = 14;
/** Tiles from the water in which a fisher wants its seat, and how many pieces of the river it looks at for one. */
const SEAT = 4;
const LOOKS = 12;
/** So far above the water a stem has to reach before a bird sits on it, in tiles. */
const ABOVE = 0.15;

class Fliers extends Company {
  /** The place over which they are, and how often that has changed. */
  place: Spot | null = null;
  moves = 0;
  abed = false;
  private until = 0;

  constructor(
    town: Town,
    site: number,
    sort: CompanyKind,
    readonly habit: AirHabit,
  ) {
    super(town, site, sort);
  }

  override muster(): void {
    const [few, many] = this.habit.group;
    const n = few + Math.floor((many - few + 0.99) * scatter(this.seed, 12) ** 1.3);
    this.keep(this.habit.kind, this.habit.kind, n);
    if (!this.place) this.think();
  }

  override think(): void {
    const { habit, town, clock } = this;
    const abed = !clock.between(habit.wakes[0], habit.wakes[1]);
    if (this.place && abed === this.abed && (abed || town.seconds < this.until)) return;
    const dice = this.members[0]?.dice;
    if (!dice) return;
    this.abed = abed;
    this.until = town.seconds + dice.between(habit.stays[0], habit.stays[1]);
    const { w, h } = town.land;
    const x = this.place?.x ?? dice.between(0.15, 0.85) * w;
    const y = this.place?.y ?? dice.between(0.15, 0.85) * h;
    const list = abed ? habit.sits.filter((on): on is Ground => on !== 'reeds') : habit.over;
    // Those who hunt from a seat go on to the next reach of the river, not to the other end of the valley.
    const near = this.place && !abed && NEEDS_A_SEAT.has(habit.manner) ? [NEXT, 60] : [habit.reach ?? 60];
    const wish = {
      roam: abed ? 0.15 : 0.55,
      quiet: abed ? 0 : habit.quiet,
      least: this.place && !abed ? 4 : 0,
    };
    for (const reach of abed ? [60] : near) {
      for (const ground of list) {
        let spot = groundNear(town, ground, x, y, dice, { ...wish, reach });
        // The fisher looks along the river for a piece with a seat above it.
        for (let k = 0; k < LOOKS && spot && !abed && habit.manner === 'fish' && !this.hasSeat(spot); k++)
          spot = groundNear(town, ground, x, y, dice, { ...wish, reach, roam: 1 }) ?? spot;
        if (!spot) continue;
        this.place = spot;
        this.moves++;
        for (const m of this.members) if (!m.air) town.thinkAgain(m);
        return;
      }
    }
    if (!this.place) this.place = { x, y, face: 0 };
  }

  override *live(me: Being): Row {
    const { place, moves, habit } = this;
    if (!place) {
      yield stay('stand', 2, 'stand');
      return;
    }
    const same = (): boolean => this.moves === moves;
    if (this.abed) {
      yield* this.sleeps(me, same);
      return;
    }
    if (habit.manner === 'circle') yield* this.circles(me, place, same);
    else if (habit.manner === 'hang') yield* this.hangs(me, place, same);
    else if (habit.manner === 'dart') yield* this.darts(me, place, same);
    else if (habit.manner === 'fish') yield* this.fishes(me, place, same);
    else if (habit.manner === 'fruit') yield* this.eatsFruit(me, place, same);
    else yield* this.sallies(me, place, same);
  }

  /** Sits down on a bough, a rock or the ground, near the others but not on them. */
  private *settles(me: Being, reach: number, why: Why): Row {
    const { place, town, habit } = this;
    if (!place) return;
    // The fisher wants to look down on the water: from a stem in the reeds, else from a bough, else from the bare bank.
    const fisher = habit.manner === 'fish';
    const tries = fisher ? habit.sits.length * 3 : 6;
    for (let k = 0; k < tries; k++) {
      const on = (fisher && habit.sits[Math.floor(k / 3)]) || me.dice.pick(habit.sits);
      if (on === 'reeds') {
        const stem = this.stemNear(me, place, Math.min(reach, SEAT * 2));
        if (!stem) continue;
        yield fly(stem, why);
        return;
      }
      if (on.startsWith('@')) {
        const crack = this.crack(me, on.slice(1) as BuildingId, reach);
        if (!crack) continue;
        yield fly(crack, why);
        return;
      }
      const spot = town.places.near(on as What, place.x, place.y, me.dice, {
        reach,
        room: me.room,
        roam: 0.3,
      });
      if (!spot) continue;
      // On a bough, or on the ground.
      const z = town.land.groundAt(spot.x, spot.y) === G.Trees ? me.dice.between(0.55, 0.95) : 0;
      yield fly({ ...spot, z }, why);
      return;
    }
    // Nothing to sit on far and wide: it stays in the air. Only for the night, or beside the water, does it look on.
    if (why === 'sit' && !NEEDS_A_SEAT.has(habit.manner)) return;
    yield soar({ x: place.x, y: place.y, z: habit.high }, 8, why, { radius: habit.wide });
  }

  /** A stem that bears it, in the reeds round a point, where nobody sits on it yet. */
  private stemNear(me: Being, { x, y }: Spot, reach: number): { x: number; y: number; z: number } | null {
    const { land } = this.town;
    const stems: Reed[] = [];
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++) stems.push(...this.stemsOn(land.tile(x + dx, y + dy)));
    if (stems.length === 0) return null;
    const seat = seatOn(me.dice.pick(stems), me.dice.roll());
    return this.town.taken(seat.x, seat.y, me.room) ? null : seat;
  }

  /** The clumps of reeds and papyrus on a tile that stand out of the water, less what people have cut, built over or dug up. */
  private stemsOn(tile: number): readonly Reed[] {
    const { land } = this.town;
    if (!land.map || tile < 0) return [];
    const cut = theCut(land.map, this.town.state.buildings);
    return clumpsOn(land.map, tile).filter(
      (r) =>
        !cut.has(r) &&
        [-ROOM, ROOM].every((dx) =>
          [-ROOM, ROOM].every((dy) => !NO_REEDS.has(land.groundAt(r.x + dx, r.y + dy))),
        ) &&
        seatOn(r, 0).z > land.depthAt(r.x, r.y) + ABOVE,
    );
  }

  /** Whether there is anything near a point of the water from which one looks down on it. */
  private hasSeat({ x, y }: Spot): boolean {
    const { land } = this.town;
    for (let dy = -SEAT; dy <= SEAT; dy++) {
      for (let dx = -SEAT; dx <= SEAT; dx++) {
        const tile = land.tile(x + dx, y + dy);
        if (tile >= 0 && (land.ground[tile] === G.Trees || this.stemsOn(tile).length > 0)) return true;
      }
    }
    return false;
  }

  /** High up in the wall of a building of that sort near by. */
  private crack(me: Being, type: BuildingId, reach: number): { x: number; y: number; z: number } | null {
    const { place, town } = this;
    const near = town.buildings(type).filter((b) => {
      const far = place ? Math.hypot(b.x + b.w / 2 - place.x, b.y + b.h / 2 - place.y) : 0;
      return b.built >= 1 && far < reach;
    });
    const spots = near.length > 0 ? atTheWall(town, me.dice.pick(near), 'wild') : [];
    const at = spots.length > 0 ? me.dice.pick(spots) : null;
    return at && { x: at.x, y: at.y, z: me.dice.between(0.35, 0.55) };
  }

  private *sleeps(me: Being, same: () => boolean): Row {
    const act = this.habit.hides ? 'under' : 'sleep';
    yield* this.settles(me, 18, 'roost');
    // Without a seat near by it looks farther off, until it has one.
    for (let reach = 36; same() && me.air; reach = Math.min(144, reach * 2))
      yield* this.settles(me, reach, 'roost');
    while (same()) yield stay(act, me.dice.between(15, 30), 'roost', { until: () => !same() });
  }

  /** Round and round without a stroke. The kite drops out of its circle on whatever lies there, and eats on the wing. */
  private *circles(me: Being, place: Spot, same: () => boolean): Row {
    const { habit, town } = this;
    const until = (): boolean => !same();
    const over = { x: place.x, y: place.y, z: habit.high * me.dice.between(0.8, 1.2) };
    while (same()) {
      yield soar(over, me.dice.between(12, 32), 'circle', { radius: habit.wide, until });
      if (!same()) return;
      if (habit.kind !== 'kite') continue;
      if (me.dice.chance(0.4)) {
        const prey = town.places.near('open', place.x, place.y, me.dice, { reach: 4, roam: 1 });
        if (prey && !this.somebodyAt(prey)) {
          yield fly({ x: prey.x, y: prey.y, z: 0.07 }, 'stoop', { plunge: true, through: true });
          yield soar(over, me.dice.between(6, 12), 'eat', { radius: habit.wide * 0.8, until });
        }
      } else if (me.dice.chance(0.3)) {
        yield* this.settles(me, 9, 'sit');
        if (me.air) continue;
        yield stay('alert', me.dice.between(6, 15), 'watch', { until });
        yield stay('preen', me.dice.between(4, 9), 'preen', { until });
      }
    }
  }

  private somebodyAt(spot: Spot): boolean {
    return this.town.taken(spot.x, spot.y, 0.25);
  }

  /** The kestrel hangs on one spot, slides on, hangs again; now and then it lets itself fall. */
  private *hangs(me: Being, place: Spot, same: () => boolean): Row {
    const { habit, dice } = { habit: this.habit, dice: me.dice };
    const until = (): boolean => !same();
    while (same()) {
      const a = dice.roll() * Math.PI * 2;
      const r = habit.wide * Math.sqrt(dice.roll());
      const at = { x: place.x + Math.cos(a) * r, y: place.y + Math.sin(a) * r };
      yield soar({ ...at, z: habit.high * dice.between(0.75, 1.2) }, dice.between(5, 12), 'hang', {
        way: 'hang',
        until,
      });
      if (!same()) return;
      if (dice.chance(0.35) && this.town.ways.open('wild', at.x, at.y) && this.town.dry(at.x, at.y)) {
        // "A hawk's shadow crosses a chattering bush: instant silence, then all fly."
        this.town.fallsOn(me, at.x, at.y);
        // It takes what it has caught up to a bough or the edge of the desert, and is never seen to sit in the corn.
        yield fly({ ...at, z: 0.07 }, 'stoop', { plunge: true, through: true });
        yield* this.settles(me, 8, 'sit');
        if (!me.air) {
          yield stay('peck', dice.between(3, 7), 'eat', { until });
          yield stay('alert', dice.between(8, 20), 'watch', { until });
        }
      }
    }
  }

  private *darts(me: Being, place: Spot, same: () => boolean): Row {
    const { habit, town } = this;
    const until = (): boolean => !same();
    while (same()) {
      // Low before the rain and in the cool of the day, higher in the heat.
      const high = habit.high * (0.8 + 0.4 * Math.max(0, town.weather.heat));
      yield soar({ x: place.x, y: place.y, z: high }, me.dice.between(10, 25), 'flies', {
        way: 'dart',
        radius: habit.wide,
        until,
      });
      if (!same() || habit.kind !== 'swallow' || !me.dice.chance(0.2)) continue;
      yield* this.settles(me, 7, 'sit');
      if (!me.air) yield stay('preen', me.dice.between(4, 10), 'preen', { until });
    }
  }

  /** It sits on the bank, flies out, hangs a man's height above the water, falls in head first and takes its fish home. */
  private *fishes(me: Being, place: Spot, same: () => boolean): Row {
    const { habit, town } = this;
    const { dice } = me;
    const until = (): boolean => !same();
    yield* this.settles(me, 5, 'sit');
    while (same()) {
      yield stay('alert', dice.between(5, 16), 'watch', { until });
      const water = town.places.near('shallows', place.x, place.y, dice, { reach: 5, roam: 0.9 });
      if (!same() || !water) continue;
      for (let k = 0; k < 3 && same(); k++) {
        const x = water.x + dice.between(-0.6, 0.6);
        const y = water.y + dice.between(-0.6, 0.6);
        if (town.land.depthAt(x, y) <= 0) continue;
        yield soar({ x, y, z: habit.high }, dice.between(2.5, 6), 'hover', { way: 'hang', until });
        if (!dice.chance(0.6)) continue;
        yield fly({ x, y, z: 0 }, 'plunge', { plunge: true });
        break;
      }
      yield* this.settles(me, 5, 'sit');
      yield stay('peck', dice.between(2, 5), 'eat', { until });
    }
  }

  /** Round the crown on wide wings, in among the leaves, a while of eating, and round again. */
  private *eatsFruit(me: Being, place: Spot, same: () => boolean): Row {
    const { habit } = this;
    const { dice } = me;
    const until = (): boolean => !same();
    const crown = { x: place.x, y: place.y, z: habit.high };
    if (me.distanceTo(place.x, place.y) > 4) yield fly(crown, 'flies', { through: true });
    while (same()) {
      yield soar(crown, dice.between(5, 13), 'flies', { radius: habit.wide, until });
      if (!same()) return;
      yield* this.settles(me, 1.6, 'eat');
      yield stay('under', dice.between(6, 20), 'eat', { until });
    }
  }

  /** From its twig after a bee, round, and back to the twig. */
  private *sallies(me: Being, _place: Spot, same: () => boolean): Row {
    const { habit } = this;
    const { dice } = me;
    const until = (): boolean => !same();
    yield* this.settles(me, 3, 'sit');
    const twig = { x: me.x, y: me.y, z: me.z };
    while (same()) {
      yield stay('alert', dice.between(2, 9), 'watch', { until });
      if (!same()) return;
      yield soar({ x: twig.x, y: twig.y, z: habit.high }, dice.between(2, 5), 'flies', {
        way: 'dart',
        radius: habit.wide,
        until,
      });
      yield fly(twig, 'sit');
      if (dice.chance(0.5)) yield stay('peck', dice.between(1, 2.5), 'eat', { until });
    }
  }

  override startled(me: Being): 'again' | 'calm' {
    // Whoever sits on the ground goes up again; on a bough it minds nobody.
    if (me.z > 0.3 || this.abed) return 'calm';
    return 'again';
  }

  override arrive(me: Being): void {
    const { w, h } = this.town.land;
    const along = scatter(this.seed, 21);
    me.x = along * w + me.dice.between(-1, 1);
    me.y = scatter(this.seed, 22) < 0.5 ? -2 : h + 2;
    me.z = this.habit.high;
    me.air = true;
  }

  override *depart(me: Being): Row {
    const { w, h } = this.town.land;
    const x = scatter(this.seed, 23) * w;
    yield fly({ x, y: me.y < h / 2 ? -3 : h + 3, z: this.habit.high }, 'away', {
      through: true,
      high: this.habit.high,
    });
  }

  override card(me: Being): Partial<BeingCard> {
    const { manner, hides } = this.habit;
    const n = this.count(() => true);
    if (n > 1 && hides) return { lines: [counted('bats', n)] };
    if (n > 1 && manner === 'circle') return { lines: [counted('sail', n)] };
    const lines = [together('flock', n)];
    // Only of those that dart about can one see it.
    if (manner === 'dart') lines.push(...temperAmong(me, this.members, { lively: 'lively.wing' }));
    return { lines };
  }
}

const fliersOf = (habit: AirHabit): CompanyKind => ({
  name: `${habit.kind}s-air`,
  sites: (town) => {
    const met = habit.met ?? habit.kind;
    if (shareOf(met, town.age) <= 0 || !inSeason(town.day, habit.year, town.age)) return [];
    let tiles = 0;
    for (const ground of habit.over) tiles += tilesOf(town, ground, habit.quiet);
    const room = tiles === 0 ? 0 : Math.min(habit.most, Math.ceil(tiles / habit.each));
    const out: number[] = [];
    for (let k = 1; k <= room; k++) if (visits(town, `${habit.kind}s-air`, met, k)) out.push(k);
    return out;
  },
  found: (town, site, sort) => new Fliers(town, site, sort, habit),
});

// ---------------------------------------------------------------- those that only pass over

/** A great passage: who, when, how many, and in what order they fly. */
interface PassageHabit {
  readonly kind: string;
  readonly met: string;
  readonly year: readonly Season[];
  readonly hours: readonly [from: number, to: number];
  readonly group: readonly [few: number, many: number];
  /** A wedge or slanting line; a loose string; a tower on the rising air, and then a string; low along the river. */
  readonly order: 'wedge' | 'string' | 'tower' | 'stream';
  readonly high: number;
}

const PASSAGES: readonly PassageHabit[] = [
  {
    kind: 'stork',
    met: 'stork',
    year: [inTheSouth(from(8, 18, 9, 12)), from(2, 25, 4, 25)],
    hours: [8.5, 14],
    group: [16, 34],
    order: 'tower',
    high: 11,
  },
  {
    kind: 'crane',
    met: 'crane',
    year: [from(10, 1, 10, 31), from(3, 1, 3, 31)],
    hours: [7, 17],
    group: [9, 23],
    order: 'wedge',
    high: 9,
  },
  {
    // Every dawn and every dusk of the winter they cross between the river and the green corn.
    kind: 'wildgoose',
    met: 'goose',
    year: [from(10, 5, 3, 25)],
    hours: [5, 18.6],
    group: [9, 19],
    order: 'wedge',
    high: 6.5,
  },
  {
    kind: 'pelican',
    met: 'pelican',
    year: [from(10, 1, 10, 31), from(4, 10, 5, 5)],
    hours: [8, 16],
    group: [12, 28],
    order: 'stream',
    high: 3.2,
  },
];

/** Seconds between two chances for a passage of one kind to come over the map. */
const EVERY = 75;
const ALWAYS = 1000;

class Passage extends Company {
  private readonly heading: number;
  private readonly middle: { x: number; y: number };
  private done = false;

  constructor(
    town: Town,
    site: number,
    sort: CompanyKind,
    readonly habit: PassageHabit,
  ) {
    super(town, site, sort);
    const { w, h } = town.land;
    const flood = town.day < 183;
    // The valley runs north and south: southwards in the second half of the calendar year, northwards in the first.
    const lean = (scatter(this.seed, 3) - 0.5) * 0.7;
    this.heading = (flood ? Math.PI / 2 : -Math.PI / 2) + lean;
    this.middle = { x: w * (0.3 + 0.4 * scatter(this.seed, 4)), y: h * (0.35 + 0.3 * scatter(this.seed, 5)) };
    if (habit.order === 'stream') {
      const water = town.places.near('deep', this.middle.x, this.middle.y, dieOf(this.seed), {
        reach: 60,
        roam: 0.1,
      });
      if (water) this.middle = water;
    }
  }

  /** They come once, and nobody comes after them. */
  override muster(): void {
    if (this.done) return;
    this.done = true;
    const [few, many] = this.habit.group;
    this.keep(
      this.habit.kind,
      this.habit.kind,
      few + Math.floor((many - few + 0.99) * scatter(this.seed, 6)),
    );
  }

  /** Where one flies, seen from the first of them: beside and behind. */
  private placeOf(me: Being): { side: number; back: number } {
    const { order } = this.habit;
    const loose = me.kind.length * (order === 'string' || order === 'tower' ? 2.4 : 1.5);
    if (order === 'wedge') {
      // One arm is longer than the other, as it mostly is.
      const arm = me.n === 0 ? 0 : me.n % 3 === 0 ? -1 : 1;
      const k = me.n === 0 ? 0 : arm < 0 ? me.n / 3 : me.n - Math.floor(me.n / 3);
      return { side: arm * k * loose * 0.62, back: k * loose * 0.75 };
    }
    if (order === 'stream') {
      const rows = 3;
      return {
        side: ((me.n % rows) - 1) * loose * 1.3 + (scatter(me.seed, 7) - 0.5) * 0.5,
        back: Math.floor(me.n / rows) * loose * 1.1 + scatter(me.seed, 8) * 0.4,
      };
    }
    return { side: (scatter(me.seed, 7) - 0.5) * loose * 3, back: me.n * loose * 0.5 };
  }

  private at(me: Being, along: number): { x: number; y: number } {
    const { side, back } = this.placeOf(me);
    const c = Math.cos(this.heading);
    const s = Math.sin(this.heading);
    const far = along - back;
    return { x: this.middle.x + c * far - s * side, y: this.middle.y + s * far + c * side };
  }

  private get reach(): number {
    const { w, h } = this.town.land;
    return Math.hypot(w, h) * 0.6 + 4;
  }

  override arrive(me: Being): void {
    const at = this.at(me, -this.reach);
    me.x = at.x;
    me.y = at.y;
    me.z = this.habit.high * (this.habit.order === 'tower' ? 0.55 : 1);
    me.heading = this.heading;
    me.air = true;
    me.skips = 0;
  }

  override *live(me: Being): Row {
    const { habit, middle } = this;
    if (habit.order === 'tower') {
      // They have found rising air: wider and higher, and away one after another from the top.
      const { dice } = me;
      const low = habit.high * 0.4;
      for (let k = 0; k < 4; k++) {
        const z = low + ((habit.high - low) * (k + dice.roll())) / 4;
        yield soar({ ...middle, z }, 13 + dice.between(-3, 3), 'tower', { radius: 3.6 + k * 0.5 });
      }
    }
    const to = this.at(me, this.reach);
    yield fly({ ...to, z: habit.high }, 'passage', { high: habit.high, through: true });
    this.town.dismiss(me);
    yield stay('stand', 1, 'away');
  }

  override *depart(me: Being): Row {
    const to = this.at(me, this.reach + 3);
    yield fly({ ...to, z: this.habit.high }, 'passage', { high: this.habit.high, through: true });
  }

  override card(): Partial<BeingCard> {
    return { lines: [counted('passage', this.members.length)] };
  }
}

/** Dice for a place that is chosen before anybody is there. */
function dieOf(seed: number): Being['dice'] {
  let k = 0;
  return {
    roll: () => scatter(seed, 50 + k++),
    between: (a: number, b: number) => a + (b - a) * scatter(seed, 50 + k++),
    chance: (p: number) => scatter(seed, 50 + k++) < p,
    pick: <T>(list: readonly T[]) => list[Math.floor(scatter(seed, 50 + k++) * list.length)] as T,
  } as Being['dice'];
}

const passagesOf = (habit: PassageHabit): CompanyKind => ({
  name: `${habit.kind}s-passing`,
  sites: (town) => {
    const share = shareOf(habit.met, town.age);
    if (share <= 0 || !inSeason(town.day, habit.year, town.age)) return [];
    // One chance after another; each has its own number, so that none comes twice.
    const slot = Math.floor(town.seconds / EVERY);
    const seed = town.seed + habit.kind.length * 977;
    return scatter(seed, slot, 9) < share * 0.7 ? [slot + ALWAYS] : [];
  },
  found: (town, site, sort) => new Passage(town, site, sort, habit),
});

export const SKY: readonly CompanyKind[] = [...HABITS.map(fliersOf), ...PASSAGES.map(passagesOf)];
