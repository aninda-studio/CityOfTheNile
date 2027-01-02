// SPDX-License-Identifier: GPL-3.0-or-later
//
// The river of a town in which the days go by, for the tests of the boats: it is looked at twenty times a second, and
// what is seen of hulls and crews is written down.
import { stepDay } from '../../../src/core/sim';
import { Feature } from '../../../src/core/types';
import type { TownLife } from '../../../src/life';
import type { Being } from '../../../src/life/being';
import type { Cargo } from '../../../src/life/boats/cargo';
import { deckAt, seatsOf } from '../../../src/life/boats/crew';
import { FERRIES } from '../../../src/life/boats/ferry';
import { FISHERS } from '../../../src/life/boats/fishers';
import { isAtTree, type Mooring, type Stake } from '../../../src/life/boats/mooring';
import { trafficOf } from '../../../src/life/boats/traffic';
import { TRADERS, VOYAGES } from '../../../src/life/boats/voyages';
import { A_DAY } from '../../../src/life/clock';
import type { Company, CompanyKind } from '../../../src/life/company';
import { hullOf } from '../../../src/life/kinds/boats';
import type { Laid } from '../../../src/life/laid';
import { G } from '../../../src/life/land';
import { turnBetween } from '../../../src/life/walk';
import { doingKey } from '../../../src/ui/game/being-words';
import { lifeOf, openTown, type TestTown, type TownName, wholeMap } from './towns';

export const OF_THE_RIVER = [FERRIES, FISHERS, TRADERS, VOYAGES];
export const isBoat = (me: Being): boolean => me.kind.set === 'boats';
export const isLarge = (me: Being): boolean => me.kind.name.startsWith('ship');
export const isCrew = (me: Being): boolean =>
  /^(steersman|rower|hand|lookout|ropes|poleman|fisher)$/.test(me.role);

export interface River {
  readonly t: TestTown;
  readonly life: TownLife;
  /** Lets so many seconds pass, and the days with them; `seen` is called after every look. */
  pass(seconds: number, seen?: (dt: number) => void): void;
  /** From now on it is that hour for everybody, or no longer. */
  hour: number | null;
  /** From now on it is that day of the year, and the river stands as it does then, or no longer. */
  day: number | null;
}

export function river(
  town: TownName | TestTown,
  hour: number,
  sorts: readonly CompanyKind[] = OF_THE_RIVER,
): River {
  const t = typeof town === 'string' ? openTown(town) : town;
  const life = lifeOf(sorts, hour);
  const look = (dt: number): void => life.update(t.state, t.ctx, wholeMap(t.state), dt);
  look(0);
  let days = 0;
  const it: River = {
    t,
    life,
    hour: null,
    day: null,
    pass(seconds, seen) {
      const dt = 1 / 20;
      for (let s = 0; s < seconds - 1e-9; s += dt) {
        if (it.hour !== null) for (const c of life.town.companies) c.clock.hour = it.hour;
        look(dt);
        days += dt / A_DAY;
        if (days >= 1) {
          days--;
          const { state } = t;
          if (it.day !== null) state.day = 365 * Math.floor(state.day / 365) + it.day - 1;
          stepDay(t.state, t.ctx);
          t.state.fx.length = 0;
        }
        seen?.(dt);
      }
    },
  };
  return it;
}

/** Tiles by which a point lies within a hull; below 0 it lies beside it. Hulls are full amidships and run out to a point. */
export function within(boat: Being, x: number, y: number): number {
  const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
  const [dx, dy] = [x - boat.x, y - boat.y];
  const along = Math.min(1, Math.abs(dx * c + dy * s) / (boat.length / 2));
  return (boat.breadth / 2) * (1 - along ** 4) - Math.abs(dy * c - dx * s);
}

/** Tiles by which two hulls are in each other's way, felt along the sides of both. */
export function overlap(a: Being, b: Being): number {
  if (Math.hypot(a.x - b.x, a.y - b.y) > (a.length + b.length) / 2) return 0;
  let most = 0;
  for (const [one, other] of [
    [a, b],
    [b, a],
  ]) {
    const [c, s] = [Math.cos(one.heading), Math.sin(one.heading)];
    for (let k = -8; k <= 8; k++) {
      const along = (k / 8) * (one.length / 2);
      const half = (one.breadth / 2) * (1 - (k / 8) ** 4);
      for (const side of [-half, half])
        most = Math.max(most, within(other, one.x + c * along - s * side, one.y + s * along + c * side));
    }
  }
  return most;
}

