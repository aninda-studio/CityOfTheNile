// SPDX-License-Identifier: GPL-3.0-or-later
//
// The map: a canvas that fills the screen, the renderer drawing on it once every animation frame, the
// game clock moved on by the same frame, and the player's fingers joined to the camera and to the
// placing controller. The renderer puts a second canvas of its own just below this one, for the picture
// of the town itself; this one keeps the marks that lie over it, and takes all touches. Until the
// pictures of a town are there, a veil lies over both and the game's clock stands still. Everything else
// the player sees over the map (bars, sheets) is drawn by others.
import { useEffect, useRef } from 'preact/hooks';
import type { AudioScene } from '../../app/contract';
import type { MapShows } from '../../app/selftest';
import type { Fx, GameState, ReachId, SimContext } from '../../core';
import { hudView } from '../../core';
import { attachGestures } from '../../input/gestures';
import type { PlacementController } from '../../input/placement';
import { createRenderer, type EffectKind, type Renderer, whenPictured } from '../../render';
import { type Lens, ZOOM_MAX, ZOOM_MIN } from '../../render/types';
import { type Services, useLatest } from '../hooks';
import { type Box, clearBox, middleOf } from './clear';
import { nearnessAt } from './near';

/** What the map shows beside the ground itself. */
export interface MapLook {
  lens: Lens;
  /** Flood height in cubits for the flood lens. */
  lensLevel: number;
  lensReach: ReachId;
  /** Id of the building whose card is open, or 0. */
  selectedId: number;
  /** Tile to mark, or -1. */
  markTile: number;
  /** The person or beast whose card is open, or 0: a soft mark goes with them. */
  markedBeing: number;
}

/** What the rest of the play screen may ask of the map. */
export interface MapHandle {
  /** Brings a tile into the part of the map that an open sheet leaves free. */
  showTile(tx: number, ty: number): void;
  /** Points the thing in hand at the middle of the clear part of the map again (the bars have changed). */
  aim(): void;
  /** Draws one frame now, as the frame loop does (the self-test asks for this). */
  drawFrame(): void;
  /** How much of the present game is on the screen (the self-test asks for this too). */
  shows(): MapShows;
  /** Where a tile's centre is on the screen, in CSS pixels. */
  screenOf(tx: number, ty: number): { x: number; y: number };
  renderer(): Renderer;
}

export interface MapCanvasProps {
  services: Services;
  placement: PlacementController;
  look: MapLook;
  /** A tap on a tile while nothing is in hand. */
  onTap(tx: number, ty: number): void;
  /** The same on a person or a beast (`MapRenderer.beingAt`). */
  onTapBeing(who: number): void;
  /** Filled in once the canvas is ready, emptied when it goes. */
  handle: { current: MapHandle | null };
  /** False when someone else steps the days (the self-test). */
  runClock?: boolean;
}

/** Sharper than this costs frame time and shows nothing more on a phone. */
const PIXEL_RATIO_MAX = 3;
/** A frame longer than this (a stalled tab) is counted as this long. */
const FRAME_MS_MAX = 250;
/** How fast people and beasts move at each speed of the game: faster than life, though never so fast as the days run. */
const LIFE_PACE: readonly number[] = [0, 1, 1.8, 3];
/** How long the map takes to glide to a tapped spot. */
const GLIDE_MS = 180;
/** How often the sound is told what the scene is. */
const SCENE_EVERY_MS = 500;
/** Everything of the play screen that lies over the map while nothing is open. */
const INTERFACE_OVER_MAP =
  '.top-strip, .alert, .side-buttons, .speed, .tutorial-card, .bottom-bar, .placing-bar';
/** A tile counts as in view only if it is this far inside the clear part of the map. */
const VIEW_MARGIN = 40;

/** Which map effect, if any, answers an effect from the simulation (see docs/design/notes/render.md). */
const EFFECT_OF: Partial<Record<Fx['k'], EffectKind>> = {
  built: 'sparkle',
  upgraded: 'sparkle',
  stage: 'sparkle',
  monument: 'sparkle',
  destroyed: 'dust',
  declined: 'dust',
  harvest: 'rise',
};

/** The camera as it was when the play screen was last left, so that coming back from a menu shows the same place. */
let remembered: { state: GameState; x: number; y: number; zoom: number } | null = null;

