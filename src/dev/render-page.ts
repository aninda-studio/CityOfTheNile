// SPDX-License-Identifier: GPL-3.0-or-later
//
// The development page for the map renderer (dev-render.html): the test scene full-window, with mouse
// and touch panning, pinch and wheel zoom, and buttons for the lenses, the ghost, reduced motion and
// effects. It is not part of the shipped app. Its wording is written here, not in the text tables,
// because no player ever sees it.
//
// The address may choose the state of the valley: `?season=flood|growing|harvest|dry` shows it in one
// season, `&works=0.5` sets how far every great work has come, and `&bare=1` hides the read-out and
// the buttons, for the pictures of the project page. `&land=dev` or `&land=wide` shows a bare generated
// valley instead of the test scene (the development mission's, or one with wide plains): the land as
// a new game finds it, which is what the ground art is judged on.
//
// The page also offers `window.__renderDev`, a handful of functions that the screenshot script
// (scripts/dev/shot-render.mjs) calls to set up each picture and to measure the frame time.
import { CONTENT } from '../content';
import {
  type BuildingId,
  type GameState,
  type PlacementCheck,
  REACH_IDS,
  type ReachId,
  Terrain,
} from '../core/types';
import { createRenderer, type EffectKind } from '../render';
import type { Ghost, Lens, RenderOptions } from '../render/types';
import { makeFixture, type Scene, type SceneLand, type SceneSeason } from './fixture';

type GhostMode = 'off' | 'building' | 'paint';

const LENSES: readonly Lens[] = ['none', 'flood', 'water', 'reach'];
const GHOST_MODES: readonly GhostMode[] = ['off', 'building', 'paint'];
const GHOST_BUILDING: BuildingId = 'granary';
const FLOOD_LEVELS: readonly number[] = [12, 14, 16, 18, 20];
/** A drag shorter than this many CSS pixels counts as a tap. */
const TAP_SLOP = 6;

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`The page has no element with the id ${id}.`);
  return el as T;
}

const canvas = byId<HTMLCanvasElement>('map');
const readout = byId<HTMLOutputElement>('readout');
const lensButton = byId<HTMLButtonElement>('lens');
const detailButton = byId<HTMLButtonElement>('detail');
const ghostButton = byId<HTMLButtonElement>('ghost');
const motionButton = byId<HTMLButtonElement>('motion');
const effectsButton = byId<HTMLButtonElement>('effects');

const SEASONS: readonly SceneSeason[] = ['test', 'flood', 'growing', 'harvest', 'dry'];
const LANDS: readonly SceneLand[] = ['town', 'dev', 'wide'];

/** The scene the page's address asks for; anything it does not name is left as in the test scene. */
function sceneFromAddress(query: URLSearchParams): Partial<Scene> {
  const scene: Partial<Scene> = {};
  const season = SEASONS.find((name) => name === query.get('season'));
  if (season) scene.season = season;
  const land = LANDS.find((name) => name === query.get('land'));
  if (land) scene.land = land;
  const works = Number(query.get('works') ?? Number.NaN);
  if (works >= 0 && works <= 1) scene.works = works;
  return scene;
}

const query = new URLSearchParams(window.location.search);
document.body.classList.toggle('bare', query.has('bare'));
const { state, ctx } = makeFixture(sceneFromAddress(query));
const renderer = createRenderer(canvas);
const options: RenderOptions = {
  lens: 'none',
  lensLevel: 16,
  lensReach: 'market',
  ghost: null,
  selectedId: 0,
  markTile: -1,
  timeMs: 0,
  dayFraction: 0,
  reducedMotion: false,
};
let ghostMode: GhostMode = 'off';
/** Last place the pointer was seen, in CSS pixels; the ghost follows it. */
const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

// ---------------------------------------------------------------- ghosts

/**
 * A plain stand-in for the placement rules, enough to show an allowed and a refused ghost: a tile is
 * acceptable if it is dry soil or sand with nothing on it.
 */
function tileFree(s: GameState, x: number, y: number): boolean {
  const map = s.map;
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
  const i = y * map.w + x;
  const t = map.terrain[i];
  const dry = t === Terrain.Soil || t === Terrain.Sand;
  return dry && !map.bld[i] && !map.water[i] && !map.feature[i] && !map.plan[i];
}

function checkFootprint(s: GameState, type: BuildingId, x: number, y: number): PlacementCheck {
  const def = CONTENT.buildings[type];
  const tiles: boolean[] = [];
  for (let ty = y; ty < y + def.h; ty++) {
    for (let tx = x; tx < x + def.w; tx++) tiles.push(tileFree(s, tx, ty));
  }
  const ok = tiles.every(Boolean);
  return { ok, why: ok ? 'ok' : 'occupied', tiles, warnings: [] };
}