const OPEN_GROUND: ReadonlySet<number> = new Set([G.Grass, G.Bare, G.Stubble, G.Sand, G.Shelf, G.Parched]);

/** What was seen on the river in a year. Every number is the worst of its sort, or a sum of seconds. */
export class Year {
  readonly boats = new Set<string>();
  /** Large boats that have not left the place where they were at first. */
  readonly idle = new Map<Being, { x: number; y: number }>();
  touch = 0;
  touching = 0;
  aground = 0;
  dry = 0;
  ends = 0;
  jump = 0;
  spin = 0;
  northUnderSail = 0;
  southUnderSail = 0;
  northWithout = 0;
  /** Seconds in which a ship says that it lies at its dock, and those in which none is near. */
  docked = 0;
  astray = 0;
  overboard = 0;
  empty = 0;
  sunk = 0;
  outOfStep = 0;
  strokes = 0;
  deep = 0;
  crossed = 0;
  fishing = 0;
  /**
   * Seconds under way by night, without anybody on board who has to be taken home; and of the crews who spend it on
   * board or beside her, the seconds asleep, at rest, on the way to a mat on the bank or back from it, and at work.
   */
  nightly = 0;
  asleep = 0;
  dozing = 0;
  beds = 0;
  toiling = 0;
  /**
   * A ferry on her way over, in seconds; how far her bow is out of the stream, in radians; and with what pace over the
   * ground she comes to where the poles take over.
   */
  over = 0;
  broadside = 0;
  lands = 0;
  /**
   * Seconds in which a boat that has a rope lies at the bank and something holds her: the rope, tied to a stake or in
   * somebody's hands, or a pole; or somebody is at work with the rope. And those by day in which nothing does although
   * there is dry ground by her bow; and those in which she goes although she is still tied.
   */
  tied = 0;
  loose = 0;
  dragged = 0;
  /** How often her rope has been tied to a stake, and untied; and how often without anybody who knelt there. */
  knots = 0;
  byNobody = 0;
  /** Seconds in which a line is in the water from a skiff that does not lie still. (With the rising river all creep up the bank.) */
  casts = 0;
  /** Water in which somebody walks who belongs to a boat; and whoever is taken over and swims, in seconds. */
  wading = 0;
  swept = 0;
  /** By how much somebody who sleeps on the open deck lies otherwise than the deck, in radians; and how steep that is at most. */
  crooked = 0;
  steep = 0;
  private readonly last = new Map<Being, { x: number; y: number; heading: number }>();
  private readonly from = new Map<Being, number>();
  private readonly paces = new Map<Being, number>();
  private readonly stakes = new Map<Being, Stake | null>();

  constructor(private readonly life: TownLife) {}

  look(dt: number): void {
    const { town } = this.life;
    const { land } = town;
    const inMap = ({ y }: Being): boolean => y > 0 && y < land.h;
    const boats = town.beings.filter((me) => isBoat(me) && !me.hidden && inMap(me));
    for (const [k, boat] of boats.entries()) {
      this.boats.add(boat.kind.name);
      let touches = 0;
      for (const other of boats.slice(k + 1)) touches = Math.max(touches, overlap(boat, other));
      this.touch = Math.max(this.touch, touches);
      if (touches > 0.03) this.touching += dt;
      this.water(boat, dt);
      const was = this.last.get(boat);
      if (was) {
        this.jump = Math.max(this.jump, Math.hypot(boat.x - was.x, boat.y - was.y) / dt);
        this.spin = Math.max(this.spin, Math.abs(turnBetween(was.heading, boat.heading)) / dt);
      }
      if (isLarge(boat)) this.ship(boat, dt);
    }
    this.last.clear();
    for (const boat of boats) this.last.set(boat, { x: boat.x, y: boat.y, heading: boat.heading });
    for (const me of town.beings) if (!isBoat(me) && !me.hidden) this.lookAt(me, dt, inMap);
    for (const company of town.companies) {
      const { members, clock } = company;
      const boat = members.find(isBoat);
      if (!boat || boat.hidden || !inMap(boat)) continue;
      this.crossing(boat, dt);
      this.rope(boat, company, dt);
      // Each company has its own hours: a day of theirs is longer the more of them are on the way.
      const laden = members.some((me) => me.bearer === boat && !isCrew(me));
      if (clock.between(21.5, 4.5) && !laden) this.night(boat, members.filter(isCrew), dt);
      if (!boat.underWay) continue;
      const crew = members.filter(isCrew);
      if (crew.length === 0 || crew.some((me) => me.bearer !== boat || me.ashore)) this.empty += dt;
    }
  }

