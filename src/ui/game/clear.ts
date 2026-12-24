// SPDX-License-Identifier: GPL-3.0-or-later
//
// The part of the map that nothing of the interface lies over. The play screen opens with the town
// centre in the middle of it, upright and on its side alike, so that the first thing a player sees
// and touches is the town and not a button that happens to stand in front of it.

/** A box on the screen, in CSS pixels. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const area = (box: Box): number => Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top);

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/**
 * The largest box inside `part` that keeps clear of `cover`: what is left of it on one of the four
 * sides of the cover, whichever is biggest. A cover that does not touch the part changes nothing.
 */
export function cutAway(part: Box, cover: Box): Box {
  if (!overlaps(part, cover)) return part;
  const sides: Box[] = [
    { ...part, right: Math.min(part.right, cover.left) },
    { ...part, left: Math.max(part.left, cover.right) },
    { ...part, bottom: Math.min(part.bottom, cover.top) },
    { ...part, top: Math.max(part.top, cover.bottom) },
  ];
  return sides.reduce((best, side) => (area(side) > area(best) ? side : best));
}

/** The largest box of the screen that keeps clear of every cover, taking them one after another. */
export function clearBox(screen: Box, covers: readonly Box[]): Box {
  return covers.reduce(cutAway, screen);
}

export function middleOf(box: Box): { x: number; y: number } {
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}
