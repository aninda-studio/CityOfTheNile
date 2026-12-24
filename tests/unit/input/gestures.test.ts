// SPDX-License-Identifier: GPL-3.0-or-later
//
// The recogniser fed with made-up fingers.
import { describe, expect, it } from 'vitest';
import {
  createRecogniser,
  DEFAULT_GESTURES,
  dispatchGestures,
  type GestureEvent,
} from '../../../src/input/gestures';

const at = (id: number, x: number, y: number, t = 0) => ({ id, x, y, t });

/** Sums what a run of events would do to the map. */
function sum(events: GestureEvent[]) {
  let dx = 0;
  let dy = 0;
  let zoom = 1;
  for (const e of events) {
    if (e.k === 'pan') {
      dx += e.dx;
      dy += e.dy;
    }
    if (e.k === 'zoom') zoom *= e.factor;
  }
  return { dx, dy, zoom };
}

const kinds = (events: GestureEvent[]) => events.map((e) => e.k);

/** Runs a list of steps and gathers everything recognised. */
function run(steps: (() => GestureEvent[])[]): GestureEvent[] {
  return steps.flatMap((step) => step());
}

describe('a tap', () => {
  it('is a short touch that does not move', () => {
    const r = createRecogniser();
    expect(r.down(at(1, 100, 200, 0))).toEqual([]);
    expect(r.up(at(1, 100, 200, 120))).toEqual([{ k: 'tap', x: 100, y: 200 }]);
    expect(r.count()).toBe(0);
  });

  it('may wander a little', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 100, 200, 0)),
      () => r.move(at(1, 104, 203, 40)),
      () => r.up(at(1, 105, 204, 90)),
    ]);
    expect(events).toEqual([{ k: 'tap', x: 105, y: 204 }]);
  });

  it('is not a touch held long: nothing depends on a long press', () => {
    const r = createRecogniser();
    r.down(at(1, 50, 50, 0));
    expect(r.up(at(1, 50, 50, DEFAULT_GESTURES.tapMs + 1))).toEqual([]);
  });

  it('is not a touch that moved away, even if it came back', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 50, 50, 0)),
      () => r.move(at(1, 90, 50, 30)),
      () => r.move(at(1, 50, 50, 60)),
      () => r.up(at(1, 50, 50, 90)),
    ]);
    expect(kinds(events)).not.toContain('tap');
    expect(sum(events).dx).toBeCloseTo(0);
  });

  it('follows another tap', () => {
    const r = createRecogniser();
    r.down(at(1, 10, 10, 0));
    r.up(at(1, 10, 10, 50));
    r.down(at(2, 200, 300, 400));
    expect(r.up(at(2, 200, 300, 450))).toEqual([{ k: 'tap', x: 200, y: 300 }]);
  });
});

describe('one finger dragging', () => {
  it('moves the map with the finger, the whole way from where it came down', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 100, 100, 0)),
      () => r.move(at(1, 106, 100, 16)),
      () => r.move(at(1, 130, 110, 32)),
      () => r.move(at(1, 160, 140, 48)),
      () => r.up(at(1, 160, 140, 64)),
    ]);
    expect(kinds(events).every((k) => k === 'pan')).toBe(true);
    expect(sum(events)).toEqual({ dx: 60, dy: 40, zoom: 1 });
  });

  it('says nothing while the finger is still within the slop', () => {
    const r = createRecogniser();
    r.down(at(1, 100, 100, 0));
    expect(r.move(at(1, 100 + DEFAULT_GESTURES.tapSlop, 100, 16))).toEqual([]);
    expect(kinds(r.move(at(1, 101 + DEFAULT_GESTURES.tapSlop, 100, 32)))).toEqual(['pan']);
  });

  it('ignores a pointer that never came down (a mouse passing over)', () => {
    const r = createRecogniser();
    expect(r.move(at(7, 10, 10))).toEqual([]);
    expect(r.up(at(7, 10, 10))).toEqual([]);
    expect(r.cancel(7)).toEqual([]);
  });
});