  private crossing(boat: Being, dt: number): void {
    if (boat.why !== 'ferry') return;
    const pace = this.paces.get(boat);
    this.paces.delete(boat);
    if (!boat.underWay) {
      if (pace !== undefined) this.lands = Math.max(this.lands, pace);
      return;
    }
    const { fair, level } = trafficOf(this.life.town);
    const up = fair.at(boat.y, level).down + Math.PI;
    this.paces.set(boat, boat.speed);
    this.over += dt;
    this.broadside = Math.max(this.broadside, Math.abs(turnBetween(up, boat.heading)));
  }

  private rope(boat: Being, company: Company, dt: number): void {
    const { rope, phase } = company as unknown as { rope?: Mooring | null; phase: string };
    if (!rope) return;
    const { at, holds, isLoose } = rope;
    const was = this.stakes.get(boat);
    this.stakes.set(boat, at);
    if (was !== undefined && was !== at) {
      this.knots++;
      const { x, y } = (at ?? was) as Stake;
      const kneels = company.members.some((me) => me.actName === 'bind' && me.distanceTo(x, y) < 0.13);
      if (!kneels) this.byNobody++;
    }
    if (phase !== 'lies') {
      if (at) this.dragged += dt;
      return;
    }
    const isHeld = company.members.some(
      (me) => (me.ashore && me.actName === 'hands-still') || (!me.ashore && me.actName === 'pole-still'),
    );
    if (holds || !isLoose || isHeld) this.tied += dt;
    else if (company.clock.between(5, 20) && this.hasBank(boat)) this.loose += dt;
  }

  /** Whether there is dry and open ground for a stake near her bow. */
  private hasBank({ x, y, heading, length }: Being): boolean {
    const { town } = this.life;
    for (let k = 0; k < 24; k++)
      for (const far of [0.6, 0.9, 1.2]) {
        const px = x + Math.cos(heading) * (length / 2) + Math.cos((k * Math.PI) / 12) * far;
        const py = y + Math.sin(heading) * (length / 2) + Math.sin((k * Math.PI) / 12) * far;
        if (OPEN_GROUND.has(town.land.groundAt(px, py)) && town.dry(px, py)) return true;
      }
    return false;
  }

  private night(boat: Being, crew: readonly Being[], dt: number): void {
    if (boat.underWay) this.nightly += dt;
    for (const me of crew) {
      if (me.bearer !== boat) continue;
      if (me.actName === 'sleep') this.asleep += dt;
      else if (/^(squat|sit)$/.test(me.actName)) this.dozing += dt;
      else if (me.step?.why === 'ashore') this.beds += dt;
      else this.toiling += dt;
    }
  }

  /** Whether there is water under her middle and, with way on, under both her ends. */
  private water(boat: Being, dt: number): void {
    const { land } = this.life.town;
    const { x, y, heading, length, underWay, speed } = boat;
    if (land.depthAt(x, y) <= 0) this[underWay ? 'aground' : 'dry'] += dt;
    if (!underWay || speed < 0.12) return;
    for (const end of [-0.45, 0.45]) {
      const at = y + Math.sin(heading) * length * end;
      if (at < 0 || at > land.h) continue;
      if (land.depthAt(x + Math.cos(heading) * length * end, at) <= 0) this.ends += dt;
    }
  }

