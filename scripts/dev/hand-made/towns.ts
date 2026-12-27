// SPDX-License-Identifier: GPL-3.0-or-later
//
// The test towns whose streets are measured (streets.ts): the steward of src/bots/ plays each mission for some
// years under today's rules, and every building gets a name for what the game would show of it.
import { type BuildingSprite, type Ctx2D, drawBuilding, showDrawingsOf } from '../../../src/art';
import { play } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import {
  type Building,
  Feature,
  type GameState,
  type MissionDef,
  type SimContext,
} from '../../../src/core/types';
import { lookOf, PICTURES, type PictureList, pictureName } from '../../../src/render/pictures';
import { describeBuilding } from '../../../src/render/sprites';
import { measure, type Streets } from './streets';
import type { Town } from './town-report';

/** Everything a drawing does, written down: two drawings that do the same are the same picture. */
function strokes(draw: (c: Ctx2D) => void): string {
  const log: string[] = [];
  const set: Record<string, unknown> = {};
  const pen = new Proxy(set, {
    get: (_, name) =>
      name in set ? set[String(name)] : (...args: unknown[]) => log.push(`${String(name)}(${args})`),
    set: (_, name, value) => {
      set[String(name)] = value;
      return log.push(`${String(name)}=${value}`) > 0;
    },
  });
  draw(pen as unknown as Ctx2D);
  return log.join(';');
}

/**
 * What the game shows of a building when it is finished, whole and quiet: its photograph if there is one, else its
 * old drawing. Damage, smoke and people come and go and make no two houses different.
 */
export function shownAs(
  b: Building,
  s: Pick<GameState, 'map'>,
  mission: MissionDef,
  list: PictureList = PICTURES,
): string {
  showDrawingsOf(mission);
  const quiet: Building = { ...b, hp: 100, active: false, built: b.stage === undefined ? 1 : b.built };
  const name = pictureName(list, b.type, mission);
  const photograph = lookOf(list, name, quiet, s.map)?.body.idle;
  if (photograph) return photograph;
  const sprite = {} as BuildingSprite;
  describeBuilding(sprite, quiet, 0, 0);
  return strokes((c) => drawBuilding(c, sprite, 64, 0));
}

export function streetsOf(s: GameState, ctx: SimContext): Streets {
  const { map } = s;
  return {
    road: (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.feature[y * map.w + x] === Feature.Road,
    plots: s.buildings.map((b) => ({
      id: b.id,
      type: b.type,
      look: shownAs(b, s, ctx.mission),
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
    })),
  };
}

/** The yards, ovens and low walls that fill free ground, in versions of the game that have them. */
interface Yards {
  fabricOf(s: GameState, ctx: SimContext): readonly { x: number; y: number; w: number; h: number }[];
}
const YARDS = import.meta.glob<Yards>('/src/render/scenery.ts', { eager: true });

export function measureTown(mission: string, years: number): Town {
  const { s, ctx } = play({ content: CONTENT, mission, difficulty: 'standard', years });
  const yards = Object.values(YARDS)[0];
  const taken = new Set<string>();
  for (const p of yards?.fabricOf(s, ctx) ?? [])
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) taken.add(`${x},${y}`);
  const holds = (x: number, y: number): boolean =>
    taken.has(`${x},${y}`) || s.map.feature[y * s.map.w + x] === Feature.Trees;
  return {
    mission,
    years,
    people: s.people,
    buildings: s.buildings.length,
    ...measure(streetsOf(s, ctx), holds),
  };
}