/** The tile an effect belongs to, or null if it has no place. */
function placeOf(fx: Fx, s: GameState): { x: number; y: number } | null {
  if ('tile' in fx) return { x: fx.tile % s.map.w, y: Math.floor(fx.tile / s.map.w) };
  if (!('id' in fx)) return null;
  const b = s.buildings.find((x) => x.id === fx.id);
  return b ? { x: b.x + Math.floor((b.w - 1) / 2), y: b.y + Math.floor((b.h - 1) / 2) } : null;
}

/** Where the view starts: on the town centre, or in the middle of the map if there is none. */
function homeTile(s: GameState): { x: number; y: number } {
  const centre = s.buildings.find((b) => b.type === 'townCentre') ?? s.buildings[0];
  if (centre) return { x: centre.x + Math.floor(centre.w / 2), y: centre.y + Math.floor(centre.h / 2) };
  return { x: Math.floor(s.map.w / 2), y: Math.floor(s.map.h / 2) };
}

/** What the music and the background sound should follow just now. */
function sceneOf(s: GameState, ctx: SimContext, paused: boolean, zoom: number): AudioScene {
  const hud = hudView(s, ctx);
  const flood = hud.flood.phase === 'low' ? 0 : Math.sin(Math.PI * hud.flood.progress);
  return {
    playing: true,
    paused,
    season: hud.date.season,
    flood: Math.min(1, Math.max(0, flood)),
    closeness: Math.min(1, Math.max(0, (zoom - ZOOM_MIN) / (ZOOM_MAX - ZOOM_MIN))),
    maat: hud.maat,
  };
}