  /** Which way a ship goes, and with what rigging. */
  private ship(boat: Being, dt: number): void {
    const { town } = this.life;
    const { x, y, heading, through, driftX, driftY, underWay, actName } = boat;
    const first = this.idle.get(boat);
    if (!first && !this.last.has(boat)) this.idle.set(boat, { x, y });
    else if (first && Math.hypot(x - first.x, y - first.y) > 3) this.idle.delete(boat);
    if (boat.why === 'dock') {
      const dock = boat.company.building;
      this.docked += dt;
      if (!dock || Math.hypot(x - dock.x - 1.5, y - dock.y - 1) > 4) this.astray += dt;
    }
    if (!underWay) return;
    const { fair, level } = trafficOf(town);
    const { down } = fair.at(y, level);
    // Over the ground and up the river, which is to the south.
    const up =
      -(driftX + through * Math.cos(heading)) * Math.cos(down) -
      (driftY + through * Math.sin(heading)) * Math.sin(down);
    const rig = boat.load?.name ?? '';
    if (rig.endsWith('-sail') && actName === 'stand' && up < -0.05) this.northUnderSail += dt;
    if (rig.endsWith('-sail') && up > 0.05) this.southUnderSail += dt;
    if (rig.endsWith('-down') && up < -0.05) this.northWithout += dt;
  }

  private lookAt(me: Being, dt: number, inMap: (me: Being) => boolean): void {
    const { town } = this.life;
    const { bearer } = me;
    const { fair, level } = trafficOf(town);
    const side = Math.sign(fair.beside(me.x, me.y, level));
    if (!bearer) {
      const from = this.from.get(me);
      if (from !== undefined && from !== side && /^(man|woman|worker|workwoman|elder)$/.test(me.role))
        this.crossed++;
      this.from.delete(me);
      this.deep = Math.max(this.deep, town.land.depthAt(me.x, me.y));
      return;
    }
    if (!this.from.has(me)) this.from.set(me, side);
    if (bearer.hidden || !inMap(bearer)) return;
    if (me.ashore && !me.afloat) this.wading = Math.max(this.wading, me.sunk);
    if (me.afloat && !isCrew(me)) this.swept += dt;
    if (me.actName === 'sleep' && me.stepTime > 3 && !me.ashore) this.lies(bearer, me);
    // One of the ferry's men stands in the shallows and holds her.
    if (me.z > 0) this.sunk = Math.max(this.sunk, me.sunk);
    if (bearer.underWay && within(bearer, me.x, me.y) < -0.03) this.overboard += dt;
    if (me.actName === 'row' && bearer.actName === 'row' && me.mix <= 0 && bearer.mix <= 0) {
      this.strokes += dt;
      const off = Math.abs(me.phase - bearer.phase);
      if (Math.min(off, 1 - off) > 0.03) this.outOfStep += dt;
    }
    if (me.actName !== 'angle') return;
    this.fishing += dt;
    if (bearer.speed > 0.06) this.casts += dt;
  }

  /** Whoever lies on the open deck lies as it rises there, and not level in the air or with an arm in the planks. */
  private lies(boat: Being, me: Being): void {
    const bed = seatsOf(boat, 'lie').find((at) => Math.hypot(at.ahead - me.deckX, at.side - me.deckY) < 0.03);
    if (!bed) return;
    const rises = Math.atan((deckAt(boat, bed.ahead + 0.12) - deckAt(boat, bed.ahead - 0.12)) / 0.24);
    const turn = me.heading - boat.heading;
    this.steep = Math.max(this.steep, Math.abs(rises));
    const [pitch, roll] = [rises * Math.cos(turn), rises * Math.sin(turn)];
    this.crooked = Math.max(this.crooked, Math.abs(me.pitch - pitch), Math.abs(me.roll - roll));
  }
}

/** What she carries, and how that goes ashore at a dock: ./docks.ts looks at that. */
interface Trades {
  readonly cargo?: Cargo | null;
  readonly loading?: { readonly holds: boolean; does(me: Being): string } | null;
}

const tradesOf = ({ company }: Being): Trades => company as unknown as Trades;
/** Somebody hauls the plank up to her rail, and not her sail. */
const isAtPlank = (me: Being): boolean => tradesOf(me).loading?.does(me) === 'plank';

