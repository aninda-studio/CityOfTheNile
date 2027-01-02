// SPDX-License-Identifier: GPL-3.0-or-later
//
// Bands of wild beasts on foot: gazelles at the edge of the sand, hartebeest on the wet grass, ibex below the
// rocks, wild cattle at the reeds. They feed in the cool hours and lie through the heat, one of them always
// with its head up; they come to the river when the water is low. From ground to ground they go in a loose
// file. From a man who comes they walk off in good time; when he is too near they are gone, each kind in its
// own way. A band that is driven off twice, or finds no quiet ground, goes back to where it came from and is
// not seen again that day.
//
// Which kind, where, how many and when: roams.ts, from docs/research/life/animals-wild.md.
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { kindOf } from '../kinds';
import { G } from '../land';
import { Alarm } from '../needs';
import type { Spot } from '../places';
import { scatter } from '../scatter';
import { follow, go, type Row, type Step, stay, waitFor } from '../steps';
import { OF_A_BAND, temperAmong, together } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import { type Food, GREEN, grows, type Hours, nextBite, towards, within } from './common';
import { type Ground, groundNear, tilesOf } from './grounds';
import { inSeason, type Season, shareOf, visits } from './presence';

/** How one kind lives between the desert and the river. */
export interface Roams {
  /** Its name among the kinds (kinds/wild.ts), which is also that in the table of which kind is met when. */
  readonly kind: string;
  readonly group: readonly [few: number, many: number];
  /** Young ones: their kind, how many to one that is grown, and the months in which they are small. */
  readonly young?: { readonly kind: string; readonly share: number; readonly year: Season };
  /** Tiles of its ground that one band wants, and the most bands on a map. */
  readonly each: number;
  readonly most: number;
  readonly grounds: readonly Ground[];
  /** At least so far from houses, in tiles. */
  readonly quiet: number;
  /** When it comes to the river. */
  readonly drinks?: { readonly year?: Season; readonly at: readonly Hours[] };
  /** When it feeds in the hot months; in mild weather it feeds all day, unless it is one that keeps to its hours. */
  readonly feeds: readonly Hours[];
  readonly keepsHours?: boolean;
  /** How it takes its food. */
  readonly bite: 'graze' | 'browse' | 'root' | 'peck';
  /** How far they stand from the middle of the band, tiles, and seconds on one ground. */
  readonly spread: number;
  readonly stays: readonly [least: number, most: number];
  /**
   * Off like a shot, all at once; in one file behind the first; or it stands and faces who comes, and gives way
   * only when he is very near.
   */
  readonly fright: 'scatter' | 'file' | 'faces';
}

type Stage = 'feed' | 'rest' | 'water';

/** Hours in which a band feeds as long as it is not hot. */
const MILD: readonly Hours[] = [[5.5, 18.5]];
/** Heat from which on it keeps to the cool hours. */
const HOT = 0.2;
const FAR = 60;
/** Seconds for which a band that was driven off stays away, most of a day; and for which one of them keeps watch. */
const AWAY = 150;
const WATCH = 14;
/** Driven off a second time within so many seconds, it goes for good. */
const AGAIN = 100;
/** Seconds for which nobody who comes nearer makes them choose another way than the one they are walking. */
const ON_THE_WAY = 14;
/** Seconds between one and the next when they walk off from somebody, and how much faster than at their food. */
const AFTER_ANOTHER = 0.3;
const BRISK = 1.6;
/**
 * The file in which they go to other ground: clear tiles between one and the next, and behind which the last hangs
 * back; how far to the side one may keep; how often somebody stops and looks back. [guess]
 */
