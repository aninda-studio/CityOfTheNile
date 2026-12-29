// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where a boat lies at the bank: with her bow drawn up on it (docs/research/visual/town-boats.md, dock and ferry) and
// pointing up the river, so that the stream presses her stern to the bank and not away from it
// (docs/research/life/nature-in-numbers.md 6.5). The less room the river has for those who pass, the closer along the
// bank she lies; and when the water falls or rises she goes with it.
import { G, type Land } from '../land';
import type { Helm, Point } from '../steps';
import type { Fairway, Reach } from './fairway';

/** Where the middle of a boat is that lies at the bank, and the way she points. */
export interface Berth {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
}

/** What has to be known of a hull. */
interface Shape {
  readonly length: number;
  readonly breadth: number;
}

/** So much of a bow lies on the bank, in tiles. */
const DRAWN_UP = 0.08;
/** The channel that is left free for others, in tiles: enough for the broadest ship. */
const LEAVES = 1;
/** The least angle between a boat and the stream; and that at which she lies where there is room: a small boat, a ship. */
const ALONG = 0.14;
const SMALL = 0.7;
const LARGE = 0.38;
/** Longer than that it is a ship. */
const SHIP = 2;
/** Water that she needs beside her on the side of the bank, in tiles, and how far she is moved out for it at most. */
const AFLOAT = 0.02;
const OUT = 1.6;
/** Where along her, as a share of her length from the middle to the bow, it is looked whether she lies in the water. */
const LOOKED_AT = [-0.45, -0.25, 0, 0.2];

/** Tiles that a hull reaches out into the river from the water's edge, turned so far away from the bank. */
const reachesOut = ({ length, breadth }: Shape, angle: number): number =>
  (length - DRAWN_UP) * Math.sin(angle) + breadth * 0.4 * Math.cos(angle);

/** The berth of a boat whose bow is drawn up on the bank at a point of the water's edge. */
export function berthAt(land: Land, fair: Fairway, boat: Shape, bow: Point): Berth {
  const level = land.cubits;
  const { down, west, east, wide, middle } = fair.at(bow.y, level, REACH);
  const aside = (bow.x - middle) / wide;
  const atWest = aside < 0;
  const free = (atWest ? east - aside : west + aside) - LEAVES;
  const { length, breadth } = boat;
  for (let angle = length > SHIP ? LARGE : SMALL; ; angle = Math.max(ALONG, angle - 0.06)) {
    const heading = down + Math.PI + (atWest ? angle : -angle);
    const [c, s] = [Math.cos(heading), Math.sin(heading)];
    const back = length / 2 - DRAWN_UP;
    let [x, y] = [bow.x - c * back, bow.y - s * back];
    // The bank is no straight line: where it comes out beside her, or before a bay in it, she lies farther off.
    const [ox, oy] = atWest ? [-s, c] : [s, -c];
    const wet = (at: number): boolean =>
      land.depthAt(x + c * length * at + ox * breadth * 0.38, y + s * length * at + oy * breadth * 0.38) >
      AFLOAT;
    let out = 0;
    for (; out < OUT && !LOOKED_AT.every(wet); out += 0.05) {
      x -= ox * 0.05;
      y -= oy * 0.05;
    }
    if (angle <= ALONG || out + reachesOut(boat, angle) <= free) return { x, y, heading };
  }
}

/** Water under a hull that floats free, in tiles; how far off her berth she does so; how far a crew turns her there. */
const FREE = 0.06;
const [NEAREST, FARTHEST] = [0.5, 1.7];
const TURNS = 1;
const ALL_ALONG = [-0.46, -0.23, 0, 0.23, 0.46];

/**
 * The place nearest to a berth where a boat floats free, whether she points a little to the one bank or to the other:
 * there a crew turns her before she sets out, and from there she is brought in.
 */
export function offBerth(land: Land, fair: Fairway, boat: Shape, { x, y, heading }: Berth): Point {
  const { down, middle } = fair.at(y, land.cubits, REACH);
  // Astern, and out into the river.
  const east = x < middle ? 1 : -1;
  const dx = -Math.cos(heading) - Math.sin(down) * east;
  const dy = -Math.sin(heading) + Math.cos(down) * east;
  const all = Math.hypot(dx, dy);
  let best: Point = { x, y };
  let most = Number.NEGATIVE_INFINITY;
  for (let far = NEAREST; far <= FARTHEST; far += 0.1) {
    const at = { x: x + (dx / all) * far, y: y + (dy / all) * far };
    const least = Math.min(
      depthUnder(land, boat, at, down + Math.PI + TURNS),
      depthUnder(land, boat, at, down + Math.PI - TURNS),
    );
    if (least > most) [best, most] = [at, least];
    if (least > FREE) break;
  }
  return best;
}

/** The least depth under the keel of a boat, and at its sides amidships. */
function depthUnder(land: Land, { length, breadth }: Shape, { x, y }: Point, heading: number): number {
  const [c, s] = [Math.cos(heading), Math.sin(heading)];
  let least = Number.POSITIVE_INFINITY;
  for (const at of ALL_ALONG) least = Math.min(least, land.depthAt(x + c * length * at, y + s * length * at));
  for (const side of [-0.45, 0.45])
    least = Math.min(least, land.depthAt(x - s * breadth * side, y + c * breadth * side));
  return least;
}

/** Poles and ropes bring her to a point and hold her there, turned so. */
export function moors(helm: Helm, x: number, y: number, heading: number): Helm {
  helm.x = x;
  helm.y = y;
  helm.berth = heading;
  helm.through = 0;
  helm.act = 'stand';
  helm.driven = false;
  helm.streamX = 0;
  helm.streamY = 0;
  return helm;
}

/** Ground beside which a boat may be tied up for a night, a dike or a path too: nobody's house, no canal, no reeds. */
const MOORS: ReadonlySet<number> = new Set([
  G.Grass,
  G.Bare,
  G.Sown,
  G.Growing,
  G.Stubble,
  G.Sand,
  G.Shelf,
  G.Parched,
  G.Trees,
  G.Dike,
  G.Road,
]);

/** The water's edge at a row, on the west bank (-1) or the east bank (1); null where no boat can be tied up. */
export function brinkAt(land: Land, fair: Fairway, side: -1 | 1, y: number): Point | null {
  const { middle, west, east, wide } = fair.at(y, land.cubits, REACH);
  const from = middle + (side < 0 ? -west : east) * wide;
  for (let out = 0; out < 3; out += 0.1) {
    if (land.depthAt(from + side * out, y) > 0) continue;
    let [wet, dry] = [out - 0.1, out];
    for (let n = 0; n < 4; n++) {
      const mid = (wet + dry) / 2;
      if (land.depthAt(from + side * mid, y) > 0) wet = mid;
      else dry = mid;
    }
    const x = from + side * dry;
    const holds = [0.4, 1.1].every((on) => MOORS.has(land.groundAt(x + side * on, y)));
    return holds ? { x, y } : null;
  }
  return null;
}

const REACH: Reach = { middle: 0, west: 0, east: 0, down: 0, wide: 1 };