export function MapCanvas(props: MapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const latest = useLatest(props);
  const { services, placement, handle } = props;

  useEffect(() => {
    const canvas = canvasRef.current;
    const veil = veilRef.current;
    if (!canvas) return;
    const { session, settings } = services;
    const renderer = createRenderer(canvas);
    let seen: GameState | null = null;
    /** True while the pictures of the town are on their way: nothing is drawn, and no time passes. */
    let waiting = false;
    /** Whether the veil is off the map of the game in `seen`. */
    let unveiled = false;
    let timeMs = 0;
    let lastFrame = performance.now();
    let sceneDue = 0;
    let glide: { fromX: number; fromY: number; toX: number; toY: number; t0: number } | null = null;

    const width = () => canvas.clientWidth;
    const height = () => canvas.clientHeight;
    /** The canvas's box on the page, and the play screen it lies in. */
    const place = () => ({ root: canvas.parentElement, box: canvas.getBoundingClientRect() });

    /**
     * The part of the map that nothing covers, in CSS pixels of the canvas: under the top strip,
     * above the bar at the foot and, with `sheets`, clear of an open sheet as well.
     */
    function clearPart(sheets: boolean): { left: number; top: number; right: number; bottom: number } {
      const { root, box } = place();
      const strip = root?.querySelector('.top-strip')?.getBoundingClientRect();
      const bar = root?.querySelector('.bottom-bar, .placing-bar')?.getBoundingClientRect();
      const sheet = sheets ? root?.querySelector('.sheet')?.getBoundingClientRect() : undefined;
      const part = {
        left: 0,
        top: strip ? strip.bottom - box.top : 0,
        right: box.width,
        bottom: bar ? bar.top - box.top : box.height,
      };
      // A sheet stands at the right when the phone is on its side, and rises from the foot otherwise.
      if (sheet && width() > height()) part.right = Math.min(part.right, sheet.left - box.left);
      else if (sheet) part.bottom = Math.min(part.bottom, sheet.top - box.top);
      return part;
    }

    /**
     * The part of the map with nothing of the interface over it at all: clear of the strip and the
     * alerts, of the buttons and the speed control at the side, of the guide's card and of the bar.
     */
    function openPart(): Box {
      const { root, box } = place();
      const covers = [...(root?.querySelectorAll(INTERFACE_OVER_MAP) ?? [])].map((part) => {
        const at = part.getBoundingClientRect();
        return {
          left: at.left - box.left,
          top: at.top - box.top,
          right: at.right - box.left,
          bottom: at.bottom - box.top,
        };
      });
      return clearBox({ left: 0, top: 0, right: box.width, bottom: box.height }, covers);
    }

    /** Where the thing in hand stands on the screen: the middle of the map between the bars. */
    function focus(): { x: number; y: number } {
      const part = clearPart(false);
      return { x: (part.left + part.right) / 2, y: (part.top + part.bottom) / 2 };
    }

    /**
     * Points the ghost at the tile in the middle of the clear part of the map. While the map glides to a tapped spot
     * this is the tile that will be there when it has arrived: a bar may change its height on the way.
     */
    function aim(): void {
      const cam = renderer.camera;
      const { x, y } = cam;
      if (glide) {
        cam.x = glide.toX;
        cam.y = glide.toY;
      }
      const at = focus();
      const centre = renderer.tileAt(at.x, at.y);
      cam.x = x;
      cam.y = y;
      placement.aim(centre.x, centre.y);
    }

    /** After every move of the camera: keep it on the map and the ghost under the middle. */
    function settle(): void {
      const s = session.state();
      if (s) renderer.clamp(s);
      aim();
    }

    function fitCanvas(): void {
      const ratio = Math.min(PIXEL_RATIO_MAX, window.devicePixelRatio || 1);
      renderer.resize(width(), height(), ratio);
      settle();
      // A canvas is empty after it has changed its size: fill it before the page is shown again.
      if (seen && !waiting) draw();
    }

    /** Moves the camera so that the tile's centre comes to the given point of the screen. */
    function bring(tx: number, ty: number, sx: number, sy: number): void {
      const cam = renderer.camera;
      const from = { x: cam.x, y: cam.y };
      glide = null;
      const at = renderer.screenOf(tx, ty);
      // panBy takes the distance the ground should move on the screen, as a finger would drag it.
      renderer.panBy(sx - at.x, sy - at.y);
      settle();
      if (settings.get().reducedMotion) return;
      glide = { fromX: from.x, fromY: from.y, toX: cam.x, toY: cam.y, t0: performance.now() };
      cam.x = from.x;
      cam.y = from.y;
    }

    /** Moves the camera a step along a glide that is under way. */
    function stepGlide(now: number): void {
      if (!glide) return;
      const share = Math.min(1, (now - glide.t0) / GLIDE_MS);
      const eased = 1 - (1 - share) * (1 - share);
      renderer.camera.x = glide.fromX + (glide.toX - glide.fromX) * eased;
      renderer.camera.y = glide.fromY + (glide.toY - glide.fromY) * eased;
      if (share >= 1) glide = null;
    }

    /** Lays the veil over the map until the pictures of a town are there (or have taken too long). */
    function awaitPictures(s: GameState, ctx: SimContext): void {
      waiting = true;
      unveiled = false;
      veil?.classList.remove('is-lifted');
      void whenPictured(renderer, s, ctx).then(() => {
        if (seen === s) waiting = false;
      });
    }

    /** A game that was not on the map before: drop the old drawings and look at its town. */
    function meet(s: GameState, ctx: SimContext): void {
      seen = s;
      glide = null;
      renderer.reset();
      awaitPictures(s, ctx);
      if (remembered?.state === s) {
        renderer.camera.zoom = remembered.zoom;
        renderer.camera.x = remembered.x;
        renderer.camera.y = remembered.y;
      } else {
        const home = homeTile(s);
        renderer.camera.zoom = 1;
        renderer.centreOn(home.x, home.y);
        // The middle of the screen is not the middle of what can be seen: on its side the phone has
        // the buttons at the right, upright the bars take more at the foot than at the head.
        const at = renderer.screenOf(home.x, home.y);
        const open = middleOf(openPart());
        renderer.panBy(open.x - at.x, open.y - at.y);
      }
      settle();
    }

    function draw(): void {
      const s = session.state();
      const ctx = session.ctx();
      if (!s || !ctx) return;
      if (s !== seen) meet(s, ctx);
      const look = latest.current.look;
      renderer.render(s, ctx, {
        lens: look.lens,
        lensLevel: look.lensLevel,
        lensReach: look.lensReach,
        ghost: placement.ghost(),
        selectedId: look.selectedId,
        markTile: look.markTile,
        markedBeing: look.markedBeing,
        timeMs,
        dayFraction: session.dayFraction(),
        reducedMotion: settings.get().reducedMotion,
        pace: LIFE_PACE[session.speed()] ?? 1,
      });
    }

    function tellSound(now: number): void {
      if (now < sceneDue) return;
      sceneDue = now + SCENE_EVERY_MS;
      const s = session.state();
      const ctx = session.ctx();
      const audio = services.audio();
      if (s && ctx && audio) audio.setScene(sceneOf(s, ctx, session.speed() === 0, renderer.camera.zoom));
    }

    /** Lets those animals be heard that call in the picture that has just been drawn. */
    function hearTown(ms: number): void {
      const audio = services.audio();
      if (!audio?.listening || session.speed() === 0) return;
      for (const call of renderer.hear(ms / 1000)) audio.call(call);
    }

    let frameId = 0;
    function frame(now: number): void {
      frameId = requestAnimationFrame(frame);
      const dt = Math.min(FRAME_MS_MAX, Math.max(0, now - lastFrame));
      lastFrame = now;
      const s = session.state();
      const ctx = session.ctx();
      if (s && ctx && s !== seen) meet(s, ctx);
      tellSound(now);
      if (waiting) return;
      if (latest.current.runClock !== false) session.advance(dt);
      // Under reduced motion a paused game is a still picture.
      if (!(settings.get().reducedMotion && session.speed() === 0)) timeMs += dt;
      stepGlide(now);
      draw();
      veil?.classList.add('is-lifted');
      unveiled = seen !== null;
      hearTown(dt);
    }

    const binding = attachGestures(canvas, {
      tap(x, y) {
        const tile = renderer.tileAt(x, y);
        const { mode } = placement.view();
        if (mode === 'building') {
          const at = focus();
          bring(tile.x, tile.y, at.x, at.y);
        } else if (mode === 'idle') {
          const s = session.state();
          const who = s ? renderer.beingAt(x, y, nearnessAt(s.map, tile.x, tile.y)) : 0;
          if (who !== 0) latest.current.onTapBeing(who);
          else latest.current.onTap(tile.x, tile.y);
        }
      },
      pan(dx, dy) {
        glide = null;
        renderer.panBy(dx, dy);
        settle();
      },
      zoom(x, y, factor) {
        glide = null;
        renderer.zoomAt(x, y, factor);
        settle();
      },
      paintStart(x, y) {
        const tile = renderer.tileAt(x, y);
        placement.strokeStart(tile.x, tile.y);
      },
      paintMove(x, y) {
        const tile = renderer.tileAt(x, y);
        placement.strokeTo(tile.x, tile.y);
      },
      paintEnd: () => placement.strokeEnd(),
      paintCancel: () => placement.strokeCancel(),
    });
    const stopPlacement = placement.subscribe(() => binding.setPaint(placement.paintsWithOneFinger()));
    binding.setPaint(placement.paintsWithOneFinger());

    // The sound of an effect is the app's business (src/ui/App.tsx); its mark on the map is ours.
    const stopFx = session.onFx((fx, s) => {
      const kind = EFFECT_OF[fx.k];
      const place = kind ? placeOf(fx, s) : null;
      if (kind && place) renderer.addEffect(kind, place.x, place.y);
    });

    const watcher = new ResizeObserver(fitCanvas);
    watcher.observe(canvas);
    fitCanvas();

    handle.current = {
      showTile(tx, ty) {
        const part = clearPart(true);
        const at = renderer.screenOf(tx, ty);
        const inView =
          at.x > part.left + VIEW_MARGIN &&
          at.x < part.right - VIEW_MARGIN &&
          at.y > part.top + VIEW_MARGIN &&
          at.y < part.bottom - VIEW_MARGIN;
        if (!inView) bring(tx, ty, (part.left + part.right) / 2, (part.top + part.bottom) / 2);
      },
      aim,
      drawFrame: draw,
      shows() {
        if (!unveiled || seen !== session.state()) return 'nothing';
        return renderer.stats.chunksPending === 0 ? 'whole' : 'partly';
      },
      screenOf: (tx, ty) => renderer.screenOf(tx, ty),
      renderer: () => renderer,
    };
    frameId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(frameId);
      handle.current = null;
      if (seen)
        remembered = { state: seen, x: renderer.camera.x, y: renderer.camera.y, zoom: renderer.camera.zoom };
      watcher.disconnect();
      stopFx();
      stopPlacement();
      binding.destroy();
      renderer.destroy();
    };
  }, [services, placement, handle, latest]);

  // The bar at the foot changes height when something is taken in hand, and with it the middle of
  // the clear part of the map: the ghost is pointed there again once the bar has been drawn.
  const mode = placement.view().mode;
  useEffect(() => handle.current?.aim(), [mode, handle]);

  return (
    <>
      <canvas ref={canvasRef} class="map-canvas" />
      <div ref={veilRef} class="map-veil" />
    </>
  );
}