describe('two fingers', () => {
  it('zoom in as they spread, about the point between them', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 100, 200, 0)),
      () => r.down(at(2, 200, 200, 10)),
      () => r.move(at(1, 50, 200, 20)),
      () => r.move(at(2, 250, 200, 20)),
    ]);
    expect(sum(events).zoom).toBeCloseTo(2);
    expect(sum(events).dx).toBeCloseTo(0);
    const last = events[events.length - 1];
    expect(last).toMatchObject({ k: 'zoom', x: 150, y: 200 });
  });

  it('zoom out as they close', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 0, 0, 0)),
      () => r.down(at(2, 0, 300, 10)),
      () => r.move(at(2, 0, 100, 20)),
    ]);
    expect(sum(events).zoom).toBeCloseTo(1 / 3);
  });

  it('move the map when they move together, without zooming', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 100, 100, 0)),
      () => r.down(at(2, 200, 100, 10)),
      () => r.move(at(1, 130, 140, 20)),
      () => r.move(at(2, 230, 140, 20)),
    ]);
    const total = sum(events);
    expect(total.dx).toBeCloseTo(30);
    expect(total.dy).toBeCloseTo(40);
    expect(total.zoom).toBeCloseTo(1);
  });

  it('pinch and move at once', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 100, 100, 0)),
      () => r.down(at(2, 200, 100, 10)),
      () => r.move(at(1, 100, 150, 20)),
      () => r.move(at(2, 300, 150, 20)),
    ]);
    const total = sum(events);
    expect(total.zoom).toBeCloseTo(2);
    expect(total.dx).toBeCloseTo(50);
    expect(total.dy).toBeCloseTo(50);
  });

  it('cancel a tap in progress: lifting both is not a tap', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 100, 100, 0)),
      () => r.down(at(2, 180, 100, 30)),
      () => r.up(at(2, 180, 100, 60)),
      () => r.up(at(1, 100, 100, 90)),
    ]);
    expect(events).toEqual([]);
    expect(r.count()).toBe(0);
  });

  it('cause no jump when the second finger arrives or leaves', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 100, 100, 0)),
      () => r.move(at(1, 150, 100, 10)),
      () => r.down(at(2, 300, 300, 20)),
      () => r.up(at(2, 300, 300, 30)),
      // The finger left behind goes on moving the map.
      () => r.move(at(1, 160, 100, 40)),
      () => r.up(at(1, 160, 100, 50)),
    ]);
    expect(sum(events)).toEqual({ dx: 60, dy: 0, zoom: 1 });
    expect(kinds(events)).not.toContain('tap');
  });

  it('work with a third finger resting on the glass', () => {
    const r = createRecogniser();
    const events = run([
      () => r.down(at(1, 100, 100, 0)),
      () => r.down(at(2, 200, 100, 0)),
      () => r.down(at(3, 150, 300, 0)),
      () => r.move(at(1, 130, 100, 10)),
      () => r.move(at(2, 230, 100, 10)),
      () => r.move(at(3, 180, 300, 10)),
    ]);
    expect(sum(events).dx).toBeCloseTo(30);
    expect(sum(events).zoom).toBeCloseTo(1);
    expect(r.count()).toBe(3);
  });
});