const FILE = { gap: [0.05, 0.75], lags: [1.2, 2.6], side: 0.32, looksBack: 0.1 } as const;
/** So near to its place each leaves the file and goes to its own spot. */
const NEARLY_THERE = 1.8;
/** Tiles that they would rather walk than have one person more about their ground. */
const CALM = 14;
/** Faster than any of them: each runs as fast as its kind can. */
const FULL_SPEED = 40;
/** What the game of the desert lives on: scrub, and the dry grass and stubble at its edge. It does not go into the reeds. */
const DESERT: Food = new Set([G.Sand, G.Grass, G.Stubble]);
/** For those who live on the rocks, for the ostrich that picks up seeds, and where any of them stands or lies. */
const LEDGES: Food = new Set([...DESERT, G.Rock]);
const PICKS: Food = new Set([...DESERT, G.Bare]);
const DRY_LAND: ReadonlySet<number> = new Set([...LEDGES, ...PICKS, G.Trees]);

export class Band extends Company {
  stage: Stage = 'feed';
  place: Spot | null = null;
  /** Rises each time that all of them set out for another place. */
  moves = 0;
  private bored = 0;
  private watchman = 0;
  private watchTill = 0;
  private flees = false;
  /** Until this second they are gone from the map; when they last fled, and when they last walked off. */
  private awayTill = -1;
  private fledAt = Number.NEGATIVE_INFINITY;
  private wentAt = Number.NEGATIVE_INFINITY;
  /** Where they leave the map together. */
  private exit: { x: number; y: number } | null = null;
  /** Where he was from whom they last walked off or fled. */
  private threat = { x: 0, y: 0 };

  constructor(
    town: Town,
    site: number,
    sort: CompanyKind,
    readonly habit: Roams,
  ) {
    super(town, site, sort);
  }

  override muster(): void {
    const { habit, town, seed } = this;
    if (town.seconds < this.awayTill) return;
    const [few, many] = habit.group;
    if (!this.place && !this.moveOn(0)) return;
    const n = few + Math.floor((many - few + 0.99) * scatter(seed, 12) ** 1.3);
    this.keep('grown', habit.kind, n);
    const { young } = habit;
    if (young) this.keep('young', young.kind, inSeason(town.day, [young.year]) ? n * young.share : 0);
  }

  // ---------------------------------------------------------------- the band as a whole

  override think(): void {
    const { town, habit } = this;
    if (this.members.length === 0 || town.seconds < this.awayTill) return;
    const stage = this.stageNow();
    this.changeWatch();
    if (stage !== this.stage) {
      const before = this.stage;
      this.stage = stage;
      // Whoever has eaten lies down where it is, or in the shade near by. To the river and back it is a walk.
      if (stage !== 'rest' || town.weather.heat > HOT || before === 'water') this.moveOn(0);
      else this.moves++;
    } else if (this.place && habit.quiet > 0 && !this.lies(this.place)) this.moveOn(3);
    else if (stage === 'feed' && town.seconds > this.bored) this.moveOn(4);
  }

  private stageNow(): Stage {
    const { habit, town, clock } = this;
    const { drinks } = habit;
    if (drinks && (!drinks.year || inSeason(town.day, [drinks.year])) && within(clock, drinks.at))
      return 'water';
    return within(clock, habit.keepsHours || town.weather.heat > HOT ? habit.feeds : MILD) ? 'feed' : 'rest';
  }

  /** Whether a place is still good: dry, and no house has been built beside it. */
  private lies(at: Spot): boolean {
    const { land } = this.town;
    const i = land.tile(at.x, at.y);
    return i >= 0 && land.soon[i] < 0.02 && land.quiet[i] >= Math.min(3, this.habit.quiet);
  }

