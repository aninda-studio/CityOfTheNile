// SPDX-License-Identifier: GPL-3.0-or-later
//
// The clear part of the map: what is left of the screen beside the strip, the bar and the buttons.
import { describe, expect, it } from 'vitest';
import { type Box, clearBox, cutAway, middleOf } from '../../../src/ui/game/clear';

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });

describe('the clear part of the map', () => {
  it('is the whole screen when nothing lies over it', () => {
    expect(clearBox(box(0, 0, 360, 740), [])).toEqual(box(0, 0, 360, 740));
    expect(cutAway(box(0, 0, 360, 740), box(400, 0, 500, 100))).toEqual(box(0, 0, 360, 740));
  });

  it('upright, lies between the strip at the head and the bar at the foot', () => {
    const strip = box(0, 0, 360, 110);
    const bar = box(0, 660, 360, 740);
    const clear = clearBox(box(0, 0, 360, 740), [strip, bar]);
    expect(clear).toEqual(box(0, 110, 360, 660));
    expect(middleOf(clear)).toEqual({ x: 180, y: 385 });
  });

  it('on its side, keeps clear of the buttons at the right as well', () => {
    const strip = box(0, 0, 915, 56);
    const bar = box(0, 340, 915, 412);
    const buttons = box(850, 120, 907, 332);
    const speed = box(690, 280, 842, 332);
    const clear = clearBox(box(0, 0, 915, 412), [strip, bar, buttons, speed]);
    // Left of the buttons and of the speed control, not under them.
    expect(clear.right).toBeLessThanOrEqual(690);
    expect(clear.top).toBe(56);
    expect(clear.bottom).toBe(340);
    expect(middleOf(clear).x).toBeLessThan(915 / 2);
  });

  it('takes the larger side of something that stands in the middle', () => {
    const clear = cutAway(box(0, 0, 100, 100), box(60, 0, 80, 100));
    expect(clear).toEqual(box(0, 0, 60, 100));
  });
});
