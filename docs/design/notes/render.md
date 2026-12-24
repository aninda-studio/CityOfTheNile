# Map renderer: notes

24 December 2026. These notes go with section 6 of the technical design and with the contract in `src/render/types.ts`. They say what was built, what was decided where the design left room, what was measured, and what is asked of other packages.

## Using it

```ts
import { createRenderer } from './render';

const renderer = createRenderer(canvas); // the app sets the canvas's CSS size
renderer.resize(cssWidth, cssHeight, devicePixelRatio);
renderer.centreOn(tx, ty);
renderer.clamp(state);
renderer.render(state, ctx, options); // once per animation frame
renderer.addEffect('sparkle', tx, ty); // 'sparkle' | 'dust' | 'rise'
```

`createRenderer` returns `Renderer`, which is `MapRenderer` plus `addEffect` and `stats` (frame time and counts, for read-outs and the self-test). The renderer never changes the state and never clamps the camera on its own: the app calls `clamp` after it pans or zooms.

Suggested mapping from the simulation's `Fx` events to effects, for the app: `built`, `upgraded`, `stage`, `monument` → `sparkle` on the building; `destroyed`, `declined` → `dust`; `harvest` → `rise`.

## Files

| File | What it holds |
|---|---|
| `camera.ts` | Camera maths as plain functions: picking, panning, zooming about a point, clamping, visible tiles, and when to rebuild caches during a zoom. |
| `chunks.ts` | The ground cache. |
| `sprites.ts` | Cached pictures of buildings and trees, and the steps a building's look is quantised into. |
| `standing.ts` | Trees and buildings sorted back to front. |
| `actors.ts` | Walking figures and boats. |
| `lens.ts` | The four lenses. |
| `overlay.ts` | Ghost, selection outline, tile marker. |
| `effects.ts` | Sparkles, dust, rising marks. |
| `surface.ts` | Off-screen canvases. |
| `index.ts` | The frame: the layers in order. |

## Decisions

**Whole-pixel tiles.** The zoom the player asks for is continuous, but a tile is always drawn a whole number of device pixels wide (the nearest to `TILE * zoom * dpr`). Fractional tiles leave hairline gaps between chunks and blur every cached picture. Picking uses the same snapped size, so a tap always lands on the tile that is drawn under it.

**Zoom step.** Caches are made at one tile size. While a pinch is moving, the old drawings are shown stretched; they are remade once the zoom has rested for 140 ms, or sooner if it has drifted beyond 1.6 times or below 0.6 times their size. Ground cells are then repainted at most three a frame (5 ms), sprites at most four a frame, with the old ones standing in.

**Ground cells.** 16 by 16 tiles as designed, but 8 by 8 or 4 by 4 when zoomed far in, so that no cached canvas is larger than 1024 device pixels a side. When `map.rev` or `map.cropRev` changes, a cheap signature of each cell is compared and only the cells that changed, and their neighbours (the art blends across tile edges), are repainted.

**Sprite key.** Type, home rank, great-work stage, progress in 16 steps, construction in 8 steps, damage in 3 steps (sound, below 60, below 30), working or idle, season, one of 4 variants, and the tile size. A picture that would be larger than 1.6 million pixels (the largest great works when zoomed in) is not cached but drawn directly each frame.

**Sorting.** By the south edge of the footprint, then west to east. Trees and buildings are sorted once per map change; the figures (120 at most) are sorted each frame and merged in as the list is walked. A figure is drawn before anything whose footprint ends south of its feet.

**Shadows.** The building art casts its own short shadows inside each picture. The renderer's shadow layer therefore covers only what has none of its own: trees, figures and boats, as one path filled once so that overlapping shadows do not darken each other.

**Figures and boats.** Decoration only, worked out from the state and the clock:

- a porter (a scribe for civic buildings, a priest for religious ones) between each working building that produces, stores or serves and its nearest store, along the route the `store` reach field gives; if that field is empty, a short walk along the road beside the building;
- two or three builders round each building site, one at each damaged building (when `labour.buildHands` is above 0);
- builders and haulers at each great work under way (when `labour.worksHands` is above 0);
- farmers on tiles that are ripe or were sown within three days (when `labour.farmHands` is above 0), 48 at most;
- one to four skiffs on the river, a barge for each working dock (two at most), a boat lying off each wharf and dock, and the ferry crossing.

A figure's place depends only on its source and `timeMs`, so nothing is stored between frames. About a third of them are shown at the furthest zoom, all from zoom 1; never more than 120; none under reduced motion.

**Lenses.** Each class differs from its neighbours in brightness, and the classes that matter most also in pattern:

| Lens | Classes |
|---|---|
| flood | covered: dark blue with white waves; dry: pale wash; a double line (dark and white) along the edge of the water. The open river is left alone. |
| fertility | four bands from dark (cross-hatched, below 25) through hatched (below 50) to bright (75 and over); ground that is not soil is greyed. |
| water | moisture in four bands from pale (dry) to deep blue (soaked); a white dot on every tile from which a home could fetch water, and a double line round that area. |
| reach | within reach: pale; far: amber with diagonal hatching; out of reach: dark with cross-hatching. |

"Far" is not defined in the design. Here it means up to half as far again as the limit of reach (for `store`: between `K.storeNear` and `K.storeFar`, where hauling slows). A tile under a building takes the best value of the ground round it, because the distance fields are blank where nobody can walk.

**Effects** run on the wall clock, so one set off while the game is paused still ends. Under reduced motion they are shown as a still mark that fades.

**Tree sway.** Six frames of each of four tree looks are cached and played forwards then backwards, so whatever motion the art draws loops without a jump.

## Measured

Headless Chromium on the development machine, the test scene, a view of 412 by 915 CSS pixels (and 915 by 412) at device pixel ratio 2, 240 frames of the page's own loop each. "Issued" is the time `render` takes; "finished" also makes the browser carry the drawing out before the clock is read, which is the fairer figure. Milliseconds.

| View | Issued, mean | Finished, mean | Finished, 95th percentile | Finished, worst |
|---|---|---|---|---|
| Portrait, whole valley (zoom 0.45) | 0.34 | 2.85 | 3.40 | 7.80 |
| Portrait, town (zoom 1) | 0.18 | 2.07 | 2.80 | 3.00 |
| Portrait, zoomed in (zoom 2.4) | 0.17 | 3.18 | 3.50 | 3.90 |
| Landscape, whole valley | 0.22 | 1.90 | 2.20 | 3.80 |
| Landscape, town | 0.13 | 1.79 | 2.20 | 2.40 |
| Landscape, zoomed in | 0.10 | 1.74 | 2.50 | 2.90 |

The target was under 8 ms. Two cautions. The ground and water art was still partly placeholder when this was measured; `drawWater` runs over the whole view every frame, so its cost adds directly. And this is a desktop processor without a graphics card: it says the renderer's own work is small, not what a phone will do.

Memory: Chromium's sampling heap profiler attributes under 5 bytes a frame to the renderer's functions over 2000 frames (town view); a frame allocates no objects.

The cost of a frame follows what is in view, not the size of the map: only visible cells are copied, standing things are found by binary search on the sorted list, and the lens fills runs of visible tiles. The test scene at zoom 0.45 already fills the view (28 by 63 tiles), so a 96 by 128 map shows no more per frame.

To repeat: `node scripts/dev/shot-render.mjs` writes the pictures and `frame-times.json` to `test-results/render/`. To look by hand: `npx vite`, then open `/dev-render.html`.

## Asked of other packages

- **Art, moving parts of buildings.** Building pictures are cached, so they are drawn with `timeMs` 0: smoke and flags stand still. To animate them without repainting whole buildings, the contract would need a second function that draws only the moving parts over a cached picture, for example `drawBuildingMotion(c, sprite, tile, timeMs)`.
- **Art, flooded buildings.** `BuildingSprite` has no way to say that a building stands in water, and its plot is drawn over the flood. A `flooded` field would let the art show water round the walls.
- **Art, shadows.** `drawTree`, `drawPerson` and `drawBoat` should not draw a ground shadow: the renderer does. `drawBuilding` should keep drawing its own.
- **Art, spill.** A picture may reach 0.3 of a tile beyond its footprint to the west, east and south (outlines, shadows) and `buildingHeight` tiles to the north; beyond that it is cut off.
- **Core.** `floodReachAt` returns a fresh array on every call; the flood lens calls it only when the level or the map changes. `pathing.inReach` is still a placeholder, so `lens.ts` works the limit of reach out itself (`reachLimit`); once the core exports the real one, the lens should use it.

## Known limits

- Up to 14 million pixels of ground and 9 million of sprites are kept (about 92 MB at 4 bytes each) before the least recently shown are dropped. On a low-end phone these budgets (`PIXEL_BUDGET` in `chunks.ts` and `sprites.ts`) may need lowering.
- The first frame of a game paints every visible ground cell and sprite and is long (tens of milliseconds); later ones are not.
- `RenderOptions.dayFraction` is not used: nothing the renderer draws moves with the game clock.
- Figures follow the reach field as it is; a path longer than 40 tiles is walked only for its first 40.
- The dev page's placement check is a stand-in (dry soil or sand with nothing on it), not the game's rules.