  /** Chooses other ground, at least so far off, and off the way of whoever has frightened it, on foot or in flight. */
  private moveOn(least: number, from?: Being, flees = false): boolean {
    const { habit, town, stage, dice } = this;
    const { w, h } = town.land;
    const x = this.place?.x ?? dice.between(0.05, 0.95) * w;
    const y = this.place?.y ?? dice.between(0.05, 0.95) * h;
    const by = kindOf(habit.kind).walker;
    const wish = { reach: FAR, roam: 0.5, quiet: habit.quiet, least: this.place ? least : 0, by, calm: CALM };
    const list: readonly Ground[] =
      stage === 'water'
        ? ['bank']
        : stage === 'rest' && town.weather.heat > HOT
          ? ['shade', ...habit.grounds]
          : habit.grounds;
    let best: Spot | null = null;
    let most = Number.NEGATIVE_INFINITY;
    for (const ground of list) {
      for (let k = from ? 6 : 1; k > 0; k--) {
        const spot = groundNear(town, ground, x, y, dice, wish);
        if (!spot) break;
        const value = from ? from.distanceTo(spot.x, spot.y) - Math.hypot(spot.x - x, spot.y - y) * 0.4 : 0;
        if (value <= most) continue;
        most = value;
        best = spot;
      }
      if (best) break;
    }
    if (!best) return false;
    this.place = best;
    this.moves++;
    this.flees = flees;
    this.bored = town.seconds + dice.between(habit.stays[0], habit.stays[1]);
    return true;
  }

  /** They have been driven off: over the edge of the map, one behind the other, and nobody comes back for a while. */
  private leave(): void {
    const { town } = this;
    this.awayTill = town.seconds + AWAY;
    this.place = null;
    const first = this.members[0];
    this.exit = first ? town.edgeFrom(first.kind.walker, first.x, first.y) : null;
    for (const m of this.members) town.dismiss(m);
  }

  override *depart(me: Being): Row {
    const { town, exit } = this;
    const fled = town.seconds < this.fledAt + 4;
    if (fled) yield waitFor(() => false, this.members.indexOf(me) * 0.35, 'alert', 'alert');
    const to = exit && town.reaches(me, exit.x, exit.y) ? exit : town.edgeNear(me);
    yield go(to, 'away', { near: 0.4, pace: fled ? FULL_SPEED : 1 });
  }

  // ---------------------------------------------------------------- one of them

  override arrive(me: Being): void {
    const { town } = this;
    const { x, y } = this.place ?? me;
    town.putAtEdge(me, x + me.dice.between(-1.5, 1.5), y + me.dice.between(-1.5, 1.5));
  }

  override *live(me: Being): Row {
    const { place, moves, habit, stage } = this;
    if (!place) {
      yield stay('stand', 3, 'stand');
      return;
    }
    const same = (): boolean => this.moves === moves;
    const mother = me.role === 'young' ? this.motherOf(me) : undefined;
    // Whoever has just come in over the edge goes on to its place too, however near that is.
    if (me.claimX < 0 || me.distanceTo(place.x, place.y) > habit.spread + 0.6) {
      const spot = this.town.spotAround(me, place.x, place.y, habit.spread, 0.08, this.stands) ?? place;
      if (this.flees) yield* this.flee(me, spot, same);
      else if (me.skips > 0) yield go(spot, stage, { near: 0.25 });
      // The young go beside their mothers, wherever these are in the file.
      else if (!mother || me.claimX < 0) yield* this.walks(me, spot, same);
    }
    if (mother) yield* this.byMother(me, mother, same);
    else if (stage === 'water') yield* this.toTheWater(me, place, same);
    else if (stage === 'rest') yield* this.atRest(me, same);
    else yield* this.feeding(me, place, same);
  }

  /** The beasts of the river land want grass; those of the desert live on its scrub, and find it on the ledges too. */
  private get eats(): Food {
    if (!this.ofTheDesert) return GREEN;
    if (this.habit.grounds[0] === 'cliff') return LEDGES;
    return this.habit.bite === 'peck' ? PICKS : DESERT;
  }

  private get ofTheDesert(): boolean {
    const [first] = this.habit.grounds;
    return first === 'cliff' || first === 'desert' || first === 'desertEdge';
  }

  /** Where they stand and lie: those of the river land anywhere. */
  private get stands(): ReadonlySet<number> | null {
    return this.ofTheDesert && this.stage !== 'water' ? DRY_LAND : null;
  }

