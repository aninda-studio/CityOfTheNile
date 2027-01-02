// SPDX-License-Identifier: GPL-3.0-or-later
//
// The people of the homes with the simplest of days: they fetch water, go to the work that the rules give
// them, rest at noon, come home, and sit before the door in the evening. It is a sample and a floor to stand
// on: households with names, ages and trades take its place one after another (living-town.md, Contract 3).
//
// The hours: docs/research/life/day-and-year.md 1.1 to 1.4 and 1.15.
import type { Building } from '../core/types';
import { atWork, wornAt } from './atwork';
import type { Being } from './being';
import { Company, type CompanyKind } from './company';
import { fieldsOf } from './fieldwork';
import { FIELDS, handsOf, rankOf } from './hands';
import { namesOfWork } from './handwork';
import { BEFORE_THE_BRINK, type Spot } from './places';
import { scatter } from './scatter';
import { go, goInto, type Row, type Step, stay, stayTill } from './steps';
import { STICK, takesStick } from './sticks';
import { line, placeOf } from './telling';
import type { BeingCard } from './types';
import type { Wear } from './wardrobe';

/** So many tiles farther one goes for water, if a way is trodden down the bank there. */
const DETOUR = 9;
/** Colder than this (13 degrees) some wrap themselves up who have nothing to do with their hands: two in five. [guess] */
const COLD = { below: -0.94, share: 0.4 };
/** Girls who juggle are in the tombs of the seventh age, and only there. */
const JUGGLES = 7;
/** Seconds until a jar has been pushed under and drawn up full: the act `fill`, once. */
const FILLED = 3.8;
/** So near to a place, in tiles, one need not take another step. */
const A_HAND = 0.04;
/** Water so deep, in tiles, comes up to the ankles: 12 centimetres. */
const OVER_THE_FEET = 0.026;

/** What is done before the door, with the tool for it. Women spin and sieve, and men mend (people-animals.md, "Who did which work"). */
type Doing = readonly [act: string, tool: string];
const RESTS: readonly Doing[] = [
  ['sit', ''],
  ['talk', ''],
  ['squat', ''],
];
/** An old man has his stick with him, and an old woman her spindle. */
const OLD_MANS: readonly Doing[] = [...RESTS, ['lean', STICK], ['lean', STICK]];
const OLD_WOMANS: readonly Doing[] = [...RESTS, ['spin', 'spindle']];
const WOMENS: readonly Doing[] = [
  ['spin', 'spindle'],
  ['sieve', 'sieve'],
  ['sit', ''],
];
const MENS: readonly Doing[] = [
  ['mend', ''],
  ['mend', ''],
  ['squat', ''],
];
/** Whoever has wrapped a cloak round them has no hand free. */
const WRAPPED: readonly Doing[] = [
  ['sit', ''],
  ['squat', ''],
  ['stand', ''],
];

const isOldMan = (me: Being): boolean => me.kind.name === 'elder';

class Household extends Company {
  protected override readonly ownHours = true;

  override muster(): void {
    const b = this.building;
    if (!b || b.built < 1) return;
    const n = Math.round(b.people ?? 0);
    // Half of the people work; the others are children, the old, and whoever minds them. In some homes a brother or a
    // manservant lives too: the trades, the fields and the building sites are men's work.
    const pairs = Math.ceil(n * 0.28);
    const grown = pairs + Math.ceil((n - pairs) * 0.4);
    const wished = Math.round(n * 0.38 + scatter(this.seed, 33) - 0.5);
    const men = Math.max(Math.min(grown, 1), Math.min(wished, grown - 1));
    const women = grown - men;
    const young = Math.round((n - men - women) * 0.45);
    const small = Math.floor((n - men - women - young) * 0.6);
    const better = (b.level ?? 1) >= 3;
    this.keep('man', better ? 'man' : 'worker', men);
    this.keep('woman', better ? 'woman' : 'workwoman', women);
    this.keep('young', scatter(this.seed, 31) < 0.5 ? 'boy' : 'girl', young);
    this.keep('child', 'child', small);
    this.keep('old', scatter(this.seed, 32) < 0.45 ? 'elder' : 'crone', n - men - women - young - small);
  }

