# Art notes: buildings, parts 1 to 3

Notes from the work on `src/art/index.ts`, `src/art/icons.ts`, `src/art/fallback.ts` and
`src/art/buildings/` (the pen, the props, the 34 ordinary buildings, the looks they share, the
building icons and, in part 3, the eight great works). They record how the pieces fit, the decisions
the art direction left open, and changes wanted in files this work does not own.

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
| `buildings/works.ts` and `works-*.ts` | the eight great works: `mastaba`, `whiteWalls`, `stepPyramid`, `pyramid`, `sunTemple`, `greatTemple`, `rockTomb`, `obelisks` |

The eight great works are drawn by `buildings/works.ts` and its `works-*.ts` modules; see "The great
works" below. `plainBox` in `parts.ts` remains only for a type that has no drawing at all.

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
their drawings do not pass through `dress` in `site.ts`. `drawBuilding` looks a type up in a second
table, `WORKS`, first and sends a great work straight to its painter. The damage step of the renderer
has three values (sound, below 60, below 30), and `site.ts` draws all three.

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
- **Great-work icons** ask for the last stage with `progress` 1 and `built` 1, so they show the
  finished work. The large ones are framed on their most telling part (see below).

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

## The great works (part 3)

| Module | Holds |
|---|---|
| `buildings/works.ts` | The table `WORKS`: painter, rise and icon frame of each great work |
| `buildings/works-kit.ts` | Reading stage and progress (`riseOf`, `grown`), leaning solids (`solid`, `coursed`, `castLeaning`), ramps, gangs, sledges, block piles, the painted band |
| `buildings/works-tombs.ts` | `mastaba`, `rockTomb` |
| `buildings/works-pyramids.ts` | `stepPyramid`, `pyramid` |
| `buildings/works-temples.ts` | `sunTemple`, `greatTemple` |
| `buildings/works-city.ts` | `whiteWalls`, `obelisks` |

### How a work is drawn

- **One number for how far it has come.** `riseOf(sprite)` turns `stage` and `progress` into `at`:
  stages finished plus the share of the present stage done (2.5 is half-way through the third stage).
  The share is worked out from the labour-days of the stages in `src/content/monuments.ts`, exactly as
  `overallProgress` in `src/core/monuments.ts` counts them, so the picture and the progress bar agree.
  `grown(r, stage, from, to)` then gives each part of a drawing its own 0 to 1: the hall's columns
  stand during the first half of the `hall` stage and its roof is laid during the second.
- **`stage` wins over `progress` when the two disagree.** The renderer shows progress in sixteenths,
  rounded down, so just after a stage ends the progress it passes can still lie inside the stage
  before; the share is then held at 0 (and at 1 the other way round). `progress` of 1 always means
  the finished work, whatever `stage` says. `built` is not read.
- **Leaning solids.** `solid` keeps to the pen's projection (a point h high is drawn h tiles up the
  screen), so a pyramid shows three faces: the west one lit, the south one plain, the east one
  shaded; a truncated pyramid shows its top as well. `coursed` lays faint courses round the faces
  (level on the south face, upright on the two slanted ones). `castLeaning` gives the shadow: the top
  thrown to the south-east and joined to the base, which makes a triangle for a pyramid.
- **No ordinary building site.** Each painter draws its own site: stakes and cord at 0%, then what
  the stage needs (spoil heaps, brick stacks, block piles, ramps with timber sleepers, lashed-pole
  scaffolds, sledges and gangs). `site.ts` is used only for the marks of a flood: when `hp` is below
  60, `damage` lays mud on the plot and cracks the wall the painter names with `marks` (the mastaba's
  front, the gateway tower, the south side of an enclosure). Where no wall stands yet, or none is in
  view, only the mud is drawn.
- **Gangs are always shown on a site.** The renderer passes `active` as false until a work is
  finished, so a site cannot tell a working day from an idle one; a great site with nobody on it would
  look abandoned, so a few haulers and layers are always there. On the finished work, people (priests,
  visitors, guards) and open doors follow `active` as for any building.
