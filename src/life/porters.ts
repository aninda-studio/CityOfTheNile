// SPDX-License-Identifier: GPL-3.0-or-later
//
// Who carries between a dock and the town: two of the dock's own men, and three from the houses near by, who come when a
// ship has landed something or when goods are wanted for the next one. They go in a file, each with a sack or a jar on the
// shoulder. That men carried so to and from a bank is seen (docs/research/visual/people-animals.md, "porters"); that they
// went to the nearest houses and stores, and how many they were, is a guess. What there is to do they ask at the mats
// (quayside.ts).
import type { Building, BuildingId } from '../core/types';
import type { Being } from './being';
import { Company, type CompanyKind } from './company';
import { kindOf } from './kinds';
import { DOWN, UP, type Work } from './loads';
import { type Chore, type Quayside, quaysidesOf } from './quayside';
import { go, goInto, type Row, type Step, stay, waitFor } from './steps';
import type { Town } from './town';
import type { Wear } from './wardrobe';
import type { Why } from './whys';

/**
 * Things are carried into these, and brought out of them: into one of the few to which the way is shortest and not longer
 * than so many tiles; where there are none, into the next one, however far, within `farthest`.
 */
const DOORS: readonly BuildingId[] = ['storehouse', 'townCentre', 'house'];
const NEAR = { most: 5, tiles: 14, farthest: 24 };
/** So many seconds later the ways are measured again: buildings and water come and go. */
const MEASURED = 45;
/** So many seconds somebody waits beside the mats until there is room for him; then he turns back. */
const PATIENT = 30;
/** So many come from the houses near by, one so many seconds after the other; after a way in vain nobody comes for a while. */
const MEN = 3;
const APART = 2.4;
const RESTS = [20, 40] as const;

/**
 * One way of one of them: with something that has been landed into a store, and out of a store with what the next ship
 * takes on board. It ends with `nothing` when there is nothing to carry, or when something came between at the mats.
 */
export function* carriesOne(town: Town, me: Being, dock: Building, quay: Quayside): Work {
  const near = town.inCommon(Neighbours).of(dock);
  if (near.length === 0) return 'nothing';
  const store = me.dice.pick(near);
  let ended: 'done' | 'nothing' = 'nothing';
  const landed = quay.offers(me);
  if (landed) {
    const has = yield* bendsDown(me, dock, landed, 'fetch');
    landed.ends();
    if (!has) return 'nothing';
    if (!(yield goInto(store, 'carry'))) return 'cutOff';
    me.empties();
    ended = 'done';
  }
  const next = quay.awaits(me);
  if (next) {
    if (!(yield goInto(store, 'fetch'))) {
      next.ends();
      return 'cutOff';
    }
    me.carry(next.load, next.bears);
    const has = yield* bendsDown(me, dock, next, 'carry');
    next.ends();
    // What he cannot put down there he takes back.
    if (!has) yield goInto(store, 'carry');
    me.empties();
    if (has) ended = 'done';
  }
  return ended;
}

/** Beside the mats, in between the things on them, down for one or with one, and out again. Whether something came of it. */
function* bendsDown(me: Being, dock: Building, chore: Chore, why: Why): Generator<Step, boolean, boolean> {
  if (!(yield go(chore.via, why, { into: dock }))) return false;
  yield waitFor(chore.enters, PATIENT, 'stand', why);
  if (!chore.enters()) return false;
  const { at, load, bears } = chore;
  if (!(yield go(at, why, { into: dock, trodden: true }))) return false;
  yield stay('lift', DOWN, why, { face: at.face });
  const did = chore.does();
  if (did && me.bearing) me.putDown();
  else if (did) me.carry(load, bears);
  yield stay('lift', UP, why, { face: at.face });
  yield go(chore.via, me.bearing ? 'carry' : 'fetch', { into: dock, trodden: true });
  return did;
}

/** The houses and stores near the docks of a town, those with the shortest way first. */
class Neighbours {
  private readonly all = new Map<number, { readonly since: number; readonly ids: readonly number[] }>();

  constructor(private readonly town: Town) {}

  of(dock: Building): readonly Building[] {
    const { town } = this;
    let known = this.all.get(dock.id);
    if (!known || town.seconds - known.since > MEASURED) {
      known = { since: town.seconds, ids: this.measured(dock) };
      this.all.set(dock.id, known);
    }
    const found: Building[] = [];
    for (const id of known.ids) {
      const b = town.building(id);
      if (b && b.built >= 1) found.push(b);
    }
    return found;
  }

  private measured(dock: Building): readonly number[] {
    const { town } = this;
    const { places, ways, land } = town;
    const from = places.door(dock);
    ways.around(kindOf('worker').walker, from.outX, from.outY, NEAR.farthest);
    const found: { id: number; far: number }[] = [];
    for (const type of DOORS) {
      for (const b of town.buildings(type)) {
        if (b.built < 1 || b.stage !== undefined) continue;
        const { outX, outY } = places.door(b);
        const far = ways.afoot(land.tile(outX, outY));
        if (far <= NEAR.farthest && town.dry(outX, outY)) found.push({ id: b.id, far });
      }
    }
    found.sort((a, b) => a.far - b.far);
    return found.filter(({ far }, n) => n === 0 || (n < NEAR.most && far <= NEAR.tiles)).map(({ id }) => id);
  }
}

/** The three from the houses near by. */
class Porters extends Company {
  /** Before this none of them sets out. */
  private notBefore = 0;

  /** In which house each of them waits; as long as it stands he keeps to it. */
  private readonly homes: number[] = [];

  private get doors(): readonly Building[] {
    const { town, building } = this;
    return building && building.built >= 1 ? town.inCommon(Neighbours).of(building) : [];
  }

  private homeOf(n: number): Building | null {
    const home = this.town.building(this.homes[n] ?? -1);
    if (home && home.built >= 1) return home;
    const { doors } = this;
    const other = doors[n % Math.max(doors.length, 1)] ?? null;
    this.homes[n] = other?.id ?? -1;
    return other;
  }

  override muster(): void {
    this.keep('porter', 'worker', this.homeOf(0) ? MEN : 0);
  }

  override outfit(): Wear {
    return 'toil';
  }

  override arrive(me: Being): void {
    const home = this.homeOf(me.n);
    if (home) this.town.putInside(me, home);
    else super.arrive(me);
  }

  override *depart(me: Being): Row {
    const home = this.homeOf(me.n);
    if (home) yield goInto(home, 'home');
    else yield* super.depart(me);
  }

  override *live(me: Being): Row {
    const { town, building } = this;
    const quay = building ? quaysidesOf(town).of(building.id) : null;
    const isWanted = (): boolean => town.seconds >= this.notBefore && quay?.calls === true;
    if (building && quay && isWanted()) {
      this.notBefore = town.seconds + APART;
      if ((yield* carriesOne(town, me, building, quay)) === 'done') return;
      this.notBefore = town.seconds + me.dice.between(...RESTS);
    }
    const home = this.homeOf(me.n);
    if (home && !(me.hidden && me.doorOf?.id === home.id)) yield goInto(home, 'home');
    me.empties();
    yield waitFor(isWanted, me.dice.between(...RESTS), 'stand', 'rest');
  }
}

/** One company for each dock at which ships are unloaded. */
export const PORTERS: CompanyKind = {
  name: 'porters',
  sites: (town) => town.buildings('dock').map(({ id }) => id),
  ofBuildings: true,
  found: (town, site, kind) => new Porters(town, site, kind),
};
