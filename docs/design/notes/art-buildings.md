# Art notes: buildings, parts 1 and 2

Notes from the work on `src/art/index.ts`, `src/art/icons.ts`, `src/art/fallback.ts` and
`src/art/buildings/` (the pen, the props, the 34 ordinary buildings, the looks they share and the
building icons). They record how the pieces fit, how to add the great works, the decisions the art
direction left open, and changes wanted in files this work does not own.

## What is drawn

| Module | Types |
|---|---|
| `buildings/homes.ts` | `house`, ranks 1 to 5 |
| `buildings/food.ts` | `granary`, `fishery`, `garden`, `pasture`, `dateGrove`, `huntersCamp`, `bakery` |
| `buildings/waterworks.ts` | `well`, `nilometer`, `shaduf` |
| `buildings/materials.ts` | `reedCutter`, `brickyard`, `woodcutter`, `quarry` |
| `buildings/crafts.ts` | `potter`, `weaver`, `papyrusMaker`, `coppersmith`, `goldsmith` |
| `buildings/storage.ts` | `storehouse`, `market`, `dock`, `ferry` |
| `buildings/civic.ts` | `townCentre`, `scribes`, `school`, `court`, `physician`, `guardPost`, `expeditionOffice` |
| `buildings/religion.ts` | `shrine`, `temple`, `cemetery` |

The eight great works are still drawn as a plain mud-brick box (`plainBox` in `parts.ts`) until their
own drawings exist.

What tells each of the part 2 buildings from the rest: the town centre by its niched white front, tall
mast and red pennant; the scribes by the full-width portico with a blue band and the jars of rolls; the
school by the wide reed shade and the rows of pupils with white boards; the court by the white canopy
with a red border over the elders' bench; the physician by the herb beds and the drying pole; the
guard post by the tower, the look-out and the pied shield; the expedition office by the blue pennant,
the corded bales and the donkey; the shrine by two flag poles before a small white chapel; the temple
by the gateway of two leaning stone towers with four poles; the cemetery by its rows of mounds, stelae
and small tombs.

## How the pieces fit

- `src/art/index.ts` keeps the contract (types and signatures unchanged). `drawBuilding` and
  `buildingHeight` look the type up in one table, `ART`, which is the spread of the group tables each
  module exports (`HOMES`, `FOOD`, `WATERWORKS`, `MATERIALS`, `CRAFTS`, `STORAGE`, `CIVIC`,
  `RELIGION`). One new export, `drawnBuildings()`, lists the types that have a drawing; the sheet and
  the tests use it.
- `src/art/fallback.ts` holds the stand-in ground, ground cover, water, tree, person and boat, moved
  out of `index.ts` unchanged and re-exported from there. To switch one to its real module, change the
  re-export in `index.ts`; nothing else imports `fallback.ts`.
- `buildings/kit.ts` is the pen (`Pen`). Drawings are written in tile units (1 = one ground tile); the
  pen turns them into pixels and snaps straight edges to whole pixels. It also defines `BuildingArt`
  (`draw` and `rise`) and `ArtGroup`.
- `buildings/parts.ts` holds the props (jars, baskets, people, cattle, palms, boats, awnings, kiln
  drums, stacks, fences) and `plainBox`.
- `buildings/site.ts` holds the three looks every ordinary building shares. `drawBuilding` hands every
  drawing to its `dress`, which shows a building site while `built` is below 1, and otherwise the
  finished drawing: idle unless `active`, and damaged on top when `hp` is below 60 (worse below 30).
- `icons.ts` frames a building in the icon square; `drawIcon` in `index.ts` supplies the drawing.
- `buildings/buildings.test.ts` runs every drawing, state and icon on a recording context (no
  browser): nothing throws, the context is left as found, same input gives the same calls, straight
  edges keep to the declared rise, idle places have no smoke, damage adds mud, site walls rise with
  `built`.

### Adding a building