- **Rise** is the true rise above the footprint's north edge: mastaba 0.1, White Walls 0.6, step
  pyramid 0.1, pyramid 0.55, sun temple 0.8, great temple 0.25, rock tomb 0.9, obelisks 2.5. The
  pyramids rise so little above their footprint because their bases are deep: the apex of the great
  pyramid stands 5.7 tiles high over a point 5.25 tiles south of the north edge.
- **Icons.** Small works show whole. The White Walls show their gate, the step pyramid its stepped
  mass, the sun temple its obelisk and altar court, the great temple its gateway towers.

### What each work shows, stage by stage

- **Mastaba** (4 by 3): the pit with its spoil; the pit lined in brick and roofed with palm logs; the
  bench-shaped mass rising in courses; niches cut along the front from the west, a false door of white
  stone and a whitewashed plinth. Finished: an offering slab with loaves, a jar, a stela.
- **White Walls** (6 by 6): footings laid round the plan in the order of building; the wall raised in
  stepped sections (north side from the west, the two flanks, then the south side from its corners
  towards the gate), each with its niches and corner towers; the two leaning gate towers, the passage
  and door, and the residence inside; whitewash brought along from the west. Finished: two red
  pennants at the gate, the mast, palms.
- **Step pyramid** (8 by 8): the court levelled from the north; the shaft sunk; the first mastaba;
  four steps; six steps (a straight ramp climbs the south face to the level being laid); the pale
  casing from the top tier down while the ramp is taken away, the niched enclosure wall, the gate
  near the south-east corner and three small chapels.
- **Pyramid** (12 by 12): the square levelled; the causeway laid from the south and the footing of the
  temple; the core rising in courses (the top shows the next course half laid; the ramp climbs the
  south face and bends towards the middle as the pyramid narrows); the granite beams of the chamber
  laid across the open chamber; the upper courses and a small queen's pyramid; the white casing from
  the top down as the ramp comes away, the temple at the foot, and the gilded capstone at the end.
- **Sun temple** (6 by 8): the brick platform laid from the north; the paving and the court wall; the
  leaning podium (white stone over a foot of red granite), then the broad obelisk of masonry, with a
  ramp from the court; the altar, the washing basins and the gilding of the cap.
- **Great temple** (8 by 10): the plan in brick footings from the back; the sanctuary, with its granite
  shrine seen until the roof closes; the hall (walls and plain column shafts rising, then the roof
  laid from the back and the raised middle aisle); the court and the two gateway towers with a ramp
  against each, then the gate; the paint (cornice, bands, the sun disc over the gate, green capitals)
  and the four flag poles, raised one by one, with gilded tips.
- **Rock tomb** (3 by 3): the masons' red guide lines on the cliff; the front dressed from the top
  down behind pole scaffolding, with a growing tip of chippings; the doorway cut and widened; the
  painted lintel, red jambs and dado, and the walled forecourt with two stelae.
- **Obelisks** (4 by 2): the paved court and two white pedestals; the two granite shafts hauled in on
  sledges, the first from the west, the second from the east; each swung upright in turn on a bank of
  sand, held by ropes; gilders' scaffolds and the gilded points.

### Decisions the direction left open

- **Every work faces south**, like the temple: the causeway, the gates and the tomb front are on the
  side the player sees. At Giza and Saqqara the temples lie east or north of the pyramid.
- **The pyramid keeps the Great Pyramid's slope** (about 52 degrees): 9 tiles square and 5.72 high.
- **Ramps.** A straight ramp against the south face, which bends towards the middle higher up, is
  what reads clearly at phone size. How the upper courses were really raised is not settled, and the
  drawing is not a claim about it. The ramp is taken down as the casing comes down, which is how the
  casing is thought to have been dressed.
- **Raising an obelisk** is shown as a swing about the foot on a sand bank with ropes: a
  simplification of the sand-ramp method, without any device the period did not have.
- **The sun temple follows the remains at Abu Gurob**: a masonry obelisk on a podium, an altar in the
  open court, a row of basins.
- **The step pyramid's precinct** (wall, chapels, gate) is built during the casing stage, since no
  stage is named for it.
