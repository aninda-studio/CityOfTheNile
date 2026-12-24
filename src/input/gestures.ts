// SPDX-License-Identifier: GPL-3.0-or-later
//
// Touch gestures on the map. The recogniser is plain arithmetic on pointer positions, so tests can
// feed it made-up fingers; `attachGestures` joins it to an element's pointer and wheel events.
//
// One finger drags the map, or paints when painting is on. Two fingers pinch and move the map
// together. A tap is a short touch that barely moves. A second finger arriving ends a tap or a
// paint stroke in progress: the stroke is cancelled, not finished, so nothing is painted by the
// first finger of a pinch. Nothing depends on a long press.

/** A finger (or the mouse) at a moment: position in CSS pixels relative to the element, time in ms. */
export interface PointerSample {
  id: number;
  x: number;
  y: number;
  t: number;
}

export type GestureEvent =
  | { k: 'tap'; x: number; y: number }
  /** The map should move with the fingers by this much. */
  | { k: 'pan'; dx: number; dy: number }
  /** Zoom by `factor`, keeping the point (x, y) still on screen. */
  | { k: 'zoom'; x: number; y: number; factor: number }
  | { k: 'paintStart'; x: number; y: number }
  | { k: 'paintMove'; x: number; y: number }
  /** The stroke is complete. */
  | { k: 'paintEnd' }
  /** The stroke is to be dropped: whatever it marked is unmarked. */
  | { k: 'paintCancel' };

export interface GestureOptions {
  /** How far, in CSS pixels, a finger may wander and still be tapping. */
  tapSlop: number;
  /** How long, in ms, a touch may last and still be a tap. */
  tapMs: number;
  /** Zoom per unit of wheel movement (as an exponent, so in and out undo each other). */
  wheelRate: number;
}

export const DEFAULT_GESTURES: GestureOptions = { tapSlop: 10, tapMs: 500, wheelRate: 0.0015 };

/** The most one wheel event may zoom, so a fast wheel does not fling the map. */
const WHEEL_STEP_MAX = 1.5;

export interface Recogniser {
  down(p: PointerSample): GestureEvent[];
  move(p: PointerSample): GestureEvent[];
  up(p: PointerSample): GestureEvent[];
  /** The system took the pointer away (a call came in, the palm was rejected). */
  cancel(id: number): GestureEvent[];
  wheel(x: number, y: number, deltaY: number): GestureEvent[];
  /** Whether one finger paints. Switching while a finger is down ends its stroke by cancelling it. */
  setPaint(on: boolean): GestureEvent[];
  painting(): boolean;
  /** Fingers down at present. */
  count(): number;
}

type Mode =
  /** Nothing down. */
  | 'idle'
  /** One finger down that has not moved far: it may yet be a tap. */
  | 'press'
  /** One finger moving the map. */
  | 'drag'
  /** One finger painting. */
  | 'paint'
  /** Two or more fingers, or what is left of them: moves and zooms, never taps or paints. */
  | 'multi';

interface Point {
  x: number;
  y: number;
}

function centreOf(points: Iterable<Point>): Point & { n: number } {
  let x = 0;
  let y = 0;
  let n = 0;
  for (const p of points) {
    x += p.x;
    y += p.y;
    n += 1;
  }
  return n === 0 ? { x: 0, y: 0, n } : { x: x / n, y: y / n, n };
}

/** Mean distance of the fingers from their centre: it grows as they spread, whatever their number. */
function spreadOf(points: Iterable<Point>, centre: Point): number {
  let sum = 0;
  let n = 0;
  for (const p of points) {
    sum += Math.hypot(p.x - centre.x, p.y - centre.y);
    n += 1;
  }
  return n < 2 ? 0 : sum / n;
}

