# Art notes: buildings, part 1

Notes from the work on `src/art/index.ts`, `src/art/fallback.ts` and `src/art/buildings/` (the pen, the
props, and the first 24 of the 42 buildings). They record how the pieces fit, how to add the remaining
buildings, the decisions the art direction left open, and changes wanted in files this work does not own.

## What is drawn

| Module | Types |
|---|---|
| `buildings/homes.ts` | `house`, ranks 1 to 5 |
| `buildings/food.ts` | `granary`, `fishery`, `garden`, `pasture`, `dateGrove`, `huntersCamp`, `bakery` |
| `buildings/waterworks.ts` | `well`, `nilometer`, `shaduf` |
| `buildings/materials.ts` | `reedCutter`, `brickyard`, `woodcutter`, `quarry` |
| `buildings/crafts.ts` | `potter`, `weaver`, `papyrusMaker`, `coppersmith`, `goldsmith` |
| `buildings/storage.ts` | `storehouse`, `market`, `dock`, `ferry` |

Every other type (civic, religion, great works) is drawn as a plain mud-brick box (`plainBox` in
`parts.ts`) until its own drawing exists.

## How the pieces fit

- `src/art/index.ts` keeps the contract (types and signatures unchanged). `drawBuilding` and
  `buildingHeight` look the type up in one table, `ART`, which is the spread of the group tables each
  module exports (`HOMES`, `FOOD`, `WATERWORKS`, `MATERIALS`, `CRAFTS`, `STORAGE`). One new export,
  `drawnBuildings()`, lists the types that have a drawing; the sheet uses it.
- `src/art/fallback.ts` holds the stand-in ground, ground cover, water, tree, person and boat, moved
  out of `index.ts` unchanged and re-exported from there. To switch one to its real module, change the
  re-export in `index.ts`; nothing else imports `fallback.ts`.
- `buildings/kit.ts` is the pen (`Pen`). Drawings are written in tile units (1 = one ground tile); the
  pen turns them into pixels and snaps straight edges to whole pixels. It also defines `BuildingArt`
  (`draw` and `rise`) and `ArtGroup`.
- `buildings/parts.ts` holds the props (jars, baskets, people, cattle, palms, boats, awnings, kiln
  drums, stacks, fences) and the three looks shared by all types: `plainBox`, `site` and `damage`.

### Adding a building

1. Write `function name(p: Pen, s: BuildingSprite): void` in a group module, in tile units, with the
   footprint's top-left corner at (0, 0). Draw back to front.
2. Add it to the module's exported table with its `rise` (tiles above the footprint's north edge).
3. For a new module, spread its table into `ART` in `index.ts`.
4. Add the type to `GROUPS` (and, if wanted, `STREET`) in `src/dev/building-sheet.ts`, run the sheet
   and set `rise` just above the figure it measures.

### Conventions worth knowing

- **Projection.** A standing box shows its top at its ground position moved up the screen by its
  height, with its south face below (`Pen.block`, `Pen.walls`, `Pen.batter`). Shadows fall to the
  south-east and are never mirrored: a layout that flips by `variant` uses `mirrored()` on its x
  positions, not a flipped canvas.