/** What is said of somebody on board who does a thing: the last part of the key of the sentence. */
const SAID: Readonly<Record<string, RegExp>> = {
  haul: /\.haul$/,
  braces: /\.braces$/,
  pole: /\.pole$/,
  'pole-still': /\.pole-still$/,
  sound: /\.sound$/,
  sleep: /\.sleep$/,
  row: /\.row$/,
  eat: /\.eat$/,
  talk: /\.talk$/,
  mend: /\.mend$/,
  drink: /\.drink$/,
  shade: /\.shade$/,
  helm: /\.steer$/,
  helms: /\.steer$/,
  steer: /\.steer$/,
};
/** Whoever sits while she is brought to the bank or leaves it says that he has no part in that. */
const IS_MOVED = /moor\.boats\.(going|off|lower|hoist)$/;
/** And of a ship with whose sail something is done. */
const OF_SAILS: Readonly<Record<string, RegExp>> = { hoist: /\.hoist$/, lower: /\.lower$/ };

/** What was seen of the work of the crews of large boats in a year, in seconds. */
export class Crews {
  /** The sail goes up or comes down; and of that time the part in which fewer than two of the hands haul at its rope. */
  moving = 0;
  unmanned = 0;
  /** Somebody hauls although nothing is done with the sail. */
  idle = 0;
  /** The mast is laid down; somebody is on the roof of the deck house meanwhile; and somebody is in the wall of the house. */
  laid = 0;
  beneath = 0;
  walled = 0;
  /**
   * Asleep, and of that time what is spent beside the places for it: those on board, and on the bank a mat of one's own
   * on dry ground, where no other mat lies. Asleep on the bank; and somebody's feet on a mat that is not his.
   */
  asleep = 0;
  astray = 0;
  camped = 0;
  trodden = 0;
  /** She is moved at the bank; of that time without a pole; and poles put down on the wrong side of her. */
  moved = 0;
  unpoled = 0;
  wrong = 0;
  /** Under sail; of that time the ends of the yard are among the branches of a tree, or in another ship. */
  sails = 0;
  among = 0;
  fouls = 0;
  /**
   * Boats with goods on deck; of that time what one of the crew stands, sits, walks or lies in them; and how often there
   * are others on board than a moment ago, in full view, although nobody carries any.
   */
  laden = 0;
  trampled = 0;
  swapped = 0;
  /** What is seen of somebody for longer than a glance while the card says something else. */
  readonly untrue = new Set<string>();
  private readonly since = new Map<Being, { act: string; seconds: number; untrue: number }>();
  private readonly goods = new Map<Being, readonly unknown[]>();
  private looks = 0;

  constructor(private readonly life: TownLife) {}

  look(dt: number): void {
    const { town } = this.life;
    const { h } = town.land;
    this.looks++;
    for (const { members } of town.companies) {
      const boat = members.find(isBoat);
      if (boat) this.cargo(boat, members, dt);
    }
    const ships = town.beings.filter((me) => isLarge(me) && !me.hidden && me.y > 0 && me.y < h);
    for (const ship of ships) {
      const crew = ship.company.members.filter((me) => isCrew(me) && me.bearer === ship);
      this.rigging(ship, crew, dt);
      this.house(ship, crew, dt);
      this.bank(ship, crew, dt);
      this.camp(ship, crew, dt);
      this.aloft(ship, ships, dt);
      for (const me of [ship, ...crew]) this.words(me, ship, dt);
    }
  }

  private cargo(boat: Being, crew: readonly Being[], dt: number): void {
    const { cargo, loading } = tradesOf(boat);
    const was = this.goods.get(boat);
    this.goods.delete(boat);
    if (!cargo || boat.hidden || boat.y < 0 || boat.y > this.life.town.land.h) return;
    const things = cargo.pieces.map(({ thing }) => thing);
    this.goods.set(boat, things);
    const isSame = !was || (was.length === things.length && was.every((thing, k) => thing === things[k]));
    if (!isSame && !loading?.holds) this.swapped++;
    if (things.length > 0) this.laden += dt;
    for (const me of crew) {
      if (me === boat || me.bearer !== boat || me.hidden) continue;
      if (cargo.pieces.some((piece) => isAmong(piece, me))) this.trampled += dt;
    }
  }

  private rigging(ship: Being, crew: readonly Being[], dt: number): void {
    const hauls = crew.filter((me) => me.actName === 'haul' && !isAtPlank(me)).length;
    if (/hoist|lower/.test(ship.actName)) {
      this.moving += dt;
      if (hauls < 2) this.unmanned += dt;
    } else if (hauls > 0 && !this.life.describe(ship.who)?.act?.match(/hoist|lower/)) this.idle += dt;
  }

