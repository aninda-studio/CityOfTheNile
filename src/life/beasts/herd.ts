// SPDX-License-Identifier: GPL-3.0-or-later
//
// The herd of a pasture. At sunrise the herdsman opens the gate and goes before, the beasts come after him as
// they please; they graze scattered, go to the water at noon, lie in the shade and chew, graze again and are
// home before dark, in one long string with the boy behind the last. While the river is up they stand on
// high ground and are fed from bundles.
//
// Kinds and numbers: docs/research/visual/people-animals.md 4 (sheep much commoner than goats in the first
// villages; long-horned cattle; donkeys in numbers from the third mission on). The course of the day:
// docs/research/life/day-and-year.md 1.4 and weather-and-people.md 2.8.
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { Alarm } from '../needs';
import type { Door, Spot } from '../places';
import { follow, go, goInto, type Row, stay, waitFor } from '../steps';
import type { BeingCard } from '../types';

/** How many of each kind a well kept pasture has in the age of each mission. */
const HERD: readonly Readonly<Partial<Record<Beast, number>>>[] = [
  { cow: 3, calf: 1, sheep: 6, goat: 2 },
  { cow: 4, calf: 1, sheep: 4, goat: 2 },
  { cow: 4, ox: 1, calf: 1, sheep: 2, goat: 3, donkey: 1 },
  { cow: 5, ox: 1, calf: 1, goat: 2, sheep: 1, donkey: 1 },
  { cow: 5, ox: 1, calf: 2, goat: 2, sheep: 1, donkey: 1 },
  { cow: 3, ox: 1, calf: 1, goat: 3, donkey: 1 },
  { cow: 5, ox: 1, calf: 1, goat: 2, sheep: 2, donkey: 1 },
  { cow: 5, ox: 2, calf: 2, sheep: 2, goat: 1, donkey: 1 },
];
const BEASTS = ['cow', 'ox', 'calf', 'donkey', 'sheep', 'goat'] as const;
type Beast = (typeof BEASTS)[number];

/** What the herd is about, the same for all of it. */
type Stage = 'pen' | 'graze' | 'water' | 'rest' | 'high';

/** Tiles from the pasture in which it looks for grass; and how far apart it grazes. */
const RANGE = 15;
const SCATTER = 2.6;
/** What a beast goes on with while it makes up its mind to follow. */
const CALM: ReadonlySet<string> = new Set(['chew', 'lie', 'graze', 'feed']);

export class Herd extends Company {
  stage: Stage = 'pen';
  /** Rises with every change of mind, so that everybody sees that something new is on. */
  turn = 0;
  /** The middle of the place where it is or is going. */
  place: Spot | null = null;

  override muster(): void {
    const b = this.building;
    if (!b || b.built < 1) return;
    const men = Math.min(2, Math.round(b.staff));
    // Without people it is let run down; it is not gone from one day to the next.
    const kept = b.paused ? 0.4 : men === 0 ? 0.6 : 1;
    const herd = HERD[this.town.age - 1];
    this.keep('herdsman', 'herdsman', men > 0 ? 1 : 0);
    this.keep('boy', 'boy', men > 1 ? 1 : 0);
    for (const kind of BEASTS) this.keep(kind, kind, Math.ceil((herd[kind] ?? 0) * kept));
  }

  // ---------------------------------------------------------------- what the herd as a whole is about

  override think(): void {
    const wanted = this.stageNow();
    if (wanted !== this.stage) this.turnTo(wanted);
    // Water has come to where it stands, or the grass is under the plough: somewhere else.
    else if (this.place && this.stage !== 'pen' && !this.town.dry(this.place.x, this.place.y))
      this.turnTo(wanted);
  }

  private stageNow(): Stage {
    const { town, clock } = this;
    if (town.flood && !this.member('herdsman')) return 'pen';
    if (!clock.between(5.6, 17.4)) return 'pen';
    if (!this.member('herdsman')) return 'pen';
    if (town.flood) return 'high';
    // In the great heat it is at the water by ten and rests until three; in winter it hardly rests at all.
    const hot = Math.max(0, town.weather.heat);
    if (clock.between(11.4 - hot, 12.6 - hot * 0.6)) return 'water';
    if (clock.between(12.6 - hot * 0.6, 13.4 + hot * 1.6)) return 'rest';
    return 'graze';
  }