export function createRecogniser(options: Partial<GestureOptions> = {}): Recogniser {
  const opt = { ...DEFAULT_GESTURES, ...options };
  const fingers = new Map<number, Point>();
  let mode: Mode = 'idle';
  let paintOn = false;
  /** Where and when the first finger came down. */
  let start = { x: 0, y: 0, t: 0 };
  /** Centre and spread of the fingers at the last event, to measure the next against. */
  let lastCentre: Point = { x: 0, y: 0 };
  let lastSpread = 0;

  /** Takes the fingers as they are now for the starting point, so a finger added or lifted causes no jump. */
  function rebase(): void {
    const centre = centreOf(fingers.values());
    lastCentre = centre;
    lastSpread = spreadOf(fingers.values(), centre);
  }

  /** Movement of the map since the last event: a pan by the centre, a zoom by the spread. */
  function moved(): GestureEvent[] {
    const out: GestureEvent[] = [];
    const centre = centreOf(fingers.values());
    const spread = spreadOf(fingers.values(), centre);
    const dx = centre.x - lastCentre.x;
    const dy = centre.y - lastCentre.y;
    if (dx !== 0 || dy !== 0) out.push({ k: 'pan', dx, dy });
    if (lastSpread > 0 && spread > 0 && spread !== lastSpread)
      out.push({ k: 'zoom', x: centre.x, y: centre.y, factor: spread / lastSpread });
    lastCentre = centre;
    lastSpread = spread;
    return out;
  }

  function down(p: PointerSample): GestureEvent[] {
    const out: GestureEvent[] = [];
    const first = fingers.size === 0;
    fingers.set(p.id, { x: p.x, y: p.y });
    if (first) {
      start = { x: p.x, y: p.y, t: p.t };
      mode = paintOn ? 'paint' : 'press';
      if (paintOn) out.push({ k: 'paintStart', x: p.x, y: p.y });
    } else {
      if (mode === 'paint') out.push({ k: 'paintCancel' });
      mode = 'multi';
    }
    rebase();
    return out;
  }

  function move(p: PointerSample): GestureEvent[] {
    const finger = fingers.get(p.id);
    if (!finger) return [];
    finger.x = p.x;
    finger.y = p.y;
    if (mode === 'paint') return [{ k: 'paintMove', x: p.x, y: p.y }];
    if (mode === 'press') {
      if (Math.hypot(p.x - start.x, p.y - start.y) <= opt.tapSlop) return [];
      // The map catches up with the finger at once: the first pan carries the whole way from the start.
      mode = 'drag';
    }
    return moved();
  }

  function up(p: PointerSample): GestureEvent[] {
    if (!fingers.has(p.id)) return [];
    const out = move(p);
    fingers.delete(p.id);
    if (mode === 'press' && p.t - start.t <= opt.tapMs) out.push({ k: 'tap', x: p.x, y: p.y });
    if (mode === 'paint') out.push({ k: 'paintEnd' });
    if (fingers.size === 0) mode = 'idle';
    rebase();
    return out;
  }

  function cancel(id: number): GestureEvent[] {
    if (!fingers.delete(id)) return [];
    const out: GestureEvent[] = mode === 'paint' ? [{ k: 'paintCancel' }] : [];
    // What is left may move the map but is no longer a tap or a stroke.
    mode = fingers.size === 0 ? 'idle' : 'multi';
    rebase();
    return out;
  }

  function wheel(x: number, y: number, deltaY: number): GestureEvent[] {
    if (!Number.isFinite(deltaY) || deltaY === 0) return [];
    const raw = Math.exp(-deltaY * opt.wheelRate);
    const factor = Math.min(WHEEL_STEP_MAX, Math.max(1 / WHEEL_STEP_MAX, raw));
    return [{ k: 'zoom', x, y, factor }];
  }

  function setPaint(on: boolean): GestureEvent[] {
    if (on === paintOn) return [];
    paintOn = on;
    if (mode !== 'paint') return [];
    // The finger that was painting goes on as part of a map move, so that lifting it paints nothing.
    mode = 'multi';
    return [{ k: 'paintCancel' }];
  }

  return { down, move, up, cancel, wheel, setPaint, painting: () => paintOn, count: () => fingers.size };
}

