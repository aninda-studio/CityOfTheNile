// SPDX-License-Identifier: GPL-3.0-or-later
//
// A few ibises on wet ground: they walk slowly and probe the mud, lift their heads when somebody comes, fly
// off all together when he comes nearer, and settle in another quiet place. At dusk they fly to the trees.
// Wild, "in small groups of two to ten on wet fields and at pools" (docs/research/visual/people-animals.md 4).
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { Alarm } from '../needs';
import type { Spot, What } from '../places';
import { fly, go, type Row, stay, waitFor } from '../steps';
import type { Town } from '../town';

/** Tiles of wet, quiet ground that one flock wants for itself, and the most flocks on a map. */
const GROUND_EACH = 70;
const FLOCKS = 4;
/** How far from houses they settle, in tiles. */
const QUIET = 4;
/** Depth in which they still stand and probe, in tiles: over the feet, half way to the knee. */
const STANDS = 0.04;

class Ibises extends Company {
  /** The middle of the ground they are on, and how often they have moved on. */
  place: Spot | null = null;
  moves = 0;
  private roosting = false;
  private movedAt = -9;

  override muster(): void {
    this.keep('ibis', 'ibis', 2 + Math.floor(5 * ((this.seed % 1000) / 1000)));
  }

  override think(): void {
    const night = this.clock.between(18.2, 5.4);
    if (!this.place || night !== this.roosting) {
      this.roosting = night;
      this.moveOn();
    } else if (!night && this.town.seconds > this.movedAt + 2 && this.wetFeet()) {
      this.moveOn();
      for (const m of this.members) this.town.thinkAgain(m);
    }
  }

  /** The water has grown too deep to stand in. */
  private wetFeet(): boolean {
    const { land } = this.town;
    return this.members.some((m) => !m.air && m.z === 0 && land.depthAt(m.x, m.y) > STANDS);
  }

  /** Chooses other ground; each of them flies there when it is next asked what it does. */
  private moveOn(): void {
    const dice = this.members[0]?.dice;
    if (!dice) return;
    const { town } = this;
    const { w, h } = town.land;
    const x = this.place?.x ?? dice.between(0.15, 0.85) * w;
    const y = this.place?.y ?? dice.between(0.15, 0.85) * h;
    const least = this.place ? 7 : 0;
    // In the great water they go to its edge, to what stands out of it, and to the trees.
    const kinds: readonly What[] = this.roosting
      ? ['tree', 'marsh', 'high']
      : ['marsh', 'shallows', 'bank', 'grass', 'high'];
    for (const what of kinds) {
      const quiet = this.roosting ? 2 : QUIET;
      const spot = town.places.near(what, x, y, dice, { reach: 45, roam: 0.35, quiet, least, soon: STANDS });
      if (!spot) continue;
      this.place = spot;
      this.moves++;
      this.movedAt = town.seconds;
      return;
    }
  }

  override *live(me: Being): Row {
    const { place, moves } = this;
    if (!place) {
      yield stay('stand', 3, 'stand');
      return;
    }
    const here = (): boolean => this.moves === moves;
    if (me.distanceTo(place.x, place.y) > 3.5 || me.z > 0) {
      // They do not rise at one stroke, and they do not settle on one spot.
      if (!me.air) yield waitFor(() => false, me.dice.between(0, 1.4), 'alert', 'alert');
      const spot = this.settleBy(me, place);
      yield fly(
        { ...spot, z: this.roosting ? me.dice.between(0.55, 0.8) : 0 },
        this.roosting ? 'roost' : 'fly',
      );
    }
    while (here()) {
      if (this.roosting) {
        yield stay('sleep', me.dice.between(10, 25), 'roost', { until: () => !here() });
        continue;
      }
      yield stay(me.dice.chance(0.12) ? 'preen' : 'probe', me.dice.between(2, 6), 'probe', {
        until: () => !here(),
      });
      const a = me.heading + (me.dice.roll() - 0.5) * 1.8;
      const r = me.dice.between(0.15, 0.5);
      const next = { x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r };
      const strays = Math.hypot(next.x - place.x, next.y - place.y) > 2.2;
      const step = strays ? this.settleBy(me, place) : next;
      if (this.standable(step.x, step.y)) yield go(step, 'probe', { near: 0.05 });
    }
  }

  private standable(x: number, y: number): boolean {
    return this.town.ways.open('wild', x, y) && this.town.land.depthAt(x, y) < 0.05;
  }

  private settleBy(me: Being, place: Spot): { x: number; y: number } {
    for (let k = 0; k < 10; k++) {
      const a = me.dice.roll() * Math.PI * 2;
      const r = (this.roosting ? 0.35 : 1.7) * Math.sqrt(me.dice.roll()) + 0.1;
      const x = place.x + Math.cos(a) * r;
      const y = place.y + Math.sin(a) * r;
      if (!this.town.taken(x, y, me.room + 0.04) && (this.roosting || this.standable(x, y))) return { x, y };
    }
    return place;
  }

  /** One goes up and all go up. */
  override startled(me: Being, _by: Being, alarm: number): 'again' | null {
    if (alarm < Alarm.Go || this.roosting) return null;
    const { moves } = this;
    this.moveOn();
    if (this.moves === moves) return null;
    for (const m of this.members) if (m !== me) this.town.thinkAgain(m);
    return 'again';
  }

  /** They come from over the edge of the map, on the wing, and leave the same way. */
  override arrive(me: Being): void {
    const { w, h } = this.town.land;
    me.x = me.dice.roll() * w;
    me.y = this.seed % 2 === 0 ? -1.5 : h + 1.5;
    me.z = 2;
    me.air = true;
  }

  override *depart(me: Being): Row {
    const { h } = this.town.land;
    yield fly({ x: me.x + me.dice.between(-6, 6), y: me.y < h / 2 ? -3 : h + 3 }, 'away');
  }
}

/** How many flocks find room: wet ground that is far enough from the houses. */
function flocks(town: Town): readonly number[] {
  const { places, land } = town;
  let tiles = 0;
  // Every third tile tells as much as all of them.
  for (let i = land.w; i < land.quiet.length - land.w; i += 3) {
    if (land.quiet[i] >= QUIET && (places.fits('marsh', i) || places.fits('bank', i))) tiles += 3;
  }
  const n = Math.min(FLOCKS, Math.ceil(tiles / GROUND_EACH));
  return Array.from({ length: n }, (_, k) => k + 1);
}

export const IBISES: CompanyKind = {
  name: 'ibises',
  sites: flocks,
  found: (town, site, sort) => new Ibises(town, site, sort),
};