  private turnTo(stage: Stage): void {
    const { town } = this;
    const from = this.place ?? this.gate();
    const place = stage === 'pen' ? this.gate() : this.findPlace(stage, from);
    // No water, shade or grass in reach: it stays where it is.
    if (!place) return;
    this.stage = stage;
    this.place = place;
    this.turn++;
    for (const m of this.members) {
      // The beasts notice one after another that the herdsman has gone. Before the water all turn at once.
      if (m.role === 'herdsman' || (m.step?.do === 'go' && !town.dry(m.step.x, m.step.y))) town.thinkAgain(m);
    }
  }

  private findPlace(stage: Stage, from: Spot | Door): Spot | null {
    const { town } = this;
    const dice = (this.member('herdsman') ?? this.members[0])?.dice;
    if (!dice) return null;
    const home = this.gate();
    const by = 'herd' as const;
    if (stage === 'water')
      return town.places.near('bank', from.x, from.y, dice, { reach: 26, by, roam: 0.1 });
    if (stage === 'rest')
      return town.places.near('shade', from.x, from.y, dice, { reach: 12, by, roam: 0.15 }) ?? this.place;
    if (stage === 'high') {
      const up = town.places.near('high', home.x, home.y, dice, {
        reach: RANGE,
        by,
        roam: 0.2,
        quiet: 2,
        least: 2,
      });
      return up ?? town.places.near('high', home.x, home.y, dice, { reach: RANGE, by, roam: 0.2 });
    }
    // Every day another pasture ground, not right at the houses.
    const wish = { reach: RANGE, by, roam: 0.75, quiet: 3, least: 3 };
    return (
      town.places.near('grazing', home.x, home.y, dice, wish) ??
      town.places.near('open', home.x, home.y, dice, { ...wish, reach: 10, quiet: 1 })
    );
  }

  private gate(): Door {
    const b = this.building;
    if (b) return this.town.places.door(b);
    const { x, y } = this.members[0] ?? { x: 1, y: 1 };
    return { x, y, face: 0, outX: x, outY: y };
  }

  // ---------------------------------------------------------------- the people

  override *live(me: Being): Row {
    if (me.role === 'herdsman') yield* this.herd(me);
    else if (me.role === 'boy') yield* this.mind(me);
    else yield* this.beast(me);
  }

  /** The herdsman goes before, waits until they are there, and has his eye on them. */
  private *herd(me: Being): Row {
    const { place, stage, turn } = this;
    const same = (): boolean => this.turn === turn;
    if (stage === 'pen' || !place) {
      yield* this.atHome(me);
      return;
    }
    if (me.hidden) yield waitFor(() => false, 1.5, 'stand', 'gate');
    yield go(this.besideHerd(me, place), stage, { near: 0.3 });
    if (stage === 'water') yield stay('drink', 3, 'drink');
    while (same()) {
      yield stay(
        me.dice.chance(0.5) ? 'lean' : 'squat',
        me.dice.between(8, 20),
        stage === 'rest' ? 'shade' : 'mind',
        {
          until: () => !same(),
        },
      );
      if (!same() || stage === 'rest') continue;
      // Now and then he goes round to another side.
      if (me.dice.chance(0.4)) yield go(this.besideHerd(me, place), 'mind', { near: 0.3, pace: 0.7 });
    }
  }

  /** The boy comes last, and fetches those who have strayed. */
  private *mind(me: Being): Row {
    const { place, stage, turn } = this;
    if (stage === 'pen' || !place) {
      yield* this.atHome(me);
      return;
    }
    // He goes when the last beast is out of the gate.
    yield waitFor(
      () => this.turn !== turn || this.onTheWay() === 0 || this.inPen() === 0,
      25,
      'stand',
      'gate',
    );
    const last = this.hindmost();
    if (last) yield follow(last, 30, 'drive', { behind: 0.7, until: () => this.onTheWay() === 0 });
    yield go(this.besideHerd(me, place), stage, { near: 0.3 });
    while (this.turn === turn) {
      const stray = this.stray(place);
      if (stray && stage === 'graze') yield follow(stray, 5, 'drive', { behind: 0.7 });
      else
        yield stay(me.dice.pick(['sit', 'play', 'squat']), me.dice.between(6, 16), 'mind', {
          until: () => this.turn !== turn,
        });
    }
  }

