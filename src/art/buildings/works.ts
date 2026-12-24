// SPDX-License-Identifier: GPL-3.0-or-later
//
// The eight great works. Unlike ordinary buildings they are not dressed as a building site by
// `site.ts`: each painter reads the stage and the overall progress of the work (see `riseOf` in
// `works-kit.ts`) and shows it at that point, with its own ramps, scaffolds and gangs, so that the
// player sees it rise through every stage. The painters live in the `works-*.ts` modules.
import type { ArtGroup } from './kit';
import { CITY_RISE, obelisks, whiteWalls } from './works-city';
import { PYRAMID_RISE, pyramid, stepPyramid } from './works-pyramids';
import { greatTemple, sunTemple, TEMPLE_RISE } from './works-temples';
import { mastaba, rockTomb, TOMB_RISE } from './works-tombs';

export { stageAt } from './works-kit';

/**
 * Each great work's painter, its rise and the part of it that its icon shows: the whole of the small
 * ones, the most telling part of the large ones (the stepped mass, the gate, the gateway towers).
 */
export const WORKS: ArtGroup = {
  mastaba: { draw: mastaba, rise: TOMB_RISE.mastaba },
  whiteWalls: { draw: whiteWalls, rise: CITY_RISE.whiteWalls, icon: { x: 0.9, y: 3.3, w: 4.2, h: 2.7 } },
  stepPyramid: {
    draw: stepPyramid,
    rise: PYRAMID_RISE.stepPyramid,
    icon: { x: 0.6, y: -0.1, w: 6.8, h: 6.6 },
  },
  pyramid: { draw: pyramid, rise: PYRAMID_RISE.pyramid, icon: { x: 0.6, y: -0.55, w: 10.8, h: 11.15 } },
  sunTemple: { draw: sunTemple, rise: TEMPLE_RISE.sunTemple, icon: { x: 0.9, y: -0.8, w: 4.2, h: 5.0 } },
  greatTemple: { draw: greatTemple, rise: TEMPLE_RISE.greatTemple, icon: { x: 0, y: 5.5, w: 8, h: 4.5 } },
  rockTomb: { draw: rockTomb, rise: TOMB_RISE.rockTomb },
  obelisks: { draw: obelisks, rise: CITY_RISE.obelisks },
};