1. Write `function name(p: Pen, s: BuildingSprite): void` in a group module, in tile units, with the
   footprint's top-left corner at (0, 0). Draw back to front.
2. Add it to the module's exported table with its `rise` (tiles above the footprint's north edge).
3. For a new module, spread its table into `ART` in `index.ts`.
4. Add the type to `GROUPS` (and, if wanted, to a scene in `SCENES`) in `src/dev/building-sheet.ts`,
   run the sheet and set `rise` just above the figure it measures.

The great works are the exception: they show their own stages (`stage`, `progress`) as they rise, so
their drawings should not pass through `dress` in `site.ts`. When their module is added, `drawBuilding`
needs a second table (or a flag on `BuildingArt`) to send them straight to their painter. The damage
step of the renderer has three values (sound, below 60, below 30), and `site.ts` draws all three.

### Conventions worth knowing

- **Projection.** A standing box shows its top at its ground position moved up the screen by its
  height, with its south face below (`Pen.block`, `Pen.walls`, `Pen.batter`). Shadows fall to the
  south-east and are never mirrored: a layout that flips by `variant` uses `mirrored()` on its x
  positions, not a flipped canvas.
- **Structural solids.** `block`, `walls` and `batter` record what they draw in `Pen.masses`, with
  whether the solid is of stone. The building site finds these by drawing the finished building under
  an empty clip. At 0% it marks their plan on the pegged plot as footings; from 12% it raises them as
  bare walls (brick, or stone for stone solids) to a height that follows `built`, with ragged top
  courses and, from 35%, pole scaffolding against the largest; so a site needs no drawing of its own. Loose things (cut
  stone, benches, the nilometer's gauge) pass `structural = false` to `block`. A type with no solids
  (garden, pasture, camp, quarry, market) stays pegged out with stakes and cord until it is half
  built and then shows its finished state.
- **Damage** (condition below 60) is drawn over the finished picture: flood mud and wreckage on the
  plot and, on the largest wall (`Pen.mass`), an uneven tide line of mud along the foot, cracks from
  the eave and a slumped corner showing the brick core (or broken stone). Below 30 the other corner has
  gone too, there is more mud, and the lesser walls crack. A drawing whose largest wall is hidden may
  point `Pen.mass` at a better one: the temple names a gateway tower, since its hall stands behind
  columns.
- **Detail by zoom.** `Pen.fine` (tile 20 and up) gates brick courses, rungs and ripples; a few
  marks are gated at tile 14 or 12. Below that only the main shapes are drawn.
- **Variety.** `variant` flips layouts and changes yard things; `vary()` gives small fixed offsets.
  Nothing uses `Math.random`. `timeMs` only sways smoke and pennants sideways, inside the declared rise.
- **Activity.** Idle: doors shut, no people, no fire or smoke. Working: doors open, people about.
  Doors, fire and smoke are enforced by the pen (`Pen.working`, set by `dress`): `Pen.door`, `fire`
  and `smoke` ignore what the drawing asks when the building is idle. People are left to each drawing
  (`if (s.active)`), because some scenes swap them for something else (the school's empty mats).
- **Icons.** `BuildingArt.icon` may name the part of a drawing its icon shows; only the temple uses it
  (its gateway), because a 4 by 5 building shown whole in 32 pixels is mush. Every other icon shows the
  whole drawing. A picture that would need a tile under 8 pixels is drawn two or more times larger and
  scaled down by a whole factor, so that its outlines thin with it.

## Decisions the direction left open

- **The temple faces south.** Front to back: the approach between two palms, the gateway (two leaning
  towers of white stone, 1.25 tiles high, four flag poles), the open court with its altar, the hall of
  columns with a raised nave. Because the front is nearest the viewer, the towers hide the southern
  half of the court; about 0.9 tile of it shows over them. Brick is kept out of the temple's picture
  although its cost includes brick: the direction asks for stone on temples.
- **The headman's house has a niched front**, after the "palace facade" of the earliest royal
  buildings, so that it is not taken for a rich home.
- **Pennants.** Town centre red, expedition office blue, temple red and blue; the shrine takes one of
  four colours from `variant`, so that the shrines of a town differ.
- **The cemetery has no trodden plot**: sand with a slightly darker edge, since it lies on the desert.
- **Scroll jars** (papyrus rolls fanning out of a jar's mouth) stand for record keeping at the scribes'
  office and the school.
- **A site keeps its supplies in the south-east corner** whatever the building: a stack of brick, a
  heap of mud and, where any wall is of stone, two cut blocks.
- **`icons.ts` reads footprints and the number of stages** from `src/content/buildings.ts` and
  `src/content/monuments.ts`. This is the only place the art reads the content tables; the
  alternative, a second table of footprints, would drift.
- **Great-work icons** ask for the last stage with `progress` 1 and `built` 1; until the great works
  are drawn they show the plain box.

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
- **Helpers added.** `mirrored`, `papyrusClump`, `rowBoat`, `plainBox` in `parts.ts`; `site`, `damage`
  and `dress` in `site.ts`; `Pen.masses`, `Pen.working`, `Mass.stone`, the `structural` flag of
  `Pen.block`, `BuildingArt` (with the optional `icon` frame), `Frame` and `ArtGroup` in `kit.ts`.
  Nothing was renamed or removed in `brush.ts` or `palette.ts` (neither was changed).
- **Changed in part 2.** `site` and `damage` moved from `parts.ts` to `site.ts` and were strengthened;
  the donkey was redrawn (ears, neck, pale muzzle); the rank 1 home's rise is declared as 0.1 (its
  site's stakes stood a pixel above 0.05).

## The sheet

- `dev-buildings.html` with `src/dev/building-sheet.ts` (development only, not in the build). Sections:
  `homes` (five ranks, three variants); `group-*` (each type at tile 64 and 32, working on sand and
  idle on black soil; `group-civic` and `group-religion` are part 2); `street` and `town` (two patches
  of town at tile 32, each also enlarged twice; `town` holds the part 2 buildings); `looks` (working,
  idle, damaged and ruinous for six buildings); `icons` (every building, good and tool icon at 48 and
  32 pixels, the buildings at 32 also enlarged twice); `states-1` to `states-4` (sites at 0, 25, 50 and
  75% and the damaged look for every type, some at tile 64); `far-14` and `far-20`; `near` (tile 96).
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
3. `src/art/icons-goods.ts` (the ground artist's `drawGoodIcon` and `drawToolIcon`) did not exist
   when part 2 was finished. `icons.ts` therefore carries plain stand-ins under the same two names (a
   coloured token for each good, a ruled square for each paint tool, a red cross for erase). To switch
   over, import the two functions in `index.ts` from `./icons-goods` instead of `./icons` and delete
   the stand-ins at the foot of `icons.ts`.
4. `src/art/index.ts` still re-exports the ground, ground cover, water, tree, person and boat stand-ins
   from `fallback.ts`. Each is one re-export line to change once the real module is finished; the
   ground artist cannot make that change, because `index.ts` belongs to this work.

## Known weak points

- At tile 14 the 1 by 1 works (well, shaduf) are little more than a blob and a diagonal; they read
  from tile 20 up.
- The potter, weaver and coppersmith share the same small brick workshop; they are told apart by the
  kiln, the cloth line and loom, and the furnace, not by the building.
- The site of a walled compound (granary, estate) shows only its walls rising; silos and other
  rounded forms appear when it is finished.
- Icons of 3 by 3 buildings at 32 pixels are busy (a tile is 8 or 9 pixels); they read at 48. If the
  build bar uses 32, those types would gain from an `icon` frame of their own, as the temple has.
- Idle and working differ only by doors, fire, smoke and people, as the brief asks; at tile 14 the
  difference is hard to see.
- On the temple, the flag poles cross the view of the court, and the hall's colonnade is always open
  (only the gate shows shut when idle).
- A grave (mound and stela) is small at tile 14; the cemetery then reads by its rows.