- **Structural solids.** `block`, `walls` and `batter` record what they draw in `Pen.masses`. The
  building site finds these by drawing the finished building under an empty clip, then raises them as
  bare brick walls with pole scaffolding; so a site needs no drawing of its own. Loose things (cut
  stone, benches, the nilometer's gauge) pass `structural = false` to `block`. A type with no solids
  (garden, pasture, camp, quarry, market) stays pegged out with stakes and cord until it is half
  built and then shows its finished state.
- **Damage** (condition below 60) is drawn over the finished picture: flood mud and wreckage on the
  plot and, on the largest wall, a mud line, cracks and a fallen corner.
- **Detail by zoom.** `Pen.fine` (tile 20 and up) gates brick courses, rungs and ripples; a few
  marks are gated at tile 14 or 12. Below that only the main shapes are drawn.
- **Variety.** `variant` flips layouts and changes yard things; `vary()` gives small fixed offsets.
  Nothing uses `Math.random`. `timeMs` only sways smoke and pennants sideways, inside the declared rise.
- **Activity.** Idle: doors shut, no people, no fire or smoke. Working: doors open, people about.

## Decisions the direction left open

- **Dock and ferry draw their own water.** The footprint is land beside water, and the sprite does
  not say on which side the water lies. Both therefore show a basin cut into the bank in the southern
  part of the footprint (river colour `PAL.river`), with the barge or boat in it. Beside a river to the
  west, east or south this joins the river; with the river to the north the basin looks cut off. See
  the first request below.
- **Storehouse vaults.** The art direction rules out arches and domes in general but asks for vaulted
  magazines; long mud-brick barrel vaults are well attested for Egyptian storerooms, so they are drawn.
- **Quarry stone.** The quarry is always drawn as a limestone cut (white faces in tan rock), also when
  it stands on granite: the sprite does not carry the deposit.
- **Well.** A round brick well-head with a jar and rope, without a lifting frame, as the brief asked.
- **Date grove.** `progress` 0 to 1 grows the palms from saplings to full height; fruit shows from 0.95.
  The renderer must pass the grove's maturity there (see the second request).
- **Unfired pots are dark.** Nile clay is dark before firing, so the potter's drying row is dark brown
  and the fired row red.
- **Colours added.** None to `palette.ts`. The building-only materials live in `MAT` in `kit.ts`
  (terracotta, copper, shaded stone, smoke, flood mud).
- **Helpers added.** `mirrored`, `papyrusClump`, `rowBoat`, `plainBox`, `site`, `damage` in `parts.ts`;
  `Pen.masses`, the `structural` flag of `Pen.block`, `BuildingArt` and `ArtGroup` in `kit.ts`.
  Nothing was renamed or removed in `brush.ts` or `palette.ts` (neither was changed).

## The sheet

- `dev-buildings.html` with `src/dev/building-sheet.ts` (development only, not in the build): homes by
  rank and variant; each group at tile 64 and 32, working on sand and idle on black soil; a 14 by 10
  street at tile 32, shown also enlarged twice; building sites at 0, 25, 50 and 75% and the damaged
  look; the date grove growing; every type at tile 14 and 20; a few at tile 96.
- The sheet also checks the contract for every type, rank, variant and state at tile 14, 32 and 64:
  nothing rises above `buildingHeight`, nothing overhangs the footprint by more than 0.15 tile at the
  sides or the south, and two drawings with the same input are identical pixel for pixel. Problems are
  printed under the sheet and by the script, with the measured rise of each type.
- `node scripts/dev/shot-buildings.mjs [section ...]` starts Vite on port 5183, saves one PNG per
  section to `test-results/art-buildings/` and stops Vite again.

## Requests for files this work does not own

1. `BuildingSprite` (`src/art/index.ts` is mine, but the value comes from `src/render/sprites.ts`): a
   field saying on which side of the footprint the water lies (for example `waterSide: 0 | 1 | 2 | 3`)
   would let the dock, ferry, fishery and nilometer face the river. It would also have to enter the
   sprite cache key.
2. `src/render/sprites.ts`: for `dateGrove`, pass maturity (`timer / 730`, capped at 1) in
   `progress`; today `progress` is filled for great works only, so a grove would always be drawn as
   saplings.
3. A unit test for the art (for example `tests/unit/art/buildings.test.ts`, drawing every type and
   state onto a recording context) was not in this package's files. The contract is checked in the
   browser by the sheet instead.
4. `drawIcon` is still the placeholder square, as instructed.

## Known weak points

- At tile 14 the 1 by 1 works (well, shaduf) are little more than a blob and a diagonal; they read
  from tile 20 up.
- The potter, weaver and coppersmith share the same small brick workshop; they are told apart by the
  kiln, the cloth line and loom, and the furnace, not by the building.
- The site of a walled compound (granary, estate) shows only its walls rising; silos and other
  rounded forms appear when it is finished.