  private motherOf(me: Being): Being | undefined {
    return this.member('grown', me.n) ?? this.member('grown');
  }

  /** In what order they go to the ground that they have chosen last, and who of them is on the way there. */
  private file: readonly Being[] = [];
  private fileFor = -1;
  private readonly walking = new Set<number>();
  private inOrder(hurry: boolean): readonly Being[] {
    const { place, members, moves } = this;
    if (this.fileFor !== moves && place) {
      this.fileFor = moves;
      this.walking.clear();
      const far = (m: Being): number => m.distanceTo(place.x, place.y);
      const all = members.filter((m) => m.role === 'grown' && !m.leaving).sort((a, b) => far(a) - far(b));
      // The oldest of those in front leads; from somebody who comes, whoever is farthest on.
      const front = all.slice(0, hurry ? 1 : Math.ceil(all.length / 2));
      const first = front.reduce((a, b) => (b.n < a.n ? b : a), front[0] as Being);
      const rest = all.filter((m) => m !== first);
      // One has always one mouthful more to take.
      if (rest.length > 2 && !hurry) rest.push(...rest.splice(Math.floor(this.dice.roll() * rest.length), 1));
      this.file = first ? [first, ...rest] : [];
    }
    return this.file;
  }

  /**
   * To other ground in a loose file, not in a body. The others feed on until the one before them has passed; here is
   * a gap, there two go almost side by side; the last hangs back, and now and then somebody stops and looks behind.
   */
  private *walks(me: Being, spot: { x: number; y: number }, same: () => boolean): Row {
    const { place, stage, town, walking } = this;
    const { dice } = me;
    const { bite } = this.habit;
    if (!place) return;
    // From somebody who comes the nearest sets out first, and the others as soon as they see it.
    const hurry = town.seconds < this.wentAt + 3;
    const file = this.inOrder(hurry);
    const k = file.indexOf(me);
    const whom = k > 0 ? file[k - 1] : undefined;
    const till = (): boolean => !same() || me.distanceTo(spot.x, spot.y) < NEARLY_THERE;
    if (hurry) yield waitFor(() => !same(), this.nearer(me) * AFTER_ANOTHER, 'alert', 'alert');
    else if (!whom) yield stay('alert', dice.between(0.8, 2.5), 'look', { face: towards(me, place) });
    if (whom) {
      const lags = k > 2 && k === file.length - 1 && !hurry;
      const [least, most] = lags ? FILE.lags : FILE.gap;
      const gap = (me.length + whom.length) / 2 + dice.between(least, most);
      const side = (scatter(me.seed, 45) - 0.5) * 2 * FILE.side;
      const far = (m: Being): number => m.distanceTo(place.x, place.y);
      const goesAhead = (): boolean => walking.has(whom.who) && far(whom) < far(me) - gap * 0.7;
      const waits = (seconds: number): Step => waitFor(() => !same() || goesAhead(), seconds, bite, bite);
      if (!hurry) yield waits(8 + k * 2.5);
      if (same()) walking.add(me.who);
      for (let n = 0; n < 40 && !till() && walking.has(whom.who) && !whom.leaving; n++) {
        if (!goesAhead()) {
          if (hurry) break;
          yield waits(5);
        } else if (!hurry && dice.chance(FILE.looksBack))
          yield stay('alert', dice.between(0.8, 2), 'look', { face: towards(whom, me) });
        else
          yield follow(whom, dice.between(2, 5), stage, {
            behind: gap + dice.between(-0.08, 0.2),
            side: side + dice.between(-0.08, 0.08),
            most: hurry ? me.pace * BRISK : undefined,
            until: till,
          });
      }
    }
    if (!same()) return;
    walking.add(me.who);
    yield go(spot, stage, { near: 0.25, pace: hurry ? BRISK : 1 });
    if (same()) walking.delete(me.who);
  }