  private *atHome(me: Being): Row {
    const b = this.building;
    if (!b) return;
    // The last one in shuts the gate.
    if (!me.hidden) yield waitFor(() => this.onTheWay() === 0, 40, 'lean', 'gate');
    yield goInto(b, 'home');
    const { turn } = this;
    yield waitFor(() => this.turn !== turn, 60, 'sleep', 'sleep');
  }

  /** A place at the rim of the herd to watch it from. */
  private besideHerd(me: Being, place: Spot): { x: number; y: number; face?: number } {
    const { town } = this;
    for (let k = 0; k < 8; k++) {
      const a = me.dice.roll() * Math.PI * 2;
      const r = this.stage === 'graze' ? SCATTER + 0.3 : 0.9;
      const x = place.x + Math.cos(a) * r;
      const y = place.y + Math.sin(a) * r;
      if (town.ways.open('person', x, y) && town.dry(x, y) && !town.taken(x, y, 0.15))
        return { x, y, face: a + Math.PI };
    }
    return town.spotAround(me, place.x, place.y, SCATTER) ?? place;
  }

  // ---------------------------------------------------------------- the beasts

  private *beast(me: Being): Row {
    const { place, stage, turn } = this;
    const b = this.building;
    const same = (): boolean => this.turn === turn;
    if (stage === 'pen' || !place) {
      if (b) yield* this.inThePen(me, same);
      else yield stay('stand', 5, 'stand');
      return;
    }
    // The bold go first, right behind the man; the slow are called twice.
    yield waitFor(
      () => !same(),
      1 + (1 - me.temper.bold) * 7,
      CALM.has(me.actName) ? me.actName : 'stand',
      'gate',
    );
    if (!same()) return;
    if (stage === 'water') yield* this.toTheWater(me, place, same);
    else if (stage === 'rest') yield* this.inTheShade(me, place, same);
    else yield* this.onTheGrass(me, place, same);
  }

  private *inThePen(me: Being, same: () => boolean): Row {
    const b = this.building;
    if (!b) return;
    const spot = this.town.places.within(b, this.members.indexOf(me));
    if (me.doorOf?.id !== b.id || me.hidden) yield go(spot, 'pen', { into: b });
    while (same()) {
      const act = me.dice.chance(0.65) ? 'chew' : me.dice.chance(0.5) ? 'sleep' : 'stand';
      yield stay(act, me.dice.between(12, 30), act, { until: () => !same() });
    }
  }

  /** A few mouthfuls, a step or two, and now and then across to another patch. */
  private *onTheGrass(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const act = this.stage === 'high' ? 'feed' : 'graze';
    const radius = this.stage === 'high' ? 1.5 : SCATTER;
    const first = town.spotAround(me, place.x, place.y, radius);
    if (first) yield go(first, this.stage, { near: 0.2 });
    while (same()) {
      const full = me.needs.hunger < 0.1;
      if (full && me.dice.chance(0.3))
        yield stay('chew', me.dice.between(10, 25), 'chew', { until: () => !same() });
      else yield stay(act, me.dice.between(5, 14), act, { until: () => !same() });
      if (!same()) return;
      const far = me.distanceTo(place.x, place.y) > radius + 0.6 || me.dice.chance(0.15);
      const next = far ? town.spotAround(me, place.x, place.y, radius) : this.nextBite(me);
      if (next) yield go(next, act, { pace: far ? 0.8 : 0.45, near: 0.1 });
    }
  }

  /** The next mouthful lies a little before it, rarely behind. */
  private nextBite(me: Being): { x: number; y: number } | null {
    for (let k = 0; k < 4; k++) {
      const a = me.heading + (me.dice.roll() - 0.5) * (1.2 + k);
      const r = me.length * 0.5 + me.dice.between(0.05, 0.35);
      const x = me.x + Math.cos(a) * r;
      const y = me.y + Math.sin(a) * r;
      const cost = this.town.ways.cost('herd', x, y);
      if (cost > 0 && cost < 60 && !this.town.taken(x, y, me.room)) return { x, y };
    }
    return null;
  }