// ---------------------------------------------------------------- joining it to an element

export interface GestureHandlers {
  tap?(x: number, y: number): void;
  pan?(dx: number, dy: number): void;
  zoom?(x: number, y: number, factor: number): void;
  paintStart?(x: number, y: number): void;
  paintMove?(x: number, y: number): void;
  paintEnd?(): void;
  paintCancel?(): void;
}

export interface GestureBinding {
  /** Whether one finger paints (true) or moves the map (false). */
  setPaint(on: boolean): void;
  /** Stops listening. */
  destroy(): void;
}

/** Hands recognised gestures to the handlers that want them. */
export function dispatchGestures(events: readonly GestureEvent[], h: GestureHandlers): void {
  for (const e of events) {
    switch (e.k) {
      case 'tap':
        h.tap?.(e.x, e.y);
        break;
      case 'pan':
        h.pan?.(e.dx, e.dy);
        break;
      case 'zoom':
        h.zoom?.(e.x, e.y, e.factor);
        break;
      case 'paintStart':
        h.paintStart?.(e.x, e.y);
        break;
      case 'paintMove':
        h.paintMove?.(e.x, e.y);
        break;
      case 'paintEnd':
        h.paintEnd?.();
        break;
      case 'paintCancel':
        h.paintCancel?.();
        break;
    }
  }
}

/** Pixels in a wheel "line" and "page", for mice that report in those. */
const WHEEL_LINE_PX = 16;
const WHEEL_PAGE_PX = 400;

/**
 * Listens to the element's pointers and wheel and calls the handlers with positions in CSS pixels
 * relative to the element (what `MapRenderer.tileAt` and `zoomAt` take). The element stops the
 * browser's own panning and zooming over it.
 */
export function attachGestures(
  element: HTMLElement,
  handlers: GestureHandlers,
  options: Partial<GestureOptions> = {},
): GestureBinding {
  const recogniser = createRecogniser(options);
  const touchActionWas = element.style.touchAction;
  element.style.touchAction = 'none';

  function sample(e: PointerEvent): PointerSample {
    const box = element.getBoundingClientRect();
    return { id: e.pointerId, x: e.clientX - box.left, y: e.clientY - box.top, t: e.timeStamp };
  }

  function onDown(e: PointerEvent): void {
    // Only the main mouse button; fingers and pens always report button 0.
    if (e.button !== 0) return;
    // Capture keeps the moves coming when the finger slides off the map onto a bar.
    try {
      element.setPointerCapture(e.pointerId);
    } catch {
      // The pointer is already gone: the up or cancel that follows clears it.
    }
    dispatchGestures(recogniser.down(sample(e)), handlers);
  }

  const onMove = (e: PointerEvent) => dispatchGestures(recogniser.move(sample(e)), handlers);
  const onUp = (e: PointerEvent) => dispatchGestures(recogniser.up(sample(e)), handlers);
  const onCancel = (e: PointerEvent) => dispatchGestures(recogniser.cancel(e.pointerId), handlers);

  function onWheel(e: WheelEvent): void {
    e.preventDefault();
    const box = element.getBoundingClientRect();
    const unit = e.deltaMode === 1 ? WHEEL_LINE_PX : e.deltaMode === 2 ? WHEEL_PAGE_PX : 1;
    dispatchGestures(recogniser.wheel(e.clientX - box.left, e.clientY - box.top, e.deltaY * unit), handlers);
  }

  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);
  element.addEventListener('pointercancel', onCancel);
  element.addEventListener('wheel', onWheel, { passive: false });

  return {
    setPaint: (on) => dispatchGestures(recogniser.setPaint(on), handlers),
    destroy: () => {
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('pointercancel', onCancel);
      element.removeEventListener('wheel', onWheel);
      element.style.touchAction = touchActionWas;
    },
  };
}