  /** How many of them are nearer to whoever has come. */
  private nearer(me: Being): number {
    const { threat } = this;
    const far = me.distanceTo(threat.x, threat.y);
    return this.members.filter((m) => m !== me && m.distanceTo(threat.x, threat.y) < far).length;
  }

  /** The first bounds, the others after it; far off they stop, turn round and look back. */
  private *flee(me: Being, spot: { x: number; y: number }, same: () => boolean): Row {
    const file = this.habit.fright === 'file';
    yield waitFor(
      () => !same(),
      file ? this.members.indexOf(me) * 0.35 : me.dice.between(0, 0.5),
      'alert',
      'alert',
    );
    if (!same()) return;
    yield go(spot, 'flee', { pace: FULL_SPEED, near: 0.4 });
    if (same()) yield stay('alert', me.dice.between(3, 8), 'alert', { face: towards(me, this.threat) });
  }

  /** A few mouthfuls, a step, a look round; and one of them has its head up while the others eat. */
  private *feeding(me: Being, place: Spot, same: () => boolean): Row {
    const { town, habit } = this;
    const food = this.eats;
    const until = (): boolean => !same();
    const { dice } = me;
    while (same()) {
      if (this.watches(me)) {
        yield stay('alert', WATCH, 'watch', { until: () => !same() || !this.watches(me) });
        continue;
      }
      // Where nothing grows it has its head up, and goes on.
      const eats = grows(town, food, me.x, me.y);
      if (eats) yield stay(habit.bite, dice.between(3, 10), habit.bite, { until });
      if (!same()) return;
      if (!eats || dice.chance(0.12)) yield stay('alert', dice.between(1, 2.5), 'look', { until });
      const near = eats && dice.chance(0.88) && me.distanceTo(place.x, place.y) < habit.spread + 0.4;
      const bite = near ? nextBite(me, town, food) : null;
      const next = bite ?? town.spotAround(me, place.x, place.y, habit.spread, 0.08, food);
      // The head stays down for the few steps to the next bite.
      if (next && same())
        yield go(
          next,
          habit.bite,
          bite ? { near: 0.08, pace: 0.5, gait: 'forage', insists: false } : { near: 0.08, pace: 0.8 },
        );
    }
  }

  private watches(me: Being): boolean {
    return this.members.length > 1 && this.watchman === me.who;
  }

  /** Every so often another one lifts its head, or gets up, and keeps watch: whoever is not just on the way. */
  private changeWatch(): void {
    const { members, town } = this;
    if (town.seconds < this.watchTill && this.member('grown')) {
      const now = town.being(this.watchman);
      if (now && now.step?.do === 'stay') return;
    }
    const from = Math.floor(this.dice.roll() * members.length);
    for (let k = 0; k < members.length; k++) {
      const next = members[(from + k) % members.length];
      if (next?.role !== 'grown' || next.step?.do !== 'stay' || next.who === this.watchman) continue;
      this.watchman = next.who;
      this.watchTill = town.seconds + WATCH;
      if (next.step.why !== 'alert') town.thinkAgain(next);
      return;
    }
  }

  /** They lie scattered, chewing, each looking another way; one stands. */
  private *atRest(me: Being, same: () => boolean): Row {
    const until = (): boolean => !same();
    const { dice } = me;
    const night = !this.clock.between(4.5, 20.5);
    while (same()) {
      if (this.watches(me)) yield stay('alert', 8, 'watch', { until: () => !same() || !this.watches(me) });
      else yield stay(night && dice.chance(0.6) ? 'sleep' : 'chew', dice.between(10, 28), 'rest', { until });
    }
  }

  /** Side by side at the edge, never for long and never all at once. */
  private *toTheWater(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const { dice } = me;
    const until = (): boolean => !same();
    yield stay('alert', dice.between(2, 9), 'watch', { until });
    const bank = town.places.near('bank', place.x, place.y, dice, {
      reach: 4,
      by: me.kind.walker,
      room: me.breadth,
      roam: 0.3,
      brink: 0,
    });
    if (bank && same()) {
      yield go(bank, 'water', { near: 0.12 });
      yield stay('drink', dice.between(3, 7), 'drink', { face: bank.face, until });
      const back = town.spotAround(me, place.x, place.y, 2);
      if (back) yield go(back, 'aside', { near: 0.2 });
    }
    while (same()) yield stay('alert', dice.between(3, 8), 'watch', { until });
  }