  /** Walls stand between her corner places, and one gets in on her middle line only. */
  private house(ship: Being, crew: readonly Being[], dt: number): void {
    const corners = seatsOf(ship, 'corner');
    const [from, to] = [Math.min(...corners.map((c) => c.ahead)), Math.max(...corners.map((c) => c.ahead))];
    const beds = [...seatsOf(ship, 'lie', 'cabin', 'roof')];
    const isDown = ship.load?.name.endsWith('-down') ?? false;
    if (isDown) this.laid += dt;
    for (const me of crew) {
      // Whoever is out of sight in the house is not looked at in every moment: he goes by his place on deck.
      const { x: ahead, y: side, z } = me.hidden ? { x: me.deckX, y: me.deckY, z: me.z } : onDeck(ship, me);
      const isAt = ahead > from + 0.1 && ahead < to - 0.1 && Math.abs(side) < corners[0].side - 0.1;
      const isAloft = z > 0.22;
      if (isAt && isAloft && isDown) this.beneath += dt;
      if (isAt && !isAloft && me.actName !== 'sleep' && Math.abs(side) > 0.05) this.walled += dt;
      if (me.actName !== 'sleep') continue;
      this.asleep += dt;
      if (me.ashore) continue;
      if (!beds.some((bed) => Math.hypot(bed.ahead - ahead, bed.side - side) < 0.03)) this.astray += dt;
    }
  }

  /** Whoever finds no room on board sleeps on the bank beside her. */
  private camp({ company }: Being, crew: readonly Being[], dt: number): void {
    const { town } = this.life;
    const mats = company.laid.filter(({ body }) => body.name === 'mat');
    const isOn = (mat: Laid, me: Being, more: number): boolean => {
      const [c, s] = [Math.cos(mat.heading), Math.sin(mat.heading)];
      const [dx, dy] = [me.x - mat.x, me.y - mat.y];
      const [long, broad] = mat.body.box;
      return Math.abs(dx * c + dy * s) < long / 2 + more && Math.abs(dy * c - dx * s) < broad / 2 + more;
    };
    for (const me of crew) {
      if (!me.ashore) continue;
      const under = mats.filter((mat) => isOn(mat, me, 0));
      if (me.actName !== 'sleep') {
        // His own is the one to which he goes, or from which he comes: that of nobody else who is there.
        const others = under.filter((mat) =>
          crew.some((o) => o !== me && o.ashore && Math.hypot(o.x - mat.x, o.y - mat.y) < 0.05),
        );
        if (others.length > 0 || isAtTree(town.land, me.x, me.y, 0.08)) this.trodden += dt;
        continue;
      }
      this.camped += dt;
      const [own] = under;
      const lies = own && Math.hypot(own.x - me.x, own.y - me.y) < 0.02;
      const along = own ? Math.abs(Math.cos(own.heading - me.heading)) : 1;
      const isApart = !crew.some((o) => o !== me && o.ashore && Math.hypot(o.x - me.x, o.y - me.y) < 0.2);
      const isDry = town.land.depthAt(me.x, me.y) <= 0 && me.sunk <= 0.02;
      if (!lies || under.length > 1 || along > 0.05 || !isApart || !isDry) this.astray += dt;
    }
  }

  /** A pole pushes her away from the side of her on which it is put down. */
  private bank(ship: Being, crew: readonly Being[], dt: number): void {
    const { fair, level } = trafficOf(this.life.town);
    const card = this.life.describe(ship.who);
    if (card?.why !== 'moor' || !/^(off|going)$/.test(card.act)) return;
    this.moved += dt;
    if (!crew.some((me) => me.actName.startsWith('pole'))) this.unpoled += dt;
    // To the right of her she goes so fast over the river, in tiles a second.
    const { heading, driftX, driftY, through } = ship;
    const { down } = fair.at(ship.y, level);
    const [dx, dy] = [driftX + through * Math.cos(heading), driftY + through * Math.sin(heading)];
    const toRight = (dy * Math.cos(down) - dx * Math.sin(down)) * Math.cos(heading - down);
    if (Math.abs(toRight) < 0.02) return;
    for (const me of crew) if (me.actName === 'pole' && onDeck(ship, me).y * toRight > 0) this.wrong += dt;
  }