- **The White Walls hold a residence.** A bare court read as an empty pen, so a hall, store rooms and
  a mast rise with the gate; they are not costed separately.
- **The rock tomb brings its own outcrop**, because rock tiles are drawn flat: a lit top and a darker
  face stand on the northern half of the footprint.
- **Shadows of the pyramids** fall further than the short shadow of a house: with the short shadow a
  pyramid would cast none beyond its own base, and the shadow is what tells the eye that the form
  stands up rather than sinks in.
- **No hieroglyphs anywhere.** Decoration is bands and upright strokes of colour; the sun disc over
  the temple gate is a red disc on a blue bar; the panel down an obelisk's face is a plain line.
- **Colours added:** two stone tones in `STONE` in `works-kit.ts` (core stone and granite in full
  light). Nothing was added to `palette.ts` or `brush.ts`.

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
- The great works have their own sections: `work-<type>` (the work at 0, 15, 30, 45, 60, 75, 90 and
  100% at tile 32, each named by its stage), `works-64-1` to `works-64-3` (finished, tile 64),
  `works-mid-64` (six building sites at tile 64), `works-near` (tile 96), `works-far` (finished and
  half built at tile 14 and 20), `works-looks` (idle, flooded while building, ruinous) and
  `works-scale-desert` and `works-scale-town` (the finished works beside ordinary buildings). The
  contract check covers every sixteenth of each work's progress, the idle and flooded looks, and a
  stage that has begun while the progress shown still lags.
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

5. `src/render/sprites.ts`: `active` is false for a great work until it is finished, so the art
   cannot tell a working site from one that waits for the flood season or for stone. A field such as
   `crew` (hands at work today, or simply working or not) would let the gangs leave an idle site. It
   would have to enter the sprite key.
6. `src/art/buildings/buildings.test.ts` (part 2's file, not in part 3's list) runs every great work
   in every state, but does not check that a work changes from stage to stage, that its straight
   edges keep to the declared rise, or `workStageAt`. Three short tests there would guard this.
7. `src/art/buildings/kit.ts`: the two stone tones in `STONE` (`works-kit.ts`) could join `MAT`, so
   that all building-only colours sit in one table.
8. `works-kit.ts` reads `src/content/monuments.ts` for the labour-days of the stages. With `icons.ts`
   that makes two places where the art reads the content tables.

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
- The step pyramid is deep (4.75 tiles) for its height (3), so in this projection the upper half of
  its picture is the tops of the tiers seen from above, nested like trays; the stepped outline shows
  on the south side only. Shadows thrown by each tier on the one below help the steps to read.
- A pyramid part-built is a broad low platform for a long time: the whole stage of the lower courses
  brings it to under a third of its height, so between 10 and 30% the picture changes slowly.
- At tile 14 the gangs, sledges and block piles of a great site are specks; the site reads by its
  mass, its ramp and its stakes.
- The lying obelisk shafts cover each other's sledges at tile 32; they read as two red shafts.
- The great temple's hall at the very start of its stage shows three rows of column stubs, which are
  small at tile 32.
- Icons of the White Walls and the great temple at 32 pixels are busy; they read at 48.

## Mission 1 honest on screen (24 December 2026)

Ruling 5 of the designer's newest section: a mission may show a thing under another name and another
drawing, without any change to the rules. Mission 1 (c. 4500 BC: no mud brick, no granaries, no boats)
now shows a **Store pit** for the granary, **dried mud** for mud bricks and a **Fishing place** for
the fishing wharf, each with its own words, history note and drawing. "Progress" at the end of this
section is the log of the work.

### How it works

- **`MissionDef.readAs`** (`src/core/types.ts`): a text key on the left is shown with the text of the
  key on the right. One step, exact keys only. `tr` in `src/content/text/index.ts` asks `readAs(key)`
  first, for the key and for every value in `args` that is itself a key (`{ name: 'b.granary' }`).
  A key whose other key has no text keeps its usual words.