  /** The young one keeps to its mother's side, lies flat when she grazes, jumps up and runs round her. */
  private *byMother(me: Being, mother: Being, same: () => boolean): Row {
    const { dice } = me;
    const until = (): boolean => !same();
    while (same() && !mother.gone) {
      const roll = dice.roll();
      if (roll < 0.35)
        yield stay('lie', dice.between(6, 14), 'lie', { until: () => !same() || far(me, mother) });
      else if (roll < 0.5) {
        const a = dice.roll() * Math.PI * 2;
        const x = mother.x + Math.cos(a) * 0.9;
        const y = mother.y + Math.sin(a) * 0.9;
        if (this.town.ways.open(me.kind.walker, x, y)) yield go({ x, y }, 'play', { pace: 5, near: 0.2 });
      } else if (roll < 0.7) yield stay('graze', dice.between(2, 5), 'graze', { until });
      yield follow(mother, dice.between(3, 7), 'mother', {
        behind: 0.12,
        side: dice.chance(0.5) ? 0.22 : -0.22,
        until,
      });
    }
  }

  // ---------------------------------------------------------------- a stranger comes

  override startled(me: Being, by: Being, alarm: number): Row | 'again' | 'calm' | null {
    if (alarm < Alarm.Go) return null;
    const { habit, town } = this;
    if (alarm < Alarm.Flee) {
      if (habit.fright === 'faces') return stare(me, by);
      // One has seen it, and they walk off together before it is near.
      if (town.seconds < Math.max(this.wentAt, this.fledAt) + ON_THE_WAY) return 'calm';
      this.wentAt = town.seconds;
      this.threat = { x: by.x, y: by.y };
      if (!this.moveOn(6, by)) return null;
    } else {
      // They are off already.
      if (town.seconds < this.fledAt + 3) return 'calm';
      this.threat = { x: by.x, y: by.y };
      const again = town.seconds < this.fledAt + AGAIN;
      this.fledAt = town.seconds;
      if (again || !this.moveOn(9, by, true)) this.leave();
    }
    for (const m of this.members) if (m !== me) town.thinkAgain(m);
    return 'again';
  }

  override card(me: Being): Partial<BeingCard> {
    const grown = this.members.filter((m) => m.role === 'grown');
    const lines = [
      together(
        'band',
        this.count(() => true),
      ),
    ];
    if (me.role === 'grown') lines.push(...temperAmong(me, grown, OF_A_BAND));
    return { lines };
  }
}

const far = (me: Being, mother: Being): boolean => me.distanceTo(mother.x, mother.y) > 1.6;

/** Wild cattle do not run from a man: they lift their heads and look at him until he goes. */
function* stare(me: Being, by: Being): Row {
  yield stay('alert', me.dice.between(5, 9), 'face', { face: towards(me, by) });
}

/** The company kind of a way of living: so many bands as find room, each for as long as it stays in the valley. */
export function bandsOf(habit: Roams): CompanyKind {
  const { kind } = habit;
  return {
    name: `band-${kind}`,
    sites: (town) => {
      if (shareOf(kind, town.age) <= 0) return [];
      let tiles = 0;
      for (const ground of habit.grounds) tiles += tilesOf(town, ground, habit.quiet);
      if (tiles < habit.each * 0.3) return [];
      const out: number[] = [];
      const room = Math.min(habit.most, Math.ceil(tiles / habit.each));
      for (let k = 1; k <= room; k++) if (visits(town, kind, kind, k)) out.push(k);
      return out;
    },
    found: (town, site, sort) => new Band(town, site, sort, habit),
  };
}
