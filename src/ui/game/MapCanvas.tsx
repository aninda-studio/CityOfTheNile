// SPDX-License-Identifier: GPL-3.0-or-later
//
// The map: a canvas that fills the screen, the renderer drawing on it once every animation frame, the
// game clock moved on by the same frame, and the player's fingers joined to the camera and to the
// placing controller. Everything the player sees over the map (bars, sheets) is drawn by others.
import { useEffect, useRef } from 'preact/hooks';
import type { AudioScene } from '../../app/contract';
import type { Fx, GameState, ReachId, SimContext } from '../../core';
import { hudView } from '../../core';
import { attachGestures } from '../../input/gestures';
import type { PlacementController } from '../../input/placement';
import { createRenderer, type EffectKind, type Renderer } from '../../render';
import { type Lens, ZOOM_MAX, ZOOM_MIN } from '../../render/types';
import { type Services, useLatest } from '../hooks';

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
}

/** What the rest of the play screen may ask of the map. */
export interface MapHandle {
  /** Brings a tile into the part of the map that an open sheet leaves free. */
  showTile(tx: number, ty: number): void;
  /** Draws one frame now, as the frame loop does (the self-test asks for this). */
  drawFrame(): void;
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
  /** Filled in once the canvas is ready, emptied when it goes. */
  handle: { current: MapHandle | null };
  /** False when someone else steps the days (the self-test). */
  runClock?: boolean;
}

/** Sharper than this costs frame time and shows nothing more on a phone. */
const PIXEL_RATIO_MAX = 3;
/** A frame longer than this (a stalled tab) is counted as this long. */
const FRAME_MS_MAX = 250;
/** How long the map takes to glide to a tapped spot. */
const GLIDE_MS = 180;
/** How often the sound is told what the scene is. */
const SCENE_EVERY_MS = 500;
/** When a card is opened, its tile is brought to this share of the free part of the map. */
const FREE_SHARE = 0.3;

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
  const latest = useLatest(props);
  const { services, placement, handle } = props;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { session, settings } = services;
    const renderer = createRenderer(canvas);
    let seen: GameState | null = null;
    let timeMs = 0;
    let lastFrame = performance.now();
    let sceneDue = 0;
    let glide: { fromX: number; fromY: number; toX: number; toY: number; t0: number } | null = null;

    const width = () => canvas.clientWidth;
    const height = () => canvas.clientHeight;

    /** Points the ghost at the tile in the middle of the map. */
    function aim(): void {
      const centre = renderer.tileAt(width() / 2, height() / 2);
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
    }

    /** Moves the camera so that the tile's centre comes to the given point of the screen. */
    function bring(tx: number, ty: number, sx: number, sy: number): void {
      const cam = renderer.camera;
      const from = { x: cam.x, y: cam.y };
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

    /** A game that was not on the map before: drop the old drawings and look at its town. */
    function meet(s: GameState): void {
      seen = s;
      glide = null;
      renderer.reset();
      if (remembered?.state === s) {
        renderer.camera.zoom = remembered.zoom;
        renderer.camera.x = remembered.x;
        renderer.camera.y = remembered.y;
      } else {
        const home = homeTile(s);
        renderer.camera.zoom = 1;
        renderer.centreOn(home.x, home.y);
      }
      settle();
    }

    function draw(): void {
      const s = session.state();
      const ctx = session.ctx();
      if (!s || !ctx) return;
      if (s !== seen) meet(s);
      const look = latest.current.look;
      renderer.render(s, ctx, {
        lens: look.lens,
        lensLevel: look.lensLevel,
        lensReach: look.lensReach,
        ghost: placement.ghost(),
        selectedId: look.selectedId,
        markTile: look.markTile,
        timeMs,
        dayFraction: session.dayFraction(),
        reducedMotion: settings.get().reducedMotion,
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

    let frameId = 0;
    function frame(now: number): void {
      frameId = requestAnimationFrame(frame);
      const dt = Math.min(FRAME_MS_MAX, Math.max(0, now - lastFrame));
      lastFrame = now;
      if (latest.current.runClock !== false) session.advance(dt);
      // Under reduced motion a paused game is a still picture.
      if (!(settings.get().reducedMotion && session.speed() === 0)) timeMs += dt;
      stepGlide(now);
      draw();
      tellSound(now);
    }

    const binding = attachGestures(canvas, {
      tap(x, y) {
        const tile = renderer.tileAt(x, y);
        if (placement.view().mode === 'building') bring(tile.x, tile.y, width() / 2, height() / 2);
        else if (placement.view().mode === 'idle') latest.current.onTap(tile.x, tile.y);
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
        const landscape = width() > height();
        const sheet = document.querySelector<HTMLElement>('.sheet');
        // The part of the map a sheet leaves free: above it when upright, left of it on the side.
        const freeW = landscape && sheet ? width() - sheet.offsetWidth : width();
        const freeH = !landscape && sheet ? height() - sheet.offsetHeight : height();
        const at = renderer.screenOf(tx, ty);
        const inView = at.x > 48 && at.x < freeW - 48 && at.y > 96 && at.y < freeH - 48;
        if (!inView) bring(tx, ty, freeW / 2, Math.max(96, freeH * (landscape ? 0.5 : 1 - FREE_SHARE)));
      },
      drawFrame: draw,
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

  return <canvas ref={canvasRef} class="map-canvas" />;
}