  /** What somebody of the house wears who does not work: by the rank of the home, its master and mistress better than the others. */
  override outfit(me: Being): Wear {
    const rank = rankOf(me);
    const man = me.role === 'man';
    if (me.n === 0 && (man || me.role === 'woman')) {
      // The mayor of a town of the seventh age lives in a home of the fourth rank.
      if (rank >= 5 || (rank === 4 && this.town.age === 7)) return 'noble';
      if (man && rank === 4) return 'office';
    }
    return man && rank >= 3 ? 'good' : 'town';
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

  /** Changes for what comes next, if what one has on will not do for it; nobody does that in the street. */
  private *dresses(me: Being, home: Building, wear: Wear): Row {
    if (this.town.isDressed(me, wear)) return;
    yield* this.inside(me, home);
    this.town.wear(me, wear);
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
    const { town } = this;
    const b = town.building(job);
    if (job !== FIELDS && !b) return;
    yield* this.dresses(me, home, b ? wornAt(town, me, b) : me.role === 'man' ? 'toil' : 'town');
    const on = (): boolean => me.hour < until && handsOf(town).jobOf(me) === job;
    const ended = yield* b ? atWork(town, me, b, on) : fieldsOf(town).work(me, on);
    if (b) handsOf(town).leaves(me, b);
    if (ended === 'nothing') yield* this.aboutTheHouse(me, home);
    else if (ended === 'cutOff') yield* this.cutOff(me, home);
  }

  /** Eats, and sleeps a little, in the shade that is nearest, or at home when that is near. */
  private *noon(me: Being, home: Building, until: number): Row {
    const near = me.distanceTo(home.x + 1, home.y + 1) < 7;
    const shade = near && me.dice.chance(0.6) ? null : this.near(me, 'shade', 7, { roam: 0.2 });
    if (shade) {
      yield go(shade, 'shade', { near: 0.15 });
      me.empties();
      yield stay('eat', me.dice.between(4, 8), 'eat');
      while (me.hour < until)
        yield stay(me.dice.chance(0.6) ? 'squat' : 'sleep', me.dice.between(6, 14), 'shade');
      return;
    }
    if (near) yield* this.inside(me, home);
    me.empties();
    yield stay('eat', 6, 'eat');
    if (me.hour < until) yield stayTill('squat', until, 'rest');
  }

  /** To the well or the river and back, with a full jar on the way home and never on the way out. */
  private *fetchWater(me: Being, home: Building): Row {
    const at = this.waterFor(me, home);
    if (!at) return;
    yield* this.dresses(me, home, this.outfit(me));
    me.empties();
    me.carry('jar', 'hands');
    let there: boolean = yield go(at, 'water', { near: at.down ? 0.2 : 0.12 });
    if (there && at.down) there = yield* this.downTheBank(me, at);
    else if (there) yield* this.fills(me, at.face, at.well);
    yield goInto(home, there ? 'waterHome' : 'home');
    me.putDown();
    yield stay('pour', me.dice.between(2, 4), 'home');
  }

  /** Pushes the jar under at the water's edge, or draws a bucket up the well; the young only squat there, and carry it before them. */
  private *fills(me: Being, face: number, well = false): Row {
    me.putDown();
    const grown = me.role !== 'young';
    if (!grown) yield stay('squat', me.dice.between(4, 7), 'scoop', { face });
    else if (well) yield stay('draw', me.dice.between(6, 9), 'scoop', { face });
    else {
      me.hold('pot');
      yield stay('fill', FILLED, 'scoop', { face });
      me.hold('');
    }
    me.carry('jar', grown ? 'shoulder' : 'hands');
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
      // Where the way meets the river aslant, one turns to the water and goes the last hand's breadths straight to it.
      let brink = this.brinkBeside(me);
      for (let n = 0; brink && !brink.free && n < 5; n++) {
        // The others leave no room at the water yet.
        yield stay('stand', me.dice.between(3, 5), 'water', { face: brink.face });
        brink = this.brinkBeside(me);
      }
      if (brink?.free && Math.hypot(brink.x - me.x, brink.y - me.y) > A_HAND)
        yield go({ ...brink, way: [brink] }, 'water', { near: 0.02, pace: 0.6, trodden: true });
      yield* this.fills(me, brink?.face ?? way.foot.face);
      const up = { ...way.top, way: way.back };
      yield go(up, 'waterHome', { near: 0.2, pace: 0.75, face: null, trodden: true });
      return true;
    }
    return false;
  }

