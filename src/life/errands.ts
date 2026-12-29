// SPDX-License-Identifier: GPL-3.0-or-later
//
// The people of the homes with the simplest of days: they fetch water, go to the work that the rules give
// them, rest at noon, come home, and sit before the door in the evening. It is a sample and a floor to stand
// on: households with names, ages and trades take its place one after another (living-town.md, Contract 3).
//
// The hours: docs/research/life/day-and-year.md 1.1 to 1.4 and 1.15.
import { type Building, type BuildingId, Crop } from '../core/types';
import type { Being } from './being';
import { Company, type CompanyKind } from './company';
import { FIELDS, handsOf } from './hands';
import { BEFORE_THE_BRINK, type Spot, type What, type WorkPlace } from './places';
import { scatter } from './scatter';
import { go, goInto, type Row, type Step, stay, stayTill } from './steps';
import { line, placeOf } from './telling';
import type { BeingCard } from './types';
import type { Why } from './whys';

/** What is done at a place whose picture names no places for people yet: seen from outside, or not at all. */
const IN_THE_OPEN: Readonly<Partial<Record<BuildingId, string>>> = {
  garden: 'hoe',
  brickyard: 'mould',
  dateGrove: 'pluck',
  quarry: 'hammer',
  reedCutter: 'bundle',
  cemetery: 'hoe',
};

/** So many tiles farther one goes for water, if a way is trodden down the bank there. */
const DETOUR = 9;

/** Nobody works where the water stands deeper than this, in tiles: over the knee. */
const KNEE = 0.1;

/** Something to do in the fields: on what ground, on which crop if not on any, and by what name. */
interface FieldWork {
  on: What;
  crop?: number;
  why: Why;
}
const REAP: FieldWork = { on: 'ripe', crop: Crop.Grain, why: 'reap' };
const PULL: FieldWork = { on: 'ripe', crop: Crop.Flax, why: 'pull' };
const GLEAN: FieldWork = { on: 'stubble', crop: Crop.Grain, why: 'glean' };

/** What there is to do in the fields, in the order in which it cannot wait. */
const FIELD_WORK: readonly FieldWork[] = [
  { on: 'ripe', why: 'reap' },
  { on: 'sown', why: 'sow' },
  { on: 'growing', why: 'hoe' },
];

/** Days for which ears are still picked up behind the reapers. [guess] */
const GLEANED = 10;
/** Fields that one looks at before one gives up. */
const TRIES = 6;

/**
 * From this mission on one reaps almost upright, and pulls flax hardly stooping, with both hands round a bunch
 * between hip and knee; before it both were done bent (docs/research/life/work-steps.md, "Reap" and "Flax").
 */
const UPRIGHT = 8;

class Household extends Company {
  protected override readonly ownHours = true;

  override muster(): void {
    const b = this.building;
    if (!b || b.built < 1) return;
    const n = Math.round(b.people ?? 0);
    // Half of the people work; the others are children, the old, and whoever minds them.
    const men = Math.ceil(n * 0.28);
    const women = Math.ceil((n - men) * 0.4);
    const young = Math.round((n - men - women) * 0.45);
    const small = Math.floor((n - men - women - young) * 0.6);
    this.keep('man', (b.level ?? 1) >= 3 ? 'man' : 'worker', men);
    this.keep('woman', (b.level ?? 1) >= 3 ? 'woman' : 'workwoman', women);
    this.keep('young', scatter(this.seed, 31) < 0.5 ? 'boy' : 'girl', young);
    this.keep('child', 'child', small);
    this.keep('old', scatter(this.seed, 32) < 0.45 ? 'elder' : 'crone', n - men - women - young - small);
  }

