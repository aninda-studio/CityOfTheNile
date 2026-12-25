// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stages of the great works. Materials and labour-days are the game's abstraction, scaled so that a
// monument takes several game years; they are not historical quantities.
import type { BuildingId, MonumentDef } from '../core/types';

export const MONUMENTS: Partial<Record<BuildingId, MonumentDef>> = {
  mastaba: {
    id: 'mastaba',
    maxWorkers: 40,
    maat: 3,
    stages: [
      { key: 'pit', materials: {}, work: 300 },
      { key: 'chamber', materials: { mudbrick: 200, wood: 10 }, work: 600 },
      { key: 'superstructure', materials: { mudbrick: 600 }, work: 1500 },
      // Brick, wood and reed matting: the earliest mastabas had no stone in them (designer's ruling).
      { key: 'facade', materials: { mudbrick: 200, wood: 10, reeds: 40 }, work: 600 },
    ],
  },
  whiteWalls: {
    id: 'whiteWalls',
    maxWorkers: 120,
    maat: 5,
    stages: [
      { key: 'footings', materials: { mudbrick: 600 }, work: 2000 },
      { key: 'walls', materials: { mudbrick: 2500 }, work: 8000 },
      { key: 'gate', materials: { mudbrick: 800, wood: 60 }, work: 4000 },
      { key: 'whitewash', materials: { limestone: 120 }, work: 2000 },
    ],
  },
  stepPyramid: {
    id: 'stepPyramid',
    maxWorkers: 300,
    maat: 8,
    stages: [
      { key: 'levelling', materials: {}, work: 3000 },
      // Limestone only: granite comes into the game with Giza (designer's ruling 13), and mission 4
      // has no way to fetch it.
      { key: 'shaft', materials: { limestone: 320 }, work: 5000 },
      { key: 'firstMastaba', materials: { limestone: 900 }, work: 9000 },
      { key: 'fourSteps', materials: { limestone: 1800 }, work: 16000 },
      { key: 'sixSteps', materials: { limestone: 2400 }, work: 20000 },
      { key: 'casing', materials: { limestone: 1000 }, work: 10000 },
    ],
  },
  pyramid: {
    id: 'pyramid',
    maxWorkers: 800,
    maat: 12,
    // About twice the step pyramid in stone and labour, not many times as the real one was: a mission
    // must fit an evening (docs/design/notes/missions.md, changed numbers). No gold: the research
    // records none for Khufu's pyramid.
    stages: [
      { key: 'levelling', materials: {}, work: 5000 },
      { key: 'causeway', materials: { limestone: 600 }, work: 7000 },
      { key: 'lowerCourses', materials: { limestone: 3800 }, work: 28000 },
      { key: 'chamber', materials: { limestone: 1800, granite: 300 }, work: 22000 },
      { key: 'upperCourses', materials: { limestone: 4000 }, work: 36000 },
      { key: 'casing', materials: { limestone: 1800 }, work: 22000 },
    ],
  },
  sunTemple: {
    id: 'sunTemple',
    maxWorkers: 150,
    maat: 6,
    stages: [
      // The research gives the altar and the masonry obelisk on its pedestal; the brick below them is
      // the game's own, and the stage is shown simply as "Levelling and foundations".
      { key: 'platform', materials: { mudbrick: 1500 }, work: 6000 },
      { key: 'court', materials: { limestone: 700 }, work: 8000 },
      { key: 'obelisk', materials: { limestone: 800, granite: 40 }, work: 12000 },
      // Masonry like the rest: the research records no metal on the altar or the obelisk.
      { key: 'altar', materials: { limestone: 100 }, work: 4000 },
    ],
  },
  greatTemple: {
    id: 'greatTemple',
    maxWorkers: 300,
    maat: 10,
    stages: [
      // The stages are those of the usual temple of the New Kingdom (sanctuary, hall of columns,
      // gateway towers), not the three terraces of Hatshepsut's own temple: the history note says so.
      // Labour cut by a third (docs/design/notes/missions.md, changed numbers): with the obelisks
      // beside it, the temple of mission 8 took a careful steward more than ten years.
      { key: 'foundations', materials: { mudbrick: 1000 }, work: 6000 },
      { key: 'sanctuary', materials: { limestone: 1500, granite: 40 }, work: 12000 },
      { key: 'hall', materials: { limestone: 3000, cedar: 60 }, work: 20000 },
      { key: 'pylon', materials: { limestone: 2500 }, work: 16000 },
      { key: 'decoration', materials: { gold: 10, incense: 20, linen: 40 }, work: 6000 },
    ],
  },
  rockTomb: {
    id: 'rockTomb',
    maxWorkers: 60,
    maat: 4,
    stages: [
      { key: 'cutting', materials: { tools: 10 }, work: 6000 },
      { key: 'chambers', materials: { tools: 10 }, work: 6000 },
      { key: 'painting', materials: { papyrus: 10, linen: 10 }, work: 3000 },
    ],
  },
  obelisks: {
    id: 'obelisks',
    maxWorkers: 150,
    maat: 5,
    stages: [
      { key: 'bases', materials: { limestone: 100 }, work: 2000 },
      { key: 'hauling', materials: { granite: 200, wood: 40 }, work: 8000 },
      { key: 'raising', materials: { cedar: 20 }, work: 12000 },
      // Shown to the player as "Finishing and dedication": the research does not say how the tips of
      // these obelisks were finished, so the name of the stage claims nothing about gilding.
      { key: 'gilding', materials: { gold: 6 }, work: 2000 },
    ],
  },
};