  /** The nearest free place right before the water, or a taken one, for somebody on dry ground less than a tile from it. */
  private brinkBeside(me: Being): (Spot & { free: boolean }) | null {
    const { town } = this;
    let nearest: (Spot & { free: boolean }) | null = null;
    for (let far = A_HAND; far <= 0.8; far += A_HAND)
      for (let k = 0; k < 24; k++) {
        const face = (k / 12) * Math.PI;
        const [cx, cy] = [Math.cos(face), Math.sin(face)];
        if (town.land.depthAt(me.x + cx * far, me.y + cy * far) <= 0) continue;
        const more = Math.max(0, far - BEFORE_THE_BRINK);
        const spot = { x: me.x + cx * more, y: me.y + cy * more, face, free: more <= A_HAND };
        // Where others squat at the brink one steps past them on the wet sand, but not into the river.
        if (town.land.depthAt(spot.x, spot.y) > OVER_THE_FEET) continue;
        if (spot.free || !town.taken(spot.x, spot.y, 0.1, me)) return { ...spot, free: true };
        nearest ??= spot;
      }
    return nearest;
  }

  /** The nearer of a well and the river: `down` where a way down its bank begins. */
  private waterFor(me: Being, home: Building): (Spot & { down?: boolean; well?: boolean }) | null {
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
    const face = Math.atan2(well.y + well.h / 2 - spot.y, well.x + well.w / 2 - spot.x);
    return { ...spot, face, well: true };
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
    const doings =
      me.role === 'man' ? MENS : me.role === 'woman' ? WOMENS : isOldMan(me) ? OLD_MANS : OLD_WOMANS;
    yield* this.beforeTheDoor(me, home, doings);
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
    me.empties();
    yield go(spot, 'play', { pace: runs ? 2.2 : 0.9, near: 0.2 });
    const small = me.role === 'child';
    const juggles = me.kind.name === 'girl' && town.age === JUGGLES;
    const act = me.dice.pick(['toss', 'jump', 'squat', 'stand', small ? 'dig' : juggles ? 'juggle' : 'toss']);
    if (act === 'juggle') me.hold('balls');
    yield stay(act, me.dice.between(4, act === 'jump' ? 7 : 14), 'play');
    me.hold('');
  }

  private *evening(me: Being, home: Building): Row {
    if (me.hour < 19.5 && this.town.weather.heat > -0.5 && me.dice.chance(0.7)) {
      yield* this.beforeTheDoor(me, home, isOldMan(me) ? OLD_MANS : RESTS);
      return;
    }
    yield* this.inside(me, home);
    yield stay('eat', me.dice.between(6, 12), 'eat');
    if (me.hour < 20 && me.hour > 15) yield stayTill('sit', 20.1, 'rest');
  }

  private *beforeTheDoor(me: Being, home: Building, doings: readonly Doing[]): Row {
    const { town } = this;
    const door = town.places.door(home);
    const heat = town.heatFor(me);
    const wraps = heat < COLD.below && me.role !== 'young' && scatter(me.seed, 24) < COLD.share;
    yield* this.dresses(me, home, wraps ? 'cold' : this.outfit(me));
    const hot = heat > 0.3;
    const shade = hot
      ? town.places.near('shade', door.outX, door.outY, me.dice, { reach: 3, by: 'person', room: 0.12 })
      : null;
    const spot = shade ?? town.spotAround(me, door.outX, door.outY, 0.8, 0.05);
    if (!spot) {
      yield* this.inside(me, home);
      yield stay('sit', me.dice.between(10, 20), 'house');
      return;
    }
    me.empties();
    // Under a cloak no hand is free, for a stick neither.
    const stick = isOldMan(me) && !wraps;
    if (stick) takesStick(me);
    yield go(spot, 'doorstep', { near: 0.12 });
    const [act, tool] = me.dice.pick(wraps ? WRAPPED : doings);
    me.empties();
    me.hold(tool);
    yield stay(act, me.dice.between(15, 40), 'doorstep', { face: door.face + Math.PI });
    me.empties();
    if (stick) takesStick(me);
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
    const there: boolean = yield goInto(home, 'home');
    me.empties();
    if (there) return;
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
    // Of whoever carries something it is said what that is: `sack` of the load `sack-shoulder`.
    const load = me.why === 'carry' ? me.load?.name.split('-')[0] : undefined;
    const drawing = at && this.town.places.drawingOf(at);
    const names = at && drawing && namesOfWork(at.type, drawing, at.built < 1 && at.stage === undefined);
    return { lines, ...(names ? { at: names } : {}), ...(load ? { act: load } : {}) };
  }
}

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
