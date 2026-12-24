// SPDX-License-Identifier: GPL-3.0-or-later
//
// The small valley behind the title: a real game on a small generated map, made by the game's own
// rules and never played by anyone. The first settlement stands on the river bank, fields are marked
// in the basin behind it, and the days are run on to the growing season so that the fields are green.
// It is a picture only: nothing here is saved, and a failure leaves the title without its valley.
import type { BuildingId, Content, Game, GameState, MissionDef, SimContext } from '../../core';
import { applyCommand, K, newGame, stepDay, Terrain } from '../../core';

const VALLEY_ID = 'title-valley';
/** Chosen by eye: the town sits beside a bend of the river with a wide basin behind it. */
const VALLEY_SEED = 3100;
/** Elevations are kept in quarter cubits. */
const QUARTERS = 4;
/** The basin, where an ordinary flood stands: fields go between these heights, in cubits. */
const FIELD_LOW = 9.5;
const FIELD_HIGH = 15.5;
/** How many field tiles are marked, and how far from the town, in tiles. */
const FIELD_COUNT = 110;
const FIELD_REACH = 12;
/** Every so many rows one is left bare, so that the fields lie in strips as they do on a real plain. */
const STRIP_ROWS = 5;
/** The day of the year the picture shows: the middle of the growing season. */
const SHOWN_DAY_OF_YEAR = 205;

/**
 * A valley small enough to make in a moment: a bank on each side, a basin behind the western one.
 * It is a mission of its own that is in no list, so the picture owes nothing to any mission of the
 * content (least of all to a hidden one) and stays the same whatever missions are added.
 */
function valleyMission(content: Content): MissionDef {
  return {
    id: VALLEY_ID,
    order: 0,
    hidden: true,
    text: 'ui.title.valley',
    yearBC: 2500,
    seed: VALLEY_SEED,
    map: {
      w: 44,
      h: 56,
      riverAt: 0.62,
      riverWidth: 5,
      meander: 0.55,
      plainWest: 15,
      plainEast: 6,
      desertWest: 5,
      desertEast: 4,
      marsh: 0.3,
      mounds: 2,
      trees: 6,
      limestone: 1,
      granite: 0,
      shape: 'valley',
    },
    start: {
      people: 24,
      stock: { grain: 160, fish: 30, reeds: 60, mudbrick: 40, wood: 20, pottery: 10 },
      known: [],
      deben: 0,
    },
    allowed: {
      buildings: Object.keys(content.buildings) as BuildingId[],
      discoveries: [],
      maxHouseLevel: 5,
      paint: ['road', 'grain', 'flax'],
    },
    flood: { mean: 15, spread: 0 },
    // A goal that is never reached: a valley with none would be won, and over, on its first day.
    goals: [{ k: 'population', n: 100000 }],
    mastery: [],
    lastYear: 0,
    partners: [],
    expeditions: [],
    requests: [],
    cards: [],
    historyCards: [],
  };
}

/** The middle of the town: its centre, or the middle of the map if there is none. */
export function townTile(s: GameState): { x: number; y: number } {
  const centre = s.buildings.find((b) => b.type === 'townCentre') ?? s.buildings[0];
  if (centre) return { x: centre.x + centre.w / 2, y: centre.y + centre.h / 2 };
  return { x: s.map.w / 2, y: s.map.h / 2 };
}

/** Marks strips of grain in the basin near the town, the nearest tiles first. */
function markFields(s: GameState, ctx: SimContext): void {
  const { map } = s;
  const town = townTile(s);
  const tiles: { i: number; far: number }[] = [];
  for (let i = 0; i < map.terrain.length; i++) {
    const x = i % map.w;
    const y = Math.floor(i / map.w);
    const height = map.elev[i] / QUARTERS;
    if (map.terrain[i] !== Terrain.Soil || height < FIELD_LOW || height > FIELD_HIGH) continue;
    if (y % STRIP_ROWS === 0) continue;
    const far = Math.hypot(x - town.x, y - town.y);
    if (far <= FIELD_REACH) tiles.push({ i, far });
  }
  tiles.sort((a, b) => a.far - b.far);
  applyCommand(s, ctx, {
    t: 'paint',
    tool: 'grain',
    tiles: tiles.slice(0, FIELD_COUNT).map((tile) => tile.i),
  });
}

/**
 * The valley for the title, or null if it cannot be made (the rules refuse). The caller draws it
 * with the real renderer.
 */
export function makeTitleValley(content: Content): Game | null {
  try {
    const mission = valleyMission(content);
    const game = newGame({ ...content, missions: [mission] }, VALLEY_ID, 'gentle');
    const { state, ctx } = game;
    markFields(state, ctx);
    for (let n = 0; n < K.daysPerYear && state.day % K.daysPerYear < SHOWN_DAY_OF_YEAR; n++) {
      stepDay(state, ctx);
      state.fx.length = 0;
    }
    return game;
  } catch (error) {
    // The title is still the title without its picture.
    console.warn(error);
    return null;
  }
}