  override *live(me: Being): Row {
    const home = this.building;
    if (!home) return;
    if (me.hour >= 20 || me.hour < 5) yield* this.night(me, home);
    const job = me.role === 'man' || me.role === 'woman' ? handsOf(this.town).jobOf(me) : undefined;
    // Whoever has nothing to do there fetches the water of the house: the women first, then the young.
    const carrier = this.isCarrier(me);
    if (me.hour < 8 && carrier) yield* this.fetchWater(me, home);
    if (job !== undefined && me.hour < 16) {
      yield* this.workDay(me, home, job);
    } else if (me.role === 'child' || me.role === 'young') yield* this.play(me, home);
    else yield* this.aboutTheHouse(me, home);
    if (carrier && me.hour >= 15.5 && me.hour < 18 && me.dice.chance(0.6)) yield* this.fetchWater(me, home);
    if (me.hour >= 16) yield* this.evening(me, home);
  }

  private isCarrier(me: Being): boolean {
    if (me.role === 'young') return me.n === 0;
    return me.role === 'woman' && me.n === 0 && (this.member('young') === undefined || me.dice.chance(0.6));
  }

  // ---------------------------------------------------------------- the parts of a day

  private *night(me: Being, home: Building): Row {
    yield* this.inside(me, home);
    yield stayTill('sleep', 4.9 + 1.3 * (1 - me.temper.lively), 'sleep');
  }

  private *workDay(me: Being, home: Building, job: number): Row {
    const { town } = this;
    const hot = town.weather.heat > 0.2;
    if (me.hour < 11) yield* this.work(me, home, job, hot ? 11 : 12);
    if (me.hour < 13.5) yield* this.noon(me, home, hot ? 14 : 12.8);
    if (me.hour < 16) yield* this.work(me, home, job, 16.8 + me.dice.roll() * 0.6);
  }

  /** Works at a place until an hour. Returns early when there is no way there, or nothing to do. */
  private *work(me: Being, home: Building, job: number, until: number): Row {
    if (job === FIELDS) {
      yield* this.fieldWork(me, home, until);
      return;
    }
    const b = this.town.building(job);
    if (!b) return;
    const { outX, outY } = this.town.places.door(b);
    // The river is coming or stands at the door of the place, or lies between: no work there now, or no way
    // without a boat.
    if (!this.town.dry(outX, outY) || !this.town.reaches(me, outX, outY)) {
      yield* this.aboutTheHouse(me, home);
      return;
    }
    const k = handsOf(this.town).placeOf(me);
    const place = this.townPlace(b, k);
    const stands = place ?? (IN_THE_OPEN[b.type] ? this.town.places.within(b, k) : null);
    const drowned = (): boolean => stands !== null && this.town.land.depthAt(stands.x, stands.y) > KNEE;
    if (drowned()) {
      yield* this.aboutTheHouse(me, home);
      return;
    }
    let there: boolean;
    if (place) there = yield go(place, 'work', { into: b });
    else if (b.built < 1 || b.stage !== undefined) {
      yield* this.build(me, home, b, until);
      return;
    } else if (stands) there = yield go(stands, 'work', { into: b });
    else there = yield goInto(b, 'work');
    if (!there) {
      yield* this.cutOff(me, home);
      return;
    }
    if (place?.thing) me.hold(place.thing);
    const act = place?.act ?? IN_THE_OPEN[b.type] ?? 'stand';
    while (me.hour < until && this.town.building(job) && !drowned()) {
      yield stay(act, me.dice.between(8, 20), 'work', place ? { face: place.face } : {});
      if (handsOf(this.town).jobOf(me) !== job) break;
    }
    me.hold('');
  }

  private townPlace(b: Building, k: number): WorkPlace | undefined {
    const places = this.town.places.works(b).filter((p) => !BEASTS.has(p.who));
    return places[k];
  }

  /** On a building site or a great work: something is lifted here, set down there, and trodden earth in between. */
  private *build(me: Being, home: Building, b: Building, until: number): Row {
    const { town } = this;
    while (me.hour < until) {
      const side = me.dice.pick(town.places.doors(b));
      const reach = Math.max(1.2, (b.w + b.h) / 4);
      const spot = town.spotAround(me, side.outX, side.outY, reach);
      if (!spot || !(yield go(spot, 'build', { near: 0.15 }))) {
        yield* this.cutOff(me, home);
        return;
      }
      me.putDown();
      const face = Math.atan2(b.y + b.h / 2 - me.y, b.x + b.w / 2 - me.x);
      yield stay(me.dice.pick(['lay', 'hoe', 'lift']), me.dice.between(6, 14), 'build', { face });
      if (me.dice.chance(0.5)) me.carry('basket', 'shoulder');
      if (handsOf(town).jobOf(me) !== b.id) break;
    }
    me.putDown();
  }