describe('painting', () => {
  it('is a one-finger stroke when painting is on', () => {
    const r = createRecogniser();
    r.setPaint(true);
    expect(r.painting()).toBe(true);
    const events = run([
      () => r.down(at(1, 10, 10, 0)),
      () => r.move(at(1, 40, 10, 16)),
      () => r.move(at(1, 80, 20, 32)),
      () => r.up(at(1, 80, 20, 48)),
    ]);
    expect(events).toEqual([
      { k: 'paintStart', x: 10, y: 10 },
      { k: 'paintMove', x: 40, y: 10 },
      { k: 'paintMove', x: 80, y: 20 },
      { k: 'paintMove', x: 80, y: 20 },
      { k: 'paintEnd' },
    ]);
  });

  it('paints a single tile on a tap, and reports no tap', () => {
    const r = createRecogniser();
    r.setPaint(true);
    const events = run([() => r.down(at(1, 10, 10, 0)), () => r.up(at(1, 10, 10, 80))]);
    expect(kinds(events)).toEqual(['paintStart', 'paintMove', 'paintEnd']);
  });

  it('is cancelled, not finished, when a second finger arrives; the two then move the map', () => {
    const r = createRecogniser();
    r.setPaint(true);
    const events = run([
      () => r.down(at(1, 100, 100, 0)),
      () => r.move(at(1, 120, 100, 16)),
      () => r.down(at(2, 200, 100, 32)),
      () => r.move(at(1, 110, 120, 48)),
      () => r.move(at(2, 220, 120, 48)),
      () => r.up(at(2, 220, 120, 64)),
      () => r.move(at(1, 130, 120, 80)),
      () => r.up(at(1, 130, 120, 96)),
    ]);
    expect(kinds(events).slice(0, 3)).toEqual(['paintStart', 'paintMove', 'paintCancel']);
    const after = events.slice(3);
    // Nothing more is painted and the stroke is never ended: only the map moves.
    expect(after.every((e) => e.k === 'pan' || e.k === 'zoom')).toBe(true);
    expect(after.length).toBeGreaterThan(0);
    expect(kinds(events)).not.toContain('paintEnd');
    expect(kinds(events)).not.toContain('tap');
  });

  it('starts afresh with the next single finger after a cancelled stroke', () => {
    const r = createRecogniser();
    r.setPaint(true);
    r.down(at(1, 0, 0, 0));
    r.down(at(2, 50, 0, 5));
    r.up(at(1, 0, 0, 10));
    r.up(at(2, 50, 0, 15));
    expect(kinds(r.down(at(3, 70, 70, 100)))).toEqual(['paintStart']);
  });

  it('is cancelled when the system takes the finger away', () => {
    const r = createRecogniser();
    r.setPaint(true);
    r.down(at(1, 0, 0, 0));
    r.move(at(1, 30, 0, 10));
    expect(r.cancel(1)).toEqual([{ k: 'paintCancel' }]);
    expect(r.count()).toBe(0);
  });

  it('is cancelled when painting is switched off under the finger, which then paints nothing', () => {
    const r = createRecogniser();
    r.setPaint(true);
    r.down(at(1, 0, 0, 0));
    expect(r.setPaint(false)).toEqual([{ k: 'paintCancel' }]);
    const rest = [...r.move(at(1, 40, 0, 10)), ...r.up(at(1, 40, 0, 20))];
    expect(rest.every((e) => e.k === 'pan')).toBe(true);
  });

  it('moves the map with one finger when painting is off', () => {
    const r = createRecogniser();
    r.setPaint(true);
    expect(r.setPaint(false)).toEqual([]);
    const events = run([
      () => r.down(at(1, 0, 0, 0)),
      () => r.move(at(1, 50, 0, 10)),
      () => r.up(at(1, 50, 0, 20)),
    ]);
    expect(kinds(events).every((k) => k === 'pan')).toBe(true);
  });
});

describe('a cancelled touch', () => {
  it('is never a tap', () => {
    const r = createRecogniser();
    r.down(at(1, 10, 10, 0));
    expect(r.cancel(1)).toEqual([]);
    expect(r.up(at(1, 10, 10, 30))).toEqual([]);
  });

  it('leaves the other finger moving the map', () => {
    const r = createRecogniser();
    r.down(at(1, 10, 10, 0));
    r.down(at(2, 110, 10, 0));
    r.cancel(2);
    const events = [...r.move(at(1, 30, 10, 10)), ...r.up(at(1, 30, 10, 20))];
    expect(sum(events)).toEqual({ dx: 20, dy: 0, zoom: 1 });
  });
});

describe('the mouse wheel', () => {
  it('zooms in when rolled away and out when rolled back, about the pointer', () => {
    const r = createRecogniser();
    const [zoomIn] = r.wheel(300, 200, -100);
    const [zoomOut] = r.wheel(300, 200, 100);
    expect(zoomIn).toMatchObject({ k: 'zoom', x: 300, y: 200 });
    if (zoomIn.k !== 'zoom' || zoomOut.k !== 'zoom') throw new Error('not a zoom');
    expect(zoomIn.factor).toBeGreaterThan(1);
    expect(zoomOut.factor).toBeLessThan(1);
    expect(zoomIn.factor * zoomOut.factor).toBeCloseTo(1);
  });

  it('never flings the map, and ignores nonsense', () => {
    const r = createRecogniser();
    const [fast] = r.wheel(0, 0, -100_000);
    expect(fast.k === 'zoom' && fast.factor).toBeLessThanOrEqual(1.5);
    expect(r.wheel(0, 0, 0)).toEqual([]);
    expect(r.wheel(0, 0, Number.NaN)).toEqual([]);
  });
});