- **`MissionDef.drawAs`**: a building id is drawn with the drawing named on the right. The names are
  the keys of `OTHER` in `src/art/index.ts` (today `storePit` and `fishingPlace`, from
  `buildings/early.ts`; `otherDrawings()` lists them). `drawBuilding`, `buildingHeight` and `drawIcon`
  all go through one lookup, `standIn`. A name the art does not have is passed over.
- **Who says which mission is on screen:** `showMission` in `src/app/session.ts`, called in `begin`
  (start, load, load from a file) and in `leave`. It calls `showTextOf` (text) and `showDrawingsOf`
  (art). The default of both is none, so the menus, the title valley and the development pages show
  the usual words and drawings.
- **Kept pictures:** `drawnAs(type)` is the drawing's name. The map's sprite cache numbers a stand-in
  drawing after the building types (`pictureIndex` in `src/render/index.ts`; the type field of a
  sprite key holds 64 numbers, 42 are building types), so a pit and a granary never share a key. The
  interface's icon cache (`src/ui/icons.tsx`) keys by `iconDrawnAs(id)`, and `ArtIcon` redraws when
  that name changes: the Food button of the build bar showed the pit in the next mission until it did.
- **No boat off a fishing place:** `src/render/actors.ts` moors a skiff off a fishery only where the
  fishery is drawn as itself.
- **Mission 1's table** (`src/content/missions/m1-village.ts`): every key in `READ_OTHERWISE` is read
  as `mission.m1.as.<key>`, whose text is in `missions-a.en.ts` (the test of missions 1 to 4 wants
  every key of that file to begin `mission.m1.` and so on). 26 keys: the three names in all their
  forms (name, `.d`, `.h`), the note on homes (the general one speaks of brick houses), the town
  centre's description (it said "granary"), thirteen alerts, lines of advice, log and panel lines,
  and three texts of the interface's own tables (see the requests).
- **The history card** lists the three notes by their own keys (`mission.m1.as.b.granary.h` ...),
  not by the keys they stand in for: the card is also opened from the briefing, where no mission is
  on screen. Its heading comes out right because the card strips `.h` and asks for the name.
- **To add another:** write the drawing in `early.ts` (or a new module spread into `OTHER`), name it
  in the mission's `drawAs`, add the keys to the mission's `readAs` and the texts beside the
  mission's own. `tests/unit/content/read-as.test.ts` then holds the mission to it.

### The two drawings

Both are in `src/art/buildings/early.ts`, drawn with the same pen and props as every building, and
dressed by `site.ts` like any other (idle, damaged, in flood, building site). Neither has a wall, so
a site of either is pegged ground with bundles of reeds until half done, never rising brick.

- **Store pit** (3 by 3, as the granary): a low round rise of dry ground in two tones; two lesser
  pits at the back under mats of reeds; the great pit in front. Idle: the great pit is shut under its
  mat, weighted with a stone. At work: the mat lies aside, and the eye looks into the pit from the
  south: woven rim, the lining on the far side in shadow, grain heaped below the rim; a figure and a
  full basket stand by. Baskets and a carrying pole lie in front. The sprite has no "how full" value
  (`BuildingSprite` carries `active`, not stock), so "full and empty" is shown as open on its grain
  and shut, as the granary shows its two states.
- **Fishing place** (2 by 2, as the wharf): a drying rack with two rails of split fish, a net sagging
  between two poles, two basket traps on the bank, and a weir of stakes and wattle in a wide V across
  a small backwater at the south of the plot. At work a fisher wades at the point of the weir and a
  basket of fish stands on the bank. No boat, no jetty, no shelter.
- **The backwater is part of the drawing** because a drawing is not told on which side the river
  lies. It reads as a pool at the water's edge whichever way the bank runs.
- **Every other building is turned about** (`variant` odd), so that two side by side are not a stamp.
- **Seen and changed** (`scripts/dev/shot-early.mjs`, two rounds): the mats first carried two pale
  stones side by side and read as faces, so they now carry one stone and a small one, unevenly; the
  fish were as dark as their outlines at 64 pixels a tile and are now four broad ones to a rail; the
  water was a square inlet and is now a round pool with a lip of wet mud.

### What the research carries (docs/research/egypt/02, section 3)