/** A building ghost with its footprint centred on a tile. */
function buildingGhost(type: BuildingId, tx: number, ty: number): Ghost {
  const def = CONTENT.buildings[type];
  const x = tx - Math.floor(def.w / 2);
  const y = ty - Math.floor(def.h / 2);
  return { kind: 'building', b: type, x, y, check: checkFootprint(state, type, x, y) };
}

/** A paint ghost: a short stroke of road five tiles long through a tile. */
function paintGhost(tx: number, ty: number): Ghost {
  const tiles: number[] = [];
  const ok: boolean[] = [];
  for (let x = tx - 2; x <= tx + 2; x++) {
    if (x < 0 || x >= state.map.w || ty < 0 || ty >= state.map.h) continue;
    tiles.push(ty * state.map.w + x);
    ok.push(tileFree(state, x, ty));
  }
  return { kind: 'paint', tool: 'road', tiles, ok };
}

function refreshGhost(): void {
  if (ghostMode === 'off') {
    options.ghost = null;
    return;
  }
  const t = renderer.tileAt(pointer.x, pointer.y);
  options.ghost = ghostMode === 'building' ? buildingGhost(GHOST_BUILDING, t.x, t.y) : paintGhost(t.x, t.y);
}

// ---------------------------------------------------------------- buttons

function refreshButtons(): void {
  lensButton.textContent = `Lens: ${options.lens}`;
  detailButton.hidden = options.lens !== 'flood' && options.lens !== 'reach';
  detailButton.textContent =
    options.lens === 'flood' ? `Flood: ${options.lensLevel} cubits` : `Reach of: ${options.lensReach}`;
  ghostButton.textContent = `Ghost: ${ghostMode}`;
  motionButton.setAttribute('aria-pressed', String(options.reducedMotion));
}

function nextOf<T>(list: readonly T[], current: T): T {
  return list[(list.indexOf(current) + 1) % list.length] as T;
}

lensButton.addEventListener('click', () => {
  options.lens = nextOf(LENSES, options.lens);
  refreshButtons();
});
detailButton.addEventListener('click', () => {
  if (options.lens === 'flood') options.lensLevel = nextOf(FLOOD_LEVELS, options.lensLevel);
  else options.lensReach = nextOf(REACH_IDS, options.lensReach);
  refreshButtons();
});
ghostButton.addEventListener('click', () => {
  ghostMode = nextOf(GHOST_MODES, ghostMode);
  refreshGhost();
  refreshButtons();
});
motionButton.addEventListener('click', () => {
  options.reducedMotion = !options.reducedMotion;
  refreshButtons();
});
effectsButton.addEventListener('click', () => {
  const t = renderer.tileAt(window.innerWidth / 2, window.innerHeight / 2);
  renderer.addEffect('sparkle', t.x - 2, t.y);
  renderer.addEffect('dust', t.x, t.y);
  renderer.addEffect('rise', t.x + 2, t.y);
});

// ---------------------------------------------------------------- pointer, pinch and wheel

/** Fingers (or the mouse button) now down on the canvas, by pointer id. */
const down = new Map<number, { x: number; y: number }>();
let dragged = 0;

function pinchSpan(): number {
  const [a, b] = [...down.values()];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  down.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (down.size === 1) dragged = 0;
});

canvas.addEventListener('pointermove', (e) => {
  pointer.x = e.offsetX;
  pointer.y = e.offsetY;
  const p = down.get(e.pointerId);
  if (p) {
    const spanBefore = pinchSpan();
    const dx = e.offsetX - p.x;
    const dy = e.offsetY - p.y;
    p.x = e.offsetX;
    p.y = e.offsetY;
    dragged += Math.abs(dx) + Math.abs(dy);
    // Each finger of a pinch carries the map half the way; one finger alone carries it all the way.
    renderer.panBy(dx / down.size, dy / down.size);
    const span = pinchSpan();
    if (spanBefore > 0 && span > 0) {
      const [a, b] = [...down.values()];
      if (a && b) renderer.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, span / spanBefore);
    }
    renderer.clamp(state);
  }
  refreshGhost();
});

function release(e: PointerEvent): void {
  const wasTap = down.size === 1 && dragged < TAP_SLOP && e.type === 'pointerup';
  down.delete(e.pointerId);
  if (wasTap) tap(e.offsetX, e.offsetY);
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

/** A tap picks the building under it, or marks the bare tile. */
function tap(sx: number, sy: number): void {
  const t = renderer.tileAt(sx, sy);
  const map = state.map;
  const on = t.x >= 0 && t.y >= 0 && t.x < map.w && t.y < map.h;
  const i = t.y * map.w + t.x;
  options.selectedId = on ? (map.bld[i] ?? 0) : 0;
  options.markTile = on && options.selectedId === 0 ? i : -1;
}

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    renderer.zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015));
    renderer.clamp(state);
    refreshGhost();
  },
  { passive: false },
);

