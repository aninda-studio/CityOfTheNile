// SPDX-License-Identifier: GPL-3.0-or-later
//
// What stands and walks on the map, handed out from the back of the map to the front: both the scene and
// the old painting draw it in this order. Nothing is drawn here.
import { drawnAs } from '../../art';
import type { Building, BuildingId, Content, GameState, MapState, SimContext } from '../../core/types';
import { type Actor, Actors, densityFor } from '../actors';
import type { TileRect, Viewport, ViewTransform } from '../camera';
import type { Scenery } from '../scenery';
import { SPRITE_TYPES_MAX } from '../sprites';
import { firstSouthOf, type Standing, StandingList } from '../standing';
import { type RenderOptions, TILE } from '../types';

/** One frame as every layer is told about it: what is shown, where on the screen, and when. */
export interface Frame {
  s: GameState;
  ctx: SimContext;
  o: RenderOptions;
  vp: Viewport;
  view: ViewTransform;
  /** The tiles that are at least partly in view. */
  tiles: TileRect;
  /** The clock of the page, in milliseconds. */
  now: number;
  /** Counts the frames. */
  number: number;
}

/** The moment at which figures and boats are held when motion is reduced. */
const STILL_MS = 0;

export interface Visitor {
  /** A tree, or anything else of the scenery. */
  tree(item: Standing): void;
  building(b: Building, item: Standing): void;
  actor(a: Actor): void;
}

export class Town {
  readonly standing = new StandingList();
  readonly actors = new Actors();
  /** How many of `actors.out` are in this frame. */
  walkers = 0;

  private content: Content | null = null;
  private readonly typeIndex = new Map<BuildingId, number>();
  /**
   * Numbers for the drawings a mission shows in place of a building's own (a store pit for the
   * granary), by the drawing's name. They follow the building types' numbers, so that a kept picture
   * of one mission's drawing is never taken for another's.
   */
  private readonly standIns = new Map<string, number>();

  /** `forget` drops every kept picture; it is called when their numbers are given out anew. */
  constructor(private readonly forget: () => void) {}

  /** Brings the lists up to date for a frame; with the scenery, if whoever asks can show it. */
  gather(f: Frame, scenery: readonly Scenery[] | null = null): void {
    this.useContent(f.ctx.content);
    this.standing.ensure(f.s.map, f.s.buildings, this.typeIndexOf, scenery);
    // With reduced motion the figures and boats are still there, each held where it stands at one
    // moment: a town with nobody in it reads as abandoned, and nothing that stands still can unsettle.
    const clock = f.o.reducedMotion ? STILL_MS : f.o.timeMs;
    const density = densityFor(f.view.tilePx / (TILE * f.vp.dpr));
    this.walkers = this.actors.collect(f.s, f.ctx, f.tiles, clock, density);
  }

  /**
   * Hands out trees, buildings and walkers from the back to the front. Left out are only those that
   * stand wholly beside or above `area`; what stands below it is still handed out as far as `reach` tiles
   * south, since it may rise into view. Returns how many trees and buildings were handed out.
   */
  visit(area: TileRect, reach: number, visitor: Visitor): number {
    const list = this.standing.items;
    const lastRow = area.y1 + this.standing.deepest + reach;
    let next = 0;
    let count = 0;
    for (let i = firstSouthOf(list, area.y0); i < list.length; i++) {
      const item = list[i] as Standing;
      if (item.south > lastRow) break;
      while (next < this.walkers && (this.actors.out[next] as Actor).y < item.south) {
        visitor.actor(this.actors.out[next++] as Actor);
      }
      if (item.x + item.w + 1 <= area.x0 || item.x - 1 >= area.x1) continue;
      if (item.building) visitor.building(item.building, item);
      else visitor.tree(item);
      count++;
    }
    while (next < this.walkers) visitor.actor(this.actors.out[next++] as Actor);
    return count;
  }

  /**
   * The number an old drawing's picture is kept under: its type's, unless the mission on screen draws the
   * building as something else, which then has a number of its own.
   */
  pictureIndex(type: BuildingId): number {
    return pictureNumber(
      drawnAs(type),
      type,
      this.typeIndexOf(type),
      this.typeIndex.size,
      this.standIns,
      this.forget,
    );
  }

  reset(): void {
    this.standing.reset();
    this.actors.reset();
  }

  private readonly typeIndexOf = (type: BuildingId): number => this.typeIndex.get(type) ?? 0;

  /** Building types are numbered once per content table; the keys of old drawings are built from the numbers. */
  private useContent(content: Content): void {
    if (this.content === content) return;
    this.content = content;
    this.typeIndex.clear();
    let n = 0;
    for (const id of Object.keys(content.buildings) as BuildingId[]) this.typeIndex.set(id, n++);
    this.standIns.clear();
    this.standing.reset();
    this.forget();
  }
}

/**
 * The number the pictures of a drawing are kept under. A building drawn as itself (`name` is its own
 * type) has its type's number. A drawing a mission shows in its place has a number of its own, after
 * the `types` numbers of the building types, given out in the order the drawings are first met and
 * remembered in `standIns`; so a stand-in never shares a sprite key with the building it stands for,
 * and one mission's kept picture is never shown in another. When no number is left, `forget` is called
 * to drop every kept picture and the numbering of stand-ins begins again.
 */
export function pictureNumber(
  name: string,
  type: BuildingId,
  typeIndex: number,
  types: number,
  standIns: Map<string, number>,
  forget: () => void,
): number {
  if (name === type) return typeIndex;
  const known = standIns.get(name);
  if (known !== undefined) return known;
  if (types + standIns.size >= SPRITE_TYPES_MAX) {
    // No number is left: begin again with no pictures kept, so that none can be mistaken.
    standIns.clear();
    forget();
  }
  const next = types + standIns.size;
  standIns.set(name, next);
  return next;
}

/** Whether water stands on the greater part of a building's footprint. */
export function standsInWater(map: MapState, b: Building): boolean {
  let wet = 0;
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) wet += map.water[y * map.w + x] ?? 0;
  }
  return wet * 2 > b.w * b.h;
}
