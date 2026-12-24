// SPDX-License-Identifier: GPL-3.0-or-later
import type { Content, MissionDef } from '../core/types';
import { BUILDINGS } from './buildings';
import { COMMON_CARDS } from './cards';
import { DISCOVERIES } from './discoveries';
import { GOODS } from './goods';
import { HOUSE_LEVELS } from './houses';
import { DEV_MISSION } from './missions/dev';
import { M1_VILLAGE } from './missions/m1-village';
import { M2_NEKHEN } from './missions/m2-nekhen';
import { M3_WHITE_WALLS } from './missions/m3-white-walls';
import { M4_SAQQARA } from './missions/m4-saqqara';
import { MONUMENTS } from './monuments';

/** Campaign missions are added to this list by src/content/missions/index.ts once written. */
const MISSIONS: readonly MissionDef[] = [DEV_MISSION, M1_VILLAGE, M2_NEKHEN, M3_WHITE_WALLS, M4_SAQQARA];

export const CONTENT: Content = {
  goods: GOODS,
  buildings: BUILDINGS,
  houseLevels: HOUSE_LEVELS,
  monuments: MONUMENTS,
  discoveries: DISCOVERIES,
  cards: COMMON_CARDS,
  missions: MISSIONS,
};

export function missionById(content: Content, id: string): MissionDef {
  const m = content.missions.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown mission: ${id}`);
  return m;
}
