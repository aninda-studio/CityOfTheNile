// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living valley behind the title: the small generated valley of valley.ts, drawn by the real
// map renderer on a canvas that fills the screen (and on one of its own below that). The view drifts
// slowly along the river; with reduced motion it stands still and is drawn only until the picture is
// complete. Until its pictures are there the valley lies under a veil of the night's colour.
import { useEffect, useRef } from 'preact/hooks';
import type { Content } from '../../core';
import { createRenderer, whenPictured } from '../../render';
import { TILE } from '../../render/types';
import { useLatest } from '../hooks';
import { makeTitleValley, townTile } from './valley';

/** Sharper than this costs frame time and shows nothing more on a phone. */
const PIXEL_RATIO_MAX = 2;
/** A frame longer than this (a stalled tab) is counted as this long. */
const FRAME_MS_MAX = 250;
/** About this many tiles show across the shorter side of the screen. */
const TILES_ACROSS = 11;
const ZOOM_LEAST = 0.8;
const ZOOM_MOST = 1.3;
/** The drift: how far the view wanders from the town, in tiles, and how long one swing takes. */
const DRIFT_ALONG = 5;
const DRIFT_ACROSS = 1.5;
const DRIFT_ALONG_MS = 96_000;
const DRIFT_ACROSS_MS = 150_000;
/** Frames drawn after a change of size even when nothing moves, so that every picture has loaded. */
const SETTLE_FRAMES = 4;
/** The valley may stay under its veil for so long until its pictures are there: the buttons before it can be used meanwhile. */
const PATIENCE_MS = 10_000;
/** The flood height the lens would show; the lens is off, but the renderer wants a number. */
const NO_LENS_LEVEL = 16;

export interface TitleValleyProps {
  content: Content;
  /** True when motion is reduced: the valley stands still. */
  still: boolean;
}

export function TitleValley({ content, still }: TitleValleyProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const stillNow = useLatest(still);

  useEffect(() => {
    const canvas = canvasRef.current;
    const game = canvas ? makeTitleValley(content) : null;
    if (!canvas || !game) return;
    const { state, ctx } = game;
    const renderer = createRenderer(canvas);
    const town = townTile(state);
    let timeMs = 0;
    let last = performance.now();
    let settle = SETTLE_FRAMES;
    let frame = 0;
    /** True while the pictures of the valley are on their way. */
    let waiting = true;
    void whenPictured(renderer, state, ctx, PATIENCE_MS).then(() => {
      waiting = false;
    });

    function fitCanvas(): void {
      const width = canvas?.clientWidth ?? 0;
      const height = canvas?.clientHeight ?? 0;
      if (width === 0 || height === 0) return;
      const ratio = Math.min(PIXEL_RATIO_MAX, window.devicePixelRatio || 1);
      renderer.resize(width, height, ratio);
      const zoom = Math.min(width, height) / (TILE * TILES_ACROSS);
      renderer.camera.zoom = Math.min(ZOOM_MOST, Math.max(ZOOM_LEAST, zoom));
      settle = SETTLE_FRAMES;
      // A canvas is empty after it has changed its size: fill it before the page is shown again.
      if (!waiting) paint();
    }

    /** Puts the view where the drift has brought it: a slow swing along the river and a slower one across. */
    function aim(): void {
      const along = Math.sin((timeMs / DRIFT_ALONG_MS) * 2 * Math.PI) * DRIFT_ALONG;
      const across = Math.sin((timeMs / DRIFT_ACROSS_MS) * 2 * Math.PI) * DRIFT_ACROSS;
      renderer.camera.x = (town.x + across) * TILE;
      renderer.camera.y = (town.y + along) * TILE;
      renderer.clamp(state);
    }

    function paint(): void {
      aim();
      renderer.render(state, ctx, {
        lens: 'none',
        lensLevel: NO_LENS_LEVEL,
        lensReach: 'store',
        ghost: null,
        selectedId: 0,
        markTile: -1,
        timeMs,
        dayFraction: 0,
        reducedMotion: stillNow.current,
      });
    }

    function step(now: number): void {
      frame = requestAnimationFrame(step);
      const still = stillNow.current;
      const dt = Math.min(FRAME_MS_MAX, now - last);
      last = now;
      if (waiting) return;
      if (!still) timeMs += dt;
      // A still valley is drawn only until its ground and its pictures are all there.
      if (still && settle <= 0 && renderer.stats.chunksPending === 0) return;
      settle -= 1;
      paint();
      veilRef.current?.classList.add('is-lifted');
    }

    fitCanvas();
    window.addEventListener('resize', fitCanvas);
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fitCanvas);
      renderer.destroy();
    };
  }, [content, stillNow]);

  return (
    <>
      <canvas ref={canvasRef} class="m-valley" />
      <div ref={veilRef} class="map-veil" />
    </>
  );
}