describe('handing gestures on', () => {
  it('calls the handler for each kind and skips those not given', () => {
    const calls: string[] = [];
    const events: GestureEvent[] = [
      { k: 'tap', x: 1, y: 2 },
      { k: 'pan', dx: 3, dy: 4 },
      { k: 'zoom', x: 5, y: 6, factor: 2 },
      { k: 'paintStart', x: 7, y: 8 },
      { k: 'paintMove', x: 9, y: 10 },
      { k: 'paintEnd' },
      { k: 'paintCancel' },
    ];
    dispatchGestures(events, {
      tap: (x, y) => calls.push(`tap ${x} ${y}`),
      pan: (dx, dy) => calls.push(`pan ${dx} ${dy}`),
      zoom: (x, y, f) => calls.push(`zoom ${x} ${y} ${f}`),
      paintStart: (x, y) => calls.push(`start ${x} ${y}`),
      paintMove: (x, y) => calls.push(`move ${x} ${y}`),
      paintEnd: () => calls.push('end'),
      paintCancel: () => calls.push('cancel'),
    });
    expect(calls).toEqual(['tap 1 2', 'pan 3 4', 'zoom 5 6 2', 'start 7 8', 'move 9 10', 'end', 'cancel']);
    expect(() => dispatchGestures(events, {})).not.toThrow();
  });
});

describe('joined to an element', () => {
  /** As much of an element as attachGestures touches. */
  function fakeElement() {
    const listeners = new Map<string, (e: unknown) => void>();
    const element = {
      style: { touchAction: 'auto' },
      captured: [] as number[],
      getBoundingClientRect: () => ({ left: 20, top: 100 }),
      setPointerCapture: (id: number) => void element.captured.push(id),
      addEventListener: (type: string, fn: (e: unknown) => void) => void listeners.set(type, fn),
      removeEventListener: (type: string) => void listeners.delete(type),
    };
    const fire = (type: string, e: object) => listeners.get(type)?.(e);
    return { element, listeners, fire };
  }

  const pointer = (pointerId: number, clientX: number, clientY: number, timeStamp: number, button = 0) => ({
    pointerId,
    clientX,
    clientY,
    timeStamp,
    button,
  });

  it('gives positions relative to the element, and cleans up after itself', async () => {
    const { attachGestures } = await import('../../../src/input/gestures');
    const { element, listeners, fire } = fakeElement();
    const calls: string[] = [];
    const binding = attachGestures(element as unknown as HTMLElement, {
      tap: (x, y) => calls.push(`tap ${x} ${y}`),
      pan: (dx, dy) => calls.push(`pan ${dx} ${dy}`),
      zoom: (x, y, f) => calls.push(`zoom ${x} ${y} ${f > 1 ? 'in' : 'out'}`),
      paintStart: (x, y) => calls.push(`start ${x} ${y}`),
      paintEnd: () => calls.push('end'),
      paintCancel: () => calls.push('cancel'),
    });
    expect(element.style.touchAction).toBe('none');

    fire('pointerdown', pointer(1, 120, 300, 0));
    fire('pointerup', pointer(1, 120, 300, 50));
    expect(calls).toEqual(['tap 100 200']);
    expect(element.captured).toEqual([1]);

    // The right mouse button does nothing.
    fire('pointerdown', pointer(2, 50, 150, 100, 2));
    fire('pointerup', pointer(2, 50, 150, 120, 2));
    expect(calls).toHaveLength(1);

    let prevented = false;
    fire('wheel', {
      clientX: 70,
      clientY: 160,
      deltaY: -3,
      deltaMode: 1,
      preventDefault: () => {
        prevented = true;
      },
    });
    expect(prevented).toBe(true);
    expect(calls[1]).toBe('zoom 50 60 in');

    binding.setPaint(true);
    fire('pointerdown', pointer(3, 30, 110, 200));
    fire('pointercancel', pointer(3, 30, 110, 210));
    expect(calls.slice(2)).toEqual(['start 10 10', 'cancel']);

    binding.destroy();
    expect(listeners.size).toBe(0);
    expect(element.style.touchAction).toBe('auto');
  });
});