// ---------------------------------------------------------------- the loop

function fitWindow(): void {
  renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
  renderer.clamp(state);
}
window.addEventListener('resize', fitWindow);

let frames = 0;
let lastTick = performance.now();
let tickMs = 0;

function showReadout(): void {
  const st = renderer.stats;
  const cam = renderer.camera;
  readout.textContent =
    `draw ${st.meanMs.toFixed(2)} ms  frame ${tickMs.toFixed(1)} ms\n` +
    `zoom ${cam.zoom.toFixed(2)}  things ${st.standing}  figures ${st.actors}  ` +
    `pictures ${st.sprites}  waiting ${st.chunksPending}`;
}

/** What the screenshot script gets back from a timed run of frames, in milliseconds. */
interface FrameTimes {
  mean: number;
  p95: number;
  worst: number;
}

/** A run of frames being timed, or null. */
let timing: { left: number; finish: boolean; times: number[]; done: (t: FrameTimes) => void } | null = null;

const probe = document.createElement('canvas');
probe.width = 1;
probe.height = 1;
const probeCtx = probe.getContext('2d', { willReadFrequently: true });

/**
 * Makes the browser finish drawing the frame now, by copying a pixel of it out. Without this only the
 * time taken to issue the drawing commands is counted; the browser carries them out later.
 */
function finishDrawing(): void {
  if (!probeCtx) return;
  probeCtx.drawImage(canvas, 0, 0, 1, 1, 0, 0, 1, 1);
  probeCtx.getImageData(0, 0, 1, 1);
}

function recordFrame(start: number): void {
  if (!timing) return;
  if (timing.finish) finishDrawing();
  timing.times.push(performance.now() - start);
  if (--timing.left > 0) return;
  const sorted = timing.times.sort((a, b) => a - b);
  const mean = sorted.reduce((sum, v) => sum + v, 0) / sorted.length;
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  timing.done({ mean, p95, worst: sorted[sorted.length - 1] ?? 0 });
  timing = null;
}

function tick(now: number): void {
  options.timeMs = now;
  const start = performance.now();
  renderer.render(state, ctx, options);
  recordFrame(start);
  tickMs += (now - lastTick - tickMs) / 20;
  lastTick = now;
  if (++frames % 15 === 0) showReadout();
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------- hooks for the screenshot script

/**
 * Times the next `n` frames of the page's own loop. With `finish`, each frame's time includes the
 * browser carrying the drawing out, which is the fairer figure.
 */
function measure(n: number, finish: boolean): Promise<FrameTimes> {
  return new Promise((done) => {
    timing = { left: n, finish, times: [], done };
  });
}

/**
 * Zooms about the middle of the view and draws exactly one frame, as in the middle of a pinch, and
 * returns it as a PNG data URL: the frame in which cached ground and pictures are shown stretched.
 */
function midZoom(factor: number): string {
  renderer.zoomAt(window.innerWidth / 2, window.innerHeight / 2, factor);
  renderer.clamp(state);
  options.timeMs += 16;
  renderer.render(state, ctx, options);
  return canvas.toDataURL('image/png');
}

const hooks = {
  ready: false,
  state,
  ctx,
  renderer,
  options,
  /** Shows tile (tx, ty) in the middle of the view at a zoom. */
  look(tx: number, ty: number, zoom: number): void {
    renderer.camera.zoom = zoom;
    renderer.centreOn(tx, ty);
    renderer.clamp(state);
  },
  lens(lens: Lens, level = 16, reach: ReachId = 'market'): void {
    options.lens = lens;
    options.lensLevel = level;
    options.lensReach = reach;
    refreshButtons();
  },
  ghost(mode: GhostMode, tx = 0, ty = 0, type: BuildingId = GHOST_BUILDING): void {
    ghostMode = mode;
    if (mode === 'off') options.ghost = null;
    else options.ghost = mode === 'building' ? buildingGhost(type, tx, ty) : paintGhost(tx, ty);
    refreshButtons();
  },
  select(id: number, markTile = -1): void {
    options.selectedId = id;
    options.markTile = markTile;
  },
  reducedMotion(on: boolean): void {
    options.reducedMotion = on;
    refreshButtons();
  },
  effect(kind: EffectKind, tx: number, ty: number): void {
    renderer.addEffect(kind, tx, ty);
  },
  measure,
  midZoom,
};

declare global {
  interface Window {
    __renderDev?: typeof hooks;
  }
}

fitWindow();
hooks.look(state.map.w / 2, state.map.h / 2, 0.45);
refreshButtons();
window.__renderDev = hooks;
requestAnimationFrame((now) => {
  tick(now);
  hooks.ready = true;
});