  /** They stand side by side at the edge, as many as find room; the others wait until one has done. */
  private *toTheWater(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const bank = town.places.near('bank', place.x, place.y, me.dice, {
      reach: 5,
      by: 'herd',
      room: me.breadth,
      roam: 0.3,
    });
    const wait = town.spotAround(me, place.x, place.y, 2.2);
    if (!bank) {
      if (wait) yield go(wait, 'water', { near: 0.2 });
      yield stay('stand', 6, 'wait', { until: () => !same() });
      return;
    }
    yield go(bank, 'water', { near: 0.12 });
    yield stay('drink', me.dice.between(4, 9), 'drink', { face: bank.face });
    // It makes room at once.
    if (wait) yield go(wait, 'aside', { near: 0.2, pace: 0.8 });
    while (same())
      yield stay(me.dice.pick(['stand', 'chew']), me.dice.between(5, 15), 'rest', { until: () => !same() });
  }

  private *inTheShade(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const hot = town.weather.heat > 0;
    const wish = { reach: 5, by: 'herd' as const, room: me.room, roam: 0.3 };
    const shade = hot ? town.places.near('shade', place.x, place.y, me.dice, wish) : null;
    const spot = shade ?? town.spotAround(me, place.x, place.y, 1.8);
    if (spot) yield go(spot, shade ? 'shade' : 'rest', { near: 0.15 });
    while (same()) {
      const lies = me.dice.chance(0.4 + 0.4 * (1 - me.temper.lively));
      yield stay(lies ? 'chew' : 'stand', me.dice.between(10, 30), shade ? 'shade' : 'rest', {
        until: () => !same(),
      });
    }
  }

  // ---------------------------------------------------------------- one for another

  /**
   * They know the people of the town: driven or in the pen they mind nobody, and at grass they look up when
   * somebody comes close. Only the calf runs, and then only a little way, to its mother.
   */
  override startled(me: Being, _by: Being, alarm: number): Row | 'calm' {
    if (me.step?.do !== 'stay' || alarm < Alarm.Flee || this.stage === 'pen') return 'calm';
    const cow = me.role === 'calf' ? this.member('cow') : undefined;
    return cow ? toMother(cow) : lifted(me);
  }

  private isBeast(m: Being): boolean {
    return m.role !== 'herdsman' && m.role !== 'boy';
  }

  private onTheWay(): number {
    const { turn } = this;
    const why = this.stage === 'pen' ? 'pen' : this.stage;
    return turn === 0 ? 0 : this.count((m) => this.isBeast(m) && m.step?.do === 'go' && m.step.why === why);
  }

  private inPen(): number {
    return this.count((m) => this.isBeast(m) && m.door !== null);
  }

  private hindmost(): Being | undefined {
    const { place } = this;
    if (!place) return undefined;
    let last: Being | undefined;
    let far = 0;
    for (const m of this.members) {
      if (!this.isBeast(m) || m.leaving) continue;
      const d = m.distanceTo(place.x, place.y);
      if (d <= far) continue;
      far = d;
      last = m;
    }
    return last;
  }

  private stray(place: Spot): Being | undefined {
    const last = this.hindmost();
    return last && last.distanceTo(place.x, place.y) > SCATTER + 1.5 ? last : undefined;
  }

  override card(me: Being): Partial<BeingCard> {
    if (!this.isBeast(me)) return { sources: [] };
    return { lines: [{ key: 'life.line.herd', args: { n: this.count((m) => this.isBeast(m)) } }] };
  }
}

function* lifted(me: Being): Row {
  yield stay('alert', me.dice.between(1.5, 3), 'alert');
}

function* toMother(cow: Being): Row {
  yield follow(cow, 4, 'mother', { behind: 0, side: 0.25 });
}

export const HERDS: CompanyKind = {
  name: 'herds',
  staffs: ['pasture'],
  sites: (town) => town.buildings('pasture').map((b) => b.id),
  found: (town, site, sort) => new Herd(town, site, sort),
};