- Store pit: "grain kept in clusters of basket-lined pits on higher ground, over 150 in all
  (unverified)"; Merimde's "baskets and jars sunk in the floor as granaries (unverified)". The note
  says both and that we could not check either.
- Dried mud: Merimde's "sturdier [huts] of mud slabs" (source opened). That a pit uses up mud is the
  game's own rule, and the note says so.
- Fishing place: "fish dominate the bones" (source opened); boats not found. The research reports no
  fishing gear for these villages (nets, traps and hooks are given for later Egypt, unverified), so
  the note calls the racks, nets, traps and weir a reasoned guess, and the flood's better catch the
  game's own rule (ruling 7).

### Requests for files this work does not own

1. **`src/ui/game/text.ts`, `t()`**: keys of its own table are answered before `tr` is asked, so
   `readAs` never sees them. Two of them name a granary and show in mission 1: `play.reach.granary`
   (the reach lens) and `play.hint.food1` (a home's unmet need). Mission 1 already carries their
   texts. The change is one line at the top of `t`: `key = readAs(key)` (imported from
   `src/content/text`), then fall through to `tr` when the table has no such key.
2. **`src/ui/menus/text.ts`, `t()`**: the same, for `ui.tip.reserve` on the end screen ("Fill the
   granary before you take in more people").
3. **`src/render/actors.ts`, `planRiver`**: one to four skiffs always go up and down the river, in
   mission 1 too, which has no boats. Suggested rule: river traffic only in a mission whose people
   have boats, that is one that offers a dock, a ferry, or a fishing wharf drawn as itself. (The skiff
   moored off each fishing place is already gone.)
4. **Art, for a later round:** in mission 1 the town centre is still a plastered brick hall with a
   pennant, the Homes button shows the rank 2 brick house, and the icon of "dried mud" is a stack of
   bricks. `drawAs` covers buildings on the map and their icons; a good's icon has no such table yet.
5. **`panel.stores.noRoom.goods` and `.bulk`** tell the player to build a storehouse, which mission 1
   does not offer. Not one of the three words, so left alone.
6. **`tests/unit/render`**: nothing there tests that a stand-in drawing gets a sprite key of its own
   (`pictureIndex` is private to the renderer). The picture `later-build-food.png` and the map after
   it are the check today.
7. **`docs/design/notes/history-check-missions-1-4.md`**, "Mission 1's granary and mud bricks": its
   request is now met; the section can say so.

### Progress

- Step 1 done: `MissionDef.readAs` and `drawAs` in `src/core/types.ts` (comments say what they are for). `npx tsc --noEmit` clean.
- Step 2 done (lookup): `tr` in `src/content/text/index.ts` reads the key through `readAs(key)` first; `showTextOf(mission | null)` sets the mission on screen. Left: mission 1's table and texts, tests.
- Step 3 done (lookup): `src/art/index.ts` has `showDrawingsOf`, `drawnAs`, `iconDrawnAs`, `otherDrawings`; `drawBuilding`, `buildingHeight` and `drawIcon` honour the mission's `drawAs`. The renderer keeps a stand-in drawing's pictures under a number of its own (`pictureIndex` in `src/render/index.ts`); the interface's icon cache keys by `iconDrawnAs` (one line in `src/ui/icons.tsx`). The session calls both setters in `begin` and `leave`. `tsc` clean. Left: tests.
- Step 4 first draft: `src/art/buildings/early.ts` (store pit, fishing place). Not yet looked at; no test yet.
- Step 5 done: mission 1 carries `readAs` (25 keys, 26 once the note on homes was added, each read as `mission.m1.as.<key>`) and `drawAs` (granary as `storePit`, fishery as `fishingPlace`); new texts in `missions-a.en.ts`; card, tutorial (steps renamed `fishing` and `store`) and history notes agree. `npx vitest run tests/unit/missions/m1-4.test.ts tests/unit/content` passes (104). Left: the pictures have not been looked at; tests for readAs, drawAs and the drawings; the screenshot script.
- Tests written and passing: `tests/unit/content/read-as.test.ts` (23) and `src/art/buildings/early.test.ts` (18). Left: the screenshot script, looking at the pictures (two rounds), the notes, the final checks.
- Round 1 of looking done (sheets at 32 and 64, the village near, the Food sheet, the pit's card, the later Food sheet). Fixed after it: mats no longer look like faces, fish broader, the fishing place's water is a round backwater; no skiff lies off a fishing place (`src/render/actors.ts`); an icon is redrawn when its drawing changes (`src/ui/icons.tsx`). Left: round 2 of looking, notes, final checks.
- Round 2 of looking done (sheet at 32, the village, the village near, the later Food sheet, the fishing place's card with its note, the stores with "Dried mud"). All checks run: biome clean on every file touched, `npx tsc --noEmit` clean, `npx vitest run tests/unit/content tests/unit/missions src/art tests/unit/render tests/unit/app tests/unit/ui` passes (25 files, 484 tests). Nothing is left of this package; the requests above are for others.

## Mission 1 honest on screen, part two (24 December 2026)

Part one gave mission 1 a store pit, a fishing place and dried mud. Four things on its screen were
still of a later age: the town centre (a plastered brick hall inside white walls, with a pennant),
the skiffs on the river, the pictures on the Homes button and of "dried mud", and two lines that
advise a storehouse. Looking at the pictures turned up a fifth: the reed cutter's laden skiff. All
five are put right in the manner of part one, and no rule is touched. "Progress" below is the log.

### What mission 1 shows now

- **Meeting ground** for the town centre (`meetingGround` in `src/art/buildings/early.ts`, 3 by 3):
  a yard of trodden earth with a soft edge, a shade of three reed mats on posts with the common
  store under it (two jars, a basket of grain), a hearth of stones in the open, baskets of fish and
  grain set down, a log to sit on, and a low screen of reeds along the north and down one side. At
  work: a small fire and its smoke, and three people. Idle: cold ash in the ring. Site: pegged ground
  and bundles of reeds, then the finished yard (it has no wall to raise). Damaged: flood mud and
  wreckage on the yard. In flood: the yard is wet mud with a pale line of water round it. Every other
  one is turned about. The mission reads `b.townCentre` as "Meeting ground"; its description says
  what the rules do, and its note owns up that no such place has been found.
- **Dried mud** as a heap of lumps (`EARLY_GOODS.driedMud`): six uneven clods in the colours of the
  dry silt, none of them square. A mission names a good's picture under the key `good:<id>`
  (`goodDrawAsKey` in `src/art/index.ts`), which no building's id can be mistaken for; the pictures
  of goods are in a table of their own (`otherGoodDrawings()`), so a building's drawing is never taken
  for a good's. `iconDrawnAs('mudbrick')` is then `driedMud`, and the interface keeps the two apart.
- **A reed hut on the Homes button and the Homes sheet.** Two changes. The art shows the icon of a
  home at rank 2, or at the highest rank the mission on screen lets homes reach if that is lower
  (`showDrawingsOf` now also reads `allowed.maxHouseLevel`; `iconHomeRank()`; the picture is kept
  under `house:rank1`). And the build bar (`pictureOf` in `src/ui/game/BottomBar.tsx`) shows, for
  each category, the first building the mission offers in it, where it had a fixed table: mission 1's
  Materials button showed a brickyard, which it does not offer. What this changes elsewhere: Materials
  shows the reed cutter in every mission (it comes before the brickyard in their lists); mission 1's
  Food shows the fishing place, the first food building it offers; mission 2's Town shows the court
  where it showed a scribes' office the mission does not offer; and Great works shows the first work
  offered (the mastaba in missions 3 to 5 and the free games, the rock tomb in missions 6 and 8) where
  it always showed the pyramid, which missions 3, 4, 6 and 8 do not offer. Mission 5 does offer the
  pyramid and now shows the mastaba: a mission's author can put the building he wants on the button
  first in the mission's list of that category.
- **Reed cutters' bank** for the reed cutter (`reedBank`, 2 by 2): the reed cutter's own drawing with
  the day's cut laid out on the ground where the skiff lay. Not one of the four asked for: it became
  the picture on the Materials button, and it stands in every village.
- **An empty river.** `hasBoats(offered)` in `src/render/actors.ts`: river traffic is planned only
  where the mission offers a dock, a ferry, or a fishing wharf drawn as itself. The renderer learns
  it from `ctx.mission.allowed.buildings`, which `collect` was already given, and from `drawnAs`,
  which it already asked for the moored skiff: no new dependency.
- **Words.** Eleven more keys read otherwise in mission 1: the meeting ground's three, the two panel
  lines and the two lines of advice that name a storehouse ("use what is in store before gathering
  more"), `alert.farFromStore` (a store pit does give store reach, so "Dig a store pit near them"),
  `line.adviceScribes` ("a town this size", "a scribes' office"), `card.rebuild.text` ("the walls of
  an old house"), `b.pasture.h` (the general note speaks of the plough and of the builders' town at
  Giza), `ui.tip.maat.order` ("the town", "behind a dike") and `ui.leave.finished` ("this town").

### Words left as they are

- "no boat is known", "No chief, temple or boat is attested", "has no boats": the mission's own
  notes, saying that the age had none.
- `card.feastAsked` ("the town's god") waits for a shrine, which mission 1 does not offer: it cannot
  turn up. The test's helper now skips such cards.
- `rank.2` ("Town"): the game's word for the settlement's second rank in every mission. A long-lived
  village of mission 1 may be called one. Left, as the task allows; a designer may wish to rule on it.
- `cat.civic` and `play.short.civic` ("Town"): the civic category, which has no button in mission 1.
- `ui.title.tagline` and `ui.about.game.text`: the title and About screens, where no mission is on
  screen.

### Tests and pictures

- `tests/unit/render/pictures.test.ts` (new): `pictureNumber`, now an exported function of
  `src/render/index.ts` (it was the private method `pictureIndex`), gives a stand-in drawing a number
  of its own, the same each time, below 64, and forgets every kept picture before a number is used
  twice; mission 1's stand-ins have sprite keys that no other mission asks for.
- `tests/unit/content/read-as.test.ts`: the meeting ground under its name; the wider list of later
  words; no boat on mission 1's river at the start or after 30 days, skiffs in mission 2, and river
  traffic in exactly the missions that offer a dock, a ferry or a wharf drawn as one; the Homes
  button's hut; a building the mission offers on every button of every mission.
- `src/art/buildings/early.test.ts`: the two new drawings in every state, the heap of dried mud, the
  home's icon by rank.
- `scripts/dev/shot-early.mjs` (port 5251) also writes `yard-32.png`, `yard-64-a.png`,
  `yard-64-b.png`, `reeds-64.png`, `icons.png`, `m1-opening.png` (after 30 days in which nothing is
  built; the script counts the boats planned and reports any), `m1-build-homes.png`,
  `m1-village-yard.png`, `m1-card-meeting-ground.png` and `later-build-homes.png`.
- **Seen and changed** (two rounds): the fire was as large as a pot and read as a red one, so it is
  two small flames inside the ring; the screens of reeds read as ladders and are now close-set stalks
  bound to posts; the dried mud was as dark as coal and is now the pale silt of the plain; the reed
  cutter's skiff.

### Requests for files this work does not own

1. **`src/core/types.ts`, `MissionDef.drawAs`**: its type is `Partial<Record<BuildingId, string>>`.
   Mission 1's table also carries `'good:mudbrick'`, which TypeScript lets pass (the table is typed
   in the mission's file) but the comment and the type do not mention. Suggested:
   `Readonly<Partial<Record<BuildingId | `good:${GoodId}`, string>>>`, and a line in the comment.
2. **`src/render/index.ts`**: changed by this work, though not on its list, because the task asked
   for the function that numbers the pictures to be exported. The private method's body moved,
   unchanged, into the exported `pictureNumber`; the method calls it.
3. **`src/content/missions/m1-village.ts`, `historyCards`**: the meeting ground's note
   (`mission.m1.as.b.townCentre.h`) could be listed with the three others. The card's "what the game
   changed" already says that the meeting ground is the game's own device.
4. **A ruling, perhaps**: `rank.2` reads "Town" in mission 1 too (see above).
5. **`src/art/buildings/homes.ts`**: the reed hut's foot is filled with the colour of mud brick
   (`PAL.mudbrick`): it is daub, and reads as daub, but the colour's name may mislead a reader.
6. Part one's requests 3 to 6 above (the river, the art, the storehouse lines, the render test) are
   met by this work.

### Progress

- Part two, step 1 (art): `src/art/buildings/early.ts` has `meetingGround` (3 by 3, for the town centre) and `EARLY_GOODS.driedMud` (a heap of lumps, for the good's icon); `src/art/index.ts` shows a good's stand-in (`drawAs` key `good:<id>`, `goodDrawAsKey`), and a home's icon at no higher rank than the mission allows (`iconHomeRank`, kept under `house:rank1`). `npx vitest run src/art/buildings/early.test.ts` passes but for "is what mission 1 asks for", which waits for the mission's table. Left: the mission's `drawAs` and words, the river, the build bar, tests, pictures.
- Part two, step 2: mission 1's `drawAs` now names `townCentre: 'meetingGround'` and `'good:mudbrick': 'driedMud'`, and its `readAs` the meeting ground's three keys and the two store-room lines (texts in `missions-a.en.ts`). The river is empty where a mission has no boats (`hasBoats` in `src/render/actors.ts`). The build bar shows the first building offered in each category (`pictureOf` in `BottomBar.tsx`). `pictureNumber` is exported from `src/render/index.ts` and tested in `tests/unit/render/pictures.test.ts` (9 tests pass, with `src/art/buildings/early.test.ts`, 33 in all). Left: `tests/unit/content/read-as.test.ts`, the grep of mission 1's words, the pictures (two rounds), the steward's run, the notes.
- Part two, step 3: every text mission 1 can show was searched for storehouse, wharf, boat, brick, granary, plaster, wall and town; nine more keys read otherwise (`b.pasture.h`, `alert.farFromStore`, `line.adviceNoRoom.goods` and `.bulk`, `line.adviceScribes`, `card.rebuild.text`, `ui.tip.maat.order`, `ui.leave.finished`, besides the two panel lines). `tests/unit/content/read-as.test.ts` holds it (33 tests pass): the meeting ground under its name, no boat in mission 1 at the start or after 30 days, skiffs in mission 2, the Homes button's hut, a picture of something offered on every button of every mission. Left: the pictures (script and two rounds of looking), the steward's run, the notes, final checks.
- Part two, round 1 of looking done (yard-64-a, yard-64-b, icons, m1-opening, m1-build-homes, m1-village-yard). Fixed after it: the fire was as large as a pot and read as one (now two small flames); the screens of reeds read as ladders (now close-set stalks, bound, on posts); the dried mud was as dark as coal (now the pale silt of the plain); and the reed cutter, now the picture on the Materials button, carried a laden skiff: mission 1 draws it as `reedBank`, the same place with the day's cut laid on the ground. The script (`scripts/dev/shot-early.mjs`) runs clean and reports 0 boats on mission 1's river after 30 days. Left: round 2 of looking, the steward's run, the notes, final checks.
- Part two, round 2 of looking done (yard-64-a, icons, reeds-64, m1-village-yard, m1-card-meeting-ground, m1-stores; then later-build-homes): the village reads as huts, a yard under a shade with its hearth, racks and a reed bank, with nothing of brick and no boat; the card says "Meeting ground" with its note; the stores show the heap beside "Dried mud"; the development mission shows the brick hall, the brick house and the reed cutter's skiff again. Left: the steward's run, this section's notes, final checks.
- Part two finished: the steward still wins mission 1 (`npx vitest run tests/unit/missions/m1-4.test.ts`, 48 pass); biome is clean on the twelve files touched; `npx tsc --noEmit` shows no error; `npx vitest run tests/unit/content tests/unit/missions/m1-4.test.ts src/art tests/unit/render tests/unit/ui` passes (20 files, 336 tests). Nothing is left of this package; the requests above are for others.