  private *fieldWork(me: Being, home: Building, until: number): Row {
    while (me.hour < until) {
      const found = this.fieldNear(me);
      if (!found) {
        yield* this.aboutTheHouse(me, home);
        return;
      }
      if (!(yield go(found, 'field', { near: 0.2 }))) {
        yield* this.cutOff(me, home);
        return;
      }
      // Along the row, a little further after every few strokes.
      const along = me.dice.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]);
      for (let k = 0; k < 5 && me.hour < until; k++) {
        const work = this.workAt(me, me.x, me.y);
        if (!work) break;
        yield stay(this.movement(work), me.dice.between(5, 10), work.why, { face: along });
        const next = { x: me.x + Math.cos(along) * 0.3, y: me.y + Math.sin(along) * 0.3 };
        if (!this.workAt(me, next.x, next.y) || this.town.taken(next.x, next.y, 0.1)) break;
        yield go(next, work.why, { pace: 0.5 });
      }
    }
  }

  /**
   * What somebody does in the fields. The women who come there glean behind the reapers, and from the eighth
   * mission on pull flax beside the men; how it was shared in the first villages nobody knows.
   */
  private fieldWorkOf(me: Being): readonly FieldWork[] {
    const { age } = this.town;
    if (me.role === 'man' || age <= 2) return FIELD_WORK;
    return age >= UPRIGHT ? [PULL, GLEAN] : [GLEAN];
  }

  /** The work that waits for somebody at a point: grain is cut, flax is pulled up. */
  private workAt(me: Being, x: number, y: number): FieldWork | null {
    const { land, places, state } = this.town;
    const i = land.tile(x, y);
    if (i < 0) return null;
    const { crop, cropAge } = state.map;
    for (const work of this.fieldWorkOf(me)) {
      if (!places.fits(work.on, i)) continue;
      if (work.crop !== undefined && work.crop !== crop[i]) continue;
      if (work === GLEAN && cropAge[i] > GLEANED) continue;
      return work.on !== 'ripe' ? work : crop[i] === Crop.Flax ? PULL : REAP;
    }
    return null;
  }

  private movement({ why }: FieldWork): string {
    const upright = this.town.age >= UPRIGHT ? '-up' : '';
    return why === 'reap' ? `reap${upright}` : why === 'pull' ? `pluck${upright}` : why;
  }

  private fieldNear(me: Being): Spot | null {
    for (const reach of me.hidden ? [34] : [9, 34]) {
      for (const { on } of this.fieldWorkOf(me)) {
        // Not every field of the kind will do: half of the stubble is old, and flax stands among the grain.
        for (let k = 0; k < TRIES; k++) {
          const spot = this.near(me, on, reach, { roam: 0.3, room: 0.3 });
          if (!spot) break;
          if (this.workAt(me, spot.x, spot.y)) return spot;
        }
      }
    }
    return null;
  }

  /** Eats, and sleeps a little, in the shade that is nearest, or at home when that is near. */
  private *noon(me: Being, home: Building, until: number): Row {
    const near = me.distanceTo(home.x + 1, home.y + 1) < 7;
    const shade = near && me.dice.chance(0.6) ? null : this.near(me, 'shade', 7, { roam: 0.2 });
    if (shade) {
      yield go(shade, 'shade', { near: 0.15 });
      yield stay('eat', me.dice.between(4, 8), 'eat');
      while (me.hour < until)
        yield stay(me.dice.chance(0.6) ? 'squat' : 'sleep', me.dice.between(6, 14), 'shade');
      return;
    }
    if (near) yield* this.inside(me, home);
    yield stay('eat', 6, 'eat');
    if (me.hour < until) yield stayTill('squat', until, 'rest');
  }

  /** To the well or the river and back, with a full jar on the way home and never on the way out. */
  private *fetchWater(me: Being, home: Building): Row {
    const at = this.waterFor(me, home);
    if (!at) return;
    me.carry('jar', 'hands');
    let there: boolean = yield go(at, 'water', { near: at.down ? 0.2 : 0.12 });
    if (there && at.down) there = yield* this.downTheBank(me, at);
    else if (there) yield* this.fills(me, at.face);
    yield goInto(home, there ? 'waterHome' : 'home');
    me.putDown();
    yield stay('pour', me.dice.between(2, 4), 'home');
  }

  private *fills(me: Being, face: number): Row {
    me.putDown();
    yield stay('scoop', me.dice.between(4, 7), 'scoop', { face });
    me.carry('jar', 'shoulder');
  }

  /** From the top of a trodden way down to the river, and up again with the jar. Whoever finds its foot crowded waits above. */
  private *downTheBank(me: Being, top: Spot): Generator<Step, boolean, boolean> {
    const { town } = this;
    for (let k = 0; k < 6; k++) {
      const way = town.places.wayDown(top.x, top.y, 'person', 0.5);
      if (!way) {
        // Beside the way, so that those with full jars come up.
        const spot = k === 0 ? town.spotAround(me, top.x, top.y, 0.9, 0.06) : null;
        if (spot && Math.hypot(spot.x - top.x, spot.y - top.y) > 0.3) yield go(spot, 'water', { near: 0.1 });
        yield stay('stand', me.dice.between(3, 6), 'water', { face: top.face });
        continue;
      }
      if (!(yield go(way.foot, 'water', { near: 0.05, pace: 0.8, trodden: true }))) return false;
      yield* this.fills(me, way.foot.face);
      const up = { ...way.top, way: way.back };
      yield go(up, 'waterHome', { near: 0.2, pace: 0.75, face: null, trodden: true });
      return true;
    }
    return false;
  }

  /** The nearer of a well and the river: `down` where a way down its bank begins. */
  private waterFor(me: Being, home: Building): (Spot & { down?: boolean }) | null {
    const { town } = this;
    const door = town.places.door(home);
    // In the flood the water stands nearer than the ways down to the river, and one goes to its edge.
    const bank = town.places.near('bank', door.outX, door.outY, me.dice, {
      reach: 30,
      by: 'person',
      room: 0.12,
      roam: 0.12,
      brink: BEFORE_THE_BRINK - 0.02,
    });
    const edge = bank ? Math.hypot(bank.x - door.outX, bank.y - door.outY) : 39;
    const top = town.places.landingNear(door.outX, door.outY, 'person', edge + DETOUR);
    let least = top ? Math.hypot(top.x - door.outX, top.y - door.outY) : bank ? edge : 45;
    let well: Building | undefined;
    for (const b of town.buildings('well')) {
      const d = Math.hypot(b.x + 0.5 - door.outX, b.y + 0.5 - door.outY);
      if (b.built < 1 || d >= least) continue;
      least = d;
      well = b;
    }
    if (!well) return top ? { ...top, down: true } : bank;
    const side = town.places.door(well);
    const spot = town.spotAround(me, side.outX, side.outY, 0.45, 0.04) ?? { x: side.outX, y: side.outY };
    return { ...spot, face: Math.atan2(well.y + well.h / 2 - spot.y, well.x + well.w / 2 - spot.x) };
  }

  private *aboutTheHouse(me: Being, home: Building): Row {
    if (me.hour > 10.5 && me.hour < 13.5 && this.town.weather.heat > 0) {
      yield* this.inside(me, home);
      yield stayTill('sleep', 13.6, 'rest');
      return;
    }
    if (me.dice.chance(0.45)) {
      yield* this.inside(me, home);
      yield stay(me.hidden ? 'grind' : 'sit', me.dice.between(15, 35), 'house');
      return;
    }
    yield* this.beforeTheDoor(
      me,
      home,
      me.role === 'old' ? ['sit', 'squat', 'talk'] : ['spin', 'sit', 'sieve'],
    );
  }

  private *play(me: Being, home: Building): Row {
    const { town } = this;
    const door = town.places.door(home);
    const spot = town.spotAround(me, door.outX, door.outY, me.role === 'child' ? 1 : 3.5);
    if (!spot) {
      yield* this.inside(me, home);
      yield stay('sit', 15, 'house');
      return;
    }
    const runs = me.role === 'young' && me.dice.chance(0.3);
    yield go(spot, 'play', { pace: runs ? 2.2 : 0.9, near: 0.2 });
    yield stay(me.dice.pick(['play', 'squat', 'stand', 'sit']), me.dice.between(4, 14), 'play');
  }

  private *evening(me: Being, home: Building): Row {
    if (me.hour < 19.5 && this.town.weather.heat > -0.5 && me.dice.chance(0.7)) {
      yield* this.beforeTheDoor(me, home, ['sit', 'talk', 'squat']);
      return;
    }
    yield* this.inside(me, home);
    yield stay('eat', me.dice.between(6, 12), 'eat');
    if (me.hour < 20 && me.hour > 15) yield stayTill('sit', 20.1, 'rest');
  }

  private *beforeTheDoor(me: Being, home: Building, acts: readonly string[]): Row {
    const { town } = this;
    const door = town.places.door(home);
    const hot = town.heatFor(me) > 0.3;
    const shade = hot
      ? town.places.near('shade', door.outX, door.outY, me.dice, { reach: 3, by: 'person', room: 0.12 })
      : null;
    const spot = shade ?? town.spotAround(me, door.outX, door.outY, 0.8, 0.05);
    if (!spot) {
      yield* this.inside(me, home);
      yield stay('sit', me.dice.between(10, 20), 'house');
      return;
    }
    yield go(spot, 'doorstep', { near: 0.12 });
    yield stay(me.dice.pick(acts), me.dice.between(15, 40), 'doorstep', { face: door.face + Math.PI });
  }

  /** The water, or a wall, stands between them and where they wanted to go: they do not try again for a while. */
  private *cutOff(me: Being, home: Building): Row {
    if (!me.hidden) yield stay('stand', me.dice.between(3, 6), 'cutOff');
    yield* this.inside(me, home);
    yield stay('sit', me.dice.between(60, 100), 'house');
  }

  /** Goes indoors. Who cannot get home camps where there is room, until the way is free again. */
  private *inside(me: Being, home: Building): Row {
    if (me.hidden && me.doorOf?.id === home.id) return;
    if (yield goInto(home, 'home')) return;
    const spot = this.town.spotAround(me, me.x, me.y, 1.5, 0.12);
    if (spot) yield go(spot, 'camp', { near: 0.1 });
  }

  override card(me: Being): Partial<BeingCard> {
    const home = this.building;
    const lines = home ? [line('home', placeOf(home))] : [];
    const job = me.role === 'man' || me.role === 'woman' ? handsOf(this.town).jobOf(me) : undefined;
    if (job === FIELDS) lines.push(line('work.fields'));
    const at = job === undefined || job === FIELDS ? undefined : this.town.building(job);
    if (at) lines.push(line('work', placeOf(at)));
    return { lines };
  }
}

/** Places in a picture that are for beasts. */
const BEASTS: ReadonlySet<string> = new Set([
  'ox',
  'cow',
  'calf',
  'donkey',
  'goat',
  'sheep',
  'goose',
  'duck',
  'pig',
  'dog',
]);

export const HOUSEHOLDS: CompanyKind = {
  name: 'households',
  ofBuildings: true,
  sites: (town) =>
    town
      .buildings('house')
      .filter((b) => b.built >= 1)
      .map((b) => b.id),
  found: (town, site, sort) => new Household(town, site, sort),
};