  private aloft(ship: Being, ships: readonly Being[], dt: number): void {
    const yard = yardOf(ship);
    if (!yard) return;
    this.sails += dt;
    const { map } = this.life.town.state;
    let among = false;
    for (let j = Math.max(0, Math.floor(ship.y - 3)); j < Math.min(map.h, ship.y + 3); j++)
      for (let i = Math.max(0, Math.floor(ship.x - 3)); i < Math.min(map.w, ship.x + 3); i++)
        if (map.feature[j * map.w + i] === Feature.Trees && farFrom(yard, i + 0.5, j + 0.5) < 0.8)
          among = true;
    if (among) this.among += dt;
    const fouls = ships.some((other) => {
      if (other === ship) return false;
      const theirs = yardOf(other);
      const ends = [yard.slice(0, 2), yard.slice(2)].some(([x, y]) => within(other, x, y) > 0);
      return ends || (theirs !== null && cross(yard, theirs));
    });
    if (fouls) this.fouls += dt;
  }

  /** The card is asked twice a second. Whoever takes up something new is seen in the old movement for a moment. */
  private words(me: Being, ship: Being, dt: number): void {
    const { actName } = me;
    const was = this.since.get(me);
    if (was?.act !== actName) {
      this.since.set(me, { act: actName, seconds: 0, untrue: 0 });
      return;
    }
    was.seconds += dt;
    if (was.seconds < 0.4 || (this.looks + me.who) % 10 > 0) return;
    let says = isAtPlank(me) && actName === 'haul' ? /\.plank$/ : (isBoat(me) ? OF_SAILS : SAID)[actName];
    const hers = /^(sit|squat)$/.test(actName) ? this.life.describe(ship.who) : null;
    if (hers && IS_MOVED.test(doingKey(hers))) says = /\.clears$/;
    const card = says && this.life.describe(me.who);
    if (!card) return;
    const key = doingKey(card);
    was.untrue = says.test(key) ? 0 : was.untrue + 1;
    if (was.untrue > 1) this.untrue.add(`${actName}: ${key}`);
  }
}

/** Whether somebody's feet are in a thing on deck, or any part of him once he lies: across the way he faces. */
function isAmong({ thing }: Cargo['pieces'][number], me: Being): boolean {
  const [long, broad] = thing.body.box;
  const [c, s] = [Math.cos(thing.heading), Math.sin(thing.heading)];
  const isLying = me.actName === 'sleep' && me.stepTime > 3;
  const parts = isLying ? [-0.15, -0.075, 0, 0.075, 0.15] : [0];
  return parts.some((part) => {
    const [dx, dy] = [me.x - Math.sin(me.heading) * part, me.y + Math.cos(me.heading) * part];
    const [ahead, side] = [(dx - thing.x) * c + (dy - thing.y) * s, (dy - thing.y) * c - (dx - thing.x) * s];
    return Math.abs(ahead) < long / 2 + 0.015 && Math.abs(side) < broad / 2 + 0.015;
  });
}

/** Where somebody is on a deck: ahead of her middle, to her right, and how high. */
function onDeck({ x, y, heading }: Being, me: Being): { x: number; y: number; z: number } {
  const [c, s] = [Math.cos(heading), Math.sin(heading)];
  const [dx, dy] = [me.x - x, me.y - y];
  return { x: dx * c + dy * s, y: dy * c - dx * s, z: me.z };
}

type Line = readonly [number, number, number, number];

/** From one end of her yard to the other while her sail is up or moves. */
function yardOf(ship: Being): Line | null {
  if (!ship.load?.name.endsWith('-sail') || /moored/.test(ship.actName)) return null;
  const { yard, mast } = hullOf(ship.kind);
  const [c, s] = [Math.cos(ship.heading), Math.sin(ship.heading)];
  const [x, y] = [ship.x + c * mast, ship.y + s * mast];
  return [x - s * yard, y + c * yard, x + s * yard, y - c * yard];
}

function farFrom([x0, y0, x1, y1]: Line, x: number, y: number): number {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const at = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x0 + at * dx - x, y0 + at * dy - y);
}

function cross(a: Line, b: Line): boolean {
  const left = ([x0, y0, x1, y1]: Line, x: number, y: number): boolean =>
    (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0) > 0;
  return left(a, b[0], b[1]) !== left(a, b[2], b[3]) && left(b, a[0], a[1]) !== left(b, a[2], a[3]);
}
