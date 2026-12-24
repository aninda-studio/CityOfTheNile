# Ground art: notes

24 December 2026. Covers `src/art/ground.ts`, `cover.ts`, `water.ts` and their helper modules
(`ground-shape.ts`, `ground-tones.ts`, `cover-fields.ts`, `cover-lines.ts`), the development sheet
(`dev-ground.html`, `src/dev/ground-sheet.ts`, `scripts/dev/shot-ground.mjs`) and the tests in
`src/art/ground-layers.test.ts`.

## What each layer draws

**Ground (`drawGround`, static).** The land is painted in layers from the lowest to the highest: deep
river, river, marsh, black land, mounds, low desert, high desert. Each layer is a rounded area laid over
the ones below, so no shore, cliff or mound shows a square corner.

- River: deep blue away from the banks, lighter beside them, then a turquoise line of shallows and a dark
  wet line where the land begins.
- Marsh: two greens (the lower ground darker), tufts of reed and fans of papyrus.
- Black land: seven tones from pale, grey-brown (poor and dry) to near-black umber (rich and wet), from
  `soilTone(fert, wet)`; fertility counts for 62%, moisture for 38%. Dry soil has small cracks, wet soil a
  few bright dashes.
- Mounds: soil at 18.5 cubits or more is drawn a little lighter and sandier, with a pale rim and a short
  shadow to the south-east, so that safe rises can be seen.
- Low desert: four tones, lighter with height, with faint dune lines and pebbles. High desert: three pale
  tones with bedding lines that run on from tile to tile, a dark cliff face on its south side and a
  shadow to the south-east where it meets the sand.
- Outcrops: limestone as three pale cut benches with shaded fronts; granite as rounded pink-red boulders
  with dark and pale speckles. Neighbouring outcrops are mirrored and resized so that a cluster does not
  look stamped.

**Ground cover (`drawGroundCover`).** Fields first, then canals, roads, dikes and plans.

| Field state | Ground | Marks |
|---|---|---|
| Empty, moist (`wet >= K.sowMoisture`) | near-black | paler ridges and bright turquoise dashes: glossy, ready to sow |
| Empty, too dry | pale grey-brown | faint furrows and clods: dull |
| Sown | dark brown | rows of pale seed dots |
| Growing | dark brown | green rows in four steps: sprouts, then bands that thicken (see `growthStep`) |
| Ripe grain | gold | toothed gold rows with pale, drooping ears |
| Ripe flax | olive | rows crowded with blue flowers |
| Stubble | straw | short pale stalks |

Flax is drawn like grain, with blue flowers from the second growth step. A block of fields has one outline
and a narrow baulk of untilled ground round it; rows run on from tile to tile.

- Roads: pale packed earth with a darker edge and a paler worn line, drawn as one network in curves that
  cross every tile edge at a right angle and stray a little inside each tile. Four road tiles in a square
  become an open yard.
- Canals (dry): spoil along both banks, the north and west walls of the cut in shade, a damp bed with a
  cool cast and a few wet dashes. Canals join each other and open into the river.
- Dikes: a bank with an outline, a hatched south face, a lighter top set to the north of it, a trodden
  path along the crest and a shadow to the south-east. A breached tile (`dikeHp` 0) is a gap with dark
  scour and spilled clods across the line of the bank.
- Plans: a pale cord with a dark edge round the ground to be worked, a stake at each corner, and inside
  it the first spade cuts (canal) or basket-loads of earth (dike).

**Water (`drawWater`, every frame).** Flood water is translucent blue with a deeper middle and a pale rim
on the dry ground; it is rounded where it ends on land, square where it meets the river and comes up to
the foot of a sound dike that holds it back. A canal that holds water between dry banks is shown as a
blue channel. Ripples are short zigzags (the Egyptian painter's sign for water) that drift north, faster
on the river than on the flood. With reduced motion they stand still.

## Decisions

1. **The day of the year is not used by the cover.** The renderer keeps a block of ground until something
   on its tiles changes, and neighbouring blocks are repainted on different days. Anything that followed
   the calendar would show as a seam between them. The crops themselves tell the season.
2. **Growth is shown in four steps, not continuously**, for the same reason, and so that the renderer has
   a small number to watch (see request 2).
3. **Corner rule for rounded areas.** An area fills an inside corner only if the tile diagonally across
   belongs to it too. Before this, two tiles that touched only at their corners made a small pinwheel
   (visible as "stars" in the deep river).
4. **Water is built for a phone's graphics chip**, which copies pictures and fills rectangles fast but is
   slow at large curved outlines. The still part of the flood is painted once into one off-screen picture
   for a block of tiles slightly larger than the view (repainted when `map.rev` or `map.waterRev` changes
   or the view leaves the block); the ripples are one repeating pattern filled through a short list of
   rectangles, and movement is only an offset. The picture is not kept above 8 million pixels; it is then
   painted directly.
5. **No new palette colours.** Every tone is mixed from `PAL` in `ground-tones.ts` or beside its use.
6. **The tests are in `src/art/ground-layers.test.ts`.** The task listed no test file; the name follows the
   `ground-*` pattern for helper modules, and Vitest already picks up `src/**/*.test.ts`.

## Measured cost

Headless Chromium on the build machine, software drawing (no graphics chip), a 1080 by 2000 pixel view
entirely under water, which is the worst case:

| | tile 16 | tile 32 | tile 64 |
|---|---|---|---|
| Water, still view, per frame | 5.9 ms | 5.5 ms | 0.9 ms |
| Water while scrolling, per frame (average) | 7.3 ms | 8.7 ms | 7.6 ms |
| Ground and cover, per 16 by 16 block | 3.2 ms | 5.6 ms | 9.8 ms |

Before the water was changed to a kept picture and rectangles (five large outline fills a frame), the
still view cost 17.6 ms at tile 16. It was not measured on a phone.

## Requests to other owners

1. **`src/art/index.ts` (building artist):** export `drawGround` from `./ground`, `drawGroundCover` from
   `./cover` and `drawWater` from `./water` instead of the stand-ins in `fallback.ts`. Until then the game
   still shows the stand-ins. Signatures are unchanged.
2. **`src/render/chunks.ts` (renderer), `cellSignature`:** the picture also depends on values the
   signature does not include, so a block can go stale, and blocks repainted on different days can differ
   at their edge:
   - soil tone: include `soilTone(fert, wet)` from `src/art/ground-tones.ts` for soil tiles;
   - growth: include `growthStep(cropAge)` from `src/art/cover-fields.ts` for growing crops;
   - readiness to sow: include `wet >= K.sowMoisture` for empty field tiles.
   Moisture and fertility change without `map.rev` or `cropRev` moving, so the signatures would also need
   recomputing every few days (for example when the day number is a multiple of 5).
3. **Renderer, drawing order:** the ground reads two tiles beyond its block and the cover one, which the
   existing "a change also dates the cells around it" rule already covers.

## Known limits

- Reeds in a flooded marsh are tinted by the water above them rather than standing out of it: they belong
  to the cached ground.
- The plain's own gentle slope is not shaded; only mounds show height on black land, because the tone of
  black land is reserved for fertility and moisture.
- Ripples are cut off 0.3 tile from dry ground, so a strip of flood one tile wide shows only a narrow band
  of them.
- A few pixels at the edge of a wide stroke can differ by a shade between a block painted alone and the
  same tiles painted as part of a larger block (the browser smooths large and small outlines slightly
  differently). The sheet's check allows this and reports anything larger.

## How to look at it

`node scripts/dev/shot-ground.mjs [section ...]` starts Vite on port 5181, writes one PNG per section of
the sheet to `test-results/art-ground/` and prints the result of the sheet's own checks (same input gives
the same picture; no difference between painting whole and in blocks of 16, 8 and 5 tiles; nothing painted
outside the region; water moves in 500 ms and is still with reduced motion).

---

# Living things and icons: notes

24 December 2026. Covers `src/art/trees.ts`, `people.ts`, `boats.ts`, `icons-goods.ts`, the helper modules
`people-sketch.ts` and `people-body.ts`, the tests in `src/art/people-life.test.ts`, and the sections added
to the development sheet (`trees`, `trees-sizes`, `people`, `boats`, `icons-goods`, `icons-24`, `life`,
`life-close`).

## What each module draws

**Trees (`drawTree`, `treeHeight`).** Even variants are date palms, odd ones acacias. The next bit of the
variant picks the taller palm or the wider acacia, and a hash of the variant sets the lean, so the
renderer's four variants are four different trees.

- Date palm: a ringed trunk that leans a little, thirteen arching fronds in two layers (dark behind, light
  in front, the ones facing the light paler still) and two clusters of dates, one yellow and one red.
- Acacia: a dark trunk that forks low, three boughs, and a flat crown: a dark underside with three paler
  lobes above it and dabs of light along the top.
- The palm is about 1.7 tiles tall and the acacia about 1.1, so a grove has an uneven skyline. Crowns
  spread at most 0.3 tile beyond the tile's sides and rise at most one tile above it (`treeHeight()` is 1).
- Sway: the tips of the fronds move about a pixel either way at tile 32, the acacia's crown half that.
  One full sway takes 1600 ms; the renderer's six frames, played forwards and back, cover exactly that.

**People (`drawPerson`).** A figure is 0.4 tile tall, in profile, with brown skin in four tones, black hair
and a white kilt. At that size detail is lost, so each kind has its own outline and one mark of colour:

| Kind | Outline | Mark |
|---|---|---|
| Farmer | Bent forward; the hoe goes up on one step and into the ground on the next | Dark hoe (or a sheaf of gold and a sickle) |
| Porter | Upright, one arm raised | Yellow basket of grain on the head (or a yoke with two red jars) |
| Builder | Leaning a little | A board with three mud bricks on the shoulder, behind the head |
| Fisher | A pole over the shoulder | A net bag hanging from it, with blue fish inside |
| Scribe | Long kilt to the shin | A pale papyrus roll in front, a wooden palette slung behind |
| Priest | Shaven head, white robe from chest to ankle | Yellow sash, a small gold bowl |
| Hauler | Leaning hard, legs driving | A taut rope from the shoulder back towards the load |

`phase` is read as two steps: below 0.5 the legs are at full stride, from 0.5 they pass each other and the
body rides a little higher. Within a step the picture does not change.

**Boats (`drawBoat`).** Seen from the side, like the fronts of buildings. Everything below the waterline is
cut away, so a hull sits in the water; `phase` lifts and tips it slightly.

- Skiff: a green papyrus bundle with bound, upturned ends, a basket in the bows and one figure working a
  pole. About 1.1 tiles long.
- Barge: a wooden hull with darker lower strakes, a reed-mat cabin, a helmsman with a steering oar over
  the quarter and a cargo on the fore deck. About 1.7 tiles long.

**Icons (`drawGoodIcon`, `drawToolIcon`).** Goods are shown as the thing itself; paint tools as a small
square of ground with the work on it, in the map's own tones. Outlines are whole pixels: one at 24 and 32
pixels, two at 48.

## Decisions

1. **One outline round the whole figure.** An outline round every limb leaves no colour at 13 pixels tall.
   The shapes of a group are collected and painted twice: first all in the outline colour, slightly
   larger, then all in their own colours (`people-sketch.ts`). Loads are a second group, so that they are
   outlined against the body. The crowns of trees and the crews of boats are drawn the same way. Nothing
   is allocated while drawing.
2. **An optional sixth argument, `look`, on `drawPerson`.** The contract's five arguments cannot tell one
   farmer from another, so the task's alternatives (hoe or sickle, basket or yoke) and the several skin
   tones had nowhere to come from. Using the facing or the phase would make a figure change its load as it
   turned. `look` defaults to 0, so the contract's call works unchanged: each kind then has one look and
   its own skin tone. See request 3.
3. **The barge's cargo follows its facing:** stone blocks heading right, jars heading left. A facing is
   steady for a boat on the river, and a ferry or trader shows a different load on its way back.
4. **No shadows in these drawings.** The renderer casts them for trees, figures and boats. The sheet copies
   the renderer's shadow shapes so that the pictures are judged as the game shows them.
5. **Figures are not snapped to whole pixels,** unlike buildings: their limbs are slanted, and snapping
   would make the two steps jump. They are a little soft at tile 32 as a result.
6. **Colours added** (kept beside their use): fired clay and copper (the same values as the building
   kit's), net cord, papyrus, bread, cedar (wood mixed with red ochre).
7. **History.** The copper ingot is the "oxhide" shape (a slab with four handles), the form people
   recognise. Research document 3 has it in the cargo of the Uluburun ship, in New Kingdom times, so it
   is too late for the early missions; the plain bars and lumps of earlier periods would read as bread.
   The pottery icon is a red jar with a blackened top, the Predynastic ware research document 2 mentions.
   Gold is shown as ring ingots, as Egyptian painters showed gold from Nubia (from memory; not checked
   against the research documents). The boats carry no sail: the task asked for a pole and a steering oar.
8. **The test file is `src/art/people-life.test.ts`.** The task listed no test file; the name follows the
   `people-*` pattern for helper modules.

## Measured cost

Headless Chromium on the build machine, software drawing (no graphics chip):

| | Cost |
|---|---|
| 120 figures drawn directly, tile 16 / 32 / 64 | 4.4 / 5.3 / 7.2 ms a frame |
| One boat, tile 32 | 0.10 ms |
| One tree, tile 32 (the renderer keeps it as a picture) | 0.14 ms |
| One icon, 32 pixels | 0.03 ms |

The figures are too dear to draw directly every frame at the cap of 120 (see request 4). Gathering
neighbouring strokes into one path was tried and saved only 5%, so the simpler code was kept. It was not
measured on a phone.

## Requests to other owners

1. **`src/art/index.ts` (building artist):** export `drawTree` and `treeHeight` from `./trees`,
   `drawPerson` from `./people` and `drawBoat` from `./boats` instead of the stand-ins in `fallback.ts`.
   With request 1 of the ground notes done as well, `fallback.ts` has nothing left in it and can go.
2. **`src/art/icons.ts` (building artist):** import `drawGoodIcon` and `drawToolIcon` from `./icons-goods`
   and delete the plain marks at the foot of the file (`GOOD_TONES`, `TOOL_TONES` and the two stand-in
   functions). The names and arguments are the same.
3. **`src/render/actors.ts` and `index.ts` (renderer):** give each `Actor` a small whole number that stays
   the same for one figure (for example `Math.floor(src.seed * 8)`) and pass it as the sixth argument of
   `drawPerson`. Without it every farmer carries a hoe, every porter a basket and each kind has one skin
   tone.
4. **`src/render/sprites.ts` (renderer):** keep figures as pictures, as trees are kept. A figure's picture
   depends only on kind, facing, step (`phase < 0.5`), look and tile size: 7 kinds by 2 facings by 2 steps
   by the looks in use. It fits in a box from 0.62 tile left to 0.62 tile right of the feet, 0.7 tile above
   them and 0.06 tile below (the sheet checks this).
5. **`src/render/index.ts`, `drawShadows` (renderer):** the boat shadow is one tile wide for both boats.
   The barge is 1.7 tiles long; a half-width of 0.75 tile would suit it, and 0.5 the skiff.

## Known limits

- At tiles 14 and 16 a figure is five or six pixels tall: a mark of white linen and brown skin, with the
  load as a speck of colour. Kinds can no longer be told apart; the renderer shows few figures there.
- A figure's outline is dark umber, so on wet black land it is carried by the kilt and the skin alone.
- A figure or a boat facing left is the mirror of the one facing right, so its light is mirrored too.
  Neither has side shading, so this does not show.
- The hauler's rope ends in the air 0.38 tile behind the feet; the renderer has to stand the hauler in
  front of a load for it to make sense.
- The pole of the skiff and the oar of the barge reach up to 0.2 tile beyond the hull.

## How to look at it

`node scripts/dev/shot-ground.mjs trees trees-sizes people boats icons-goods icons-24 life life-close`
writes those sections to `test-results/art-ground/`. The sheet's checks now also cover: the same arguments
give the same picture for every tree, figure and boat; trees stay inside the picture the renderer keeps
for them and sway; a figure does not change within a step, differs between the two steps and stays inside
its box; boats move with their phase and paint nothing below the waterline but its marks; every icon stays
inside its square at 24, 32, 48 and 96 pixels and is not empty.

---

# The redrawn land: bank, basin, rises, channels and back marsh

24 December 2026 (later the same day). Covers the changes to `src/art/ground.ts`, `ground-shape.ts`,
`ground-tones.ts` and `ground-layers.test.ts`, the copper icon in `icons-goods.ts`, the test scene
(`src/dev/fixture.ts`, `render-page.ts`, `scripts/dev/shot-render.mjs`) and the sheet
(`src/dev/ground-sheet.ts`). Where this section and the ones above disagree, this one holds: in
particular "mound in black land" is now high ground of the bank's family, and decision 7 on the copper
icon is withdrawn (see below).

## What was wrong

The land was redrawn (technical design §5.2, `core-land.md`), but the art still coloured soil by
moisture alone. The river bank showed only while the basin was damp and the bank dry; once the basin
dried both had the same pale soil tone. Rises showed as square pale patches, flood channels as lawn-green
ribbons.

## How height now decides the look

Soil has no kinds of its own on the map, so the art reads a tile's height (quarter cubits) and its
neighbours. The generator leaves a gap at each of these heights (measured over three seeds of the
development valley and of the wide one: basin 10 to 15 cubits, fall 15.25 to 16.75, crest 17.75 to 18.25,
rises and mounds 19 to 21).

| Height | Class | Look |
|---|---|---|
| below 15.25 cubits | basin | the black land: dark silt in seven steps by moisture, cracks when dry, glints when soaked |
| 15.25 to 17.25 | fall of the bank | mid-brown earth in three steps by moisture, short strokes pointing downhill |
| 17.25 and above | crest of the bank | warm pale dry earth in three steps, a lit lip on the north-west, a few pebbles and dry tufts |
| 19 and above | rise or mound | the crest's earth, a little sandier |

- **Order of painting:** river, marsh, basin, fall, high soil, sand, rock; each a rounded area over the
  ones below.
- **The step down:** the high soil casts a short shadow to the south-east and has two soft dark bands
  along its foot. Both lie on basin and fall only, never on reeds or water (see "After the critic's
  review" below).
- **Rises:** a rise has no fall of its own on the map, so the art gives it one, a skirt of the fall's dry
  earth half a tile wide on the basin around all high soil. A free-standing corner of the fall or the high soil is
  rounded with a whole tile's radius (`softCorner` in `ground-shape.ts`), so a rise of three tiles by
  three is close to a disc. Steps of a staircase keep the small radius, or the bank would break up.
- **Edges:** basin, fall, high soil and sand bulge over lower ground in long shallow tongues (at most a
  fifth of a tile), placed by tile coordinates. A tongue is long only where the edge runs straight on
  both sides, never lies over water or higher ground, and is left out at a rounded corner.
- **Flood channels:** a marsh tile that is part of no two-by-two block of marsh is a watercourse. Its
  bed is drawn as one line through the tile's middle (shifted a little, by tile) to the points where it
  crosses into the next tile, so it winds; a narrower line of standing water runs in it, with a pool at
  each bend. The marsh's green is its reedy margin.
- **Back marsh, and channels two tiles wide:** a dark wet middle with pools, the marsh's green kept as a
  margin 0.3 tile wide where the land begins, reeds and papyrus on top as before.
- **Wet and dry:** moisture still darkens every class, but the darkest high soil is paler than the driest
  basin beside it (tested: see `ground-layers.test.ts`, "high ground and low ground").

Nothing is added per frame: all of this is in `drawGround`, which the renderer paints once per block and
keeps. `src/render/chunks.ts` did not need changing: its signature already carries a tile's height and
its soil tone, and the three steps of dampness on high ground are a coarser reading of that tone. The
art now reads three tiles around a block instead of two.

## Tones

No entry was added to `palette.ts`. Every new tone is a mix of existing entries, kept in
`ground-tones.ts` (lightness in brackets, 0 black to 255 white):

- Basin, dry to soaked: `siltDry` and `silt` mixed, from `#66503d` (84) to `#31231b` (38). The dry end
  is darker than before, on purpose: it used to be `siltPale`, the tone the bank needed.
- Fall: `#896d52` (114), `#705842` (93), `#584333` (71).
- Crest: `mudbrickLight` and `siltPale` in equal parts, `#ad8c68` (146); damp `#8f7356` (120); soaked
  `#6e5640` (91). Rise: the same with three parts in ten of `sandDark`, `#b7966a` (155).
- Channel bed `#3c4129` (`marshDark` with `silt`), standing water `#2b5951` (`marshDark` with
  `riverDeep`), marsh middle between the two.

## What the pictures show

`node scripts/dev/shot-render.mjs --land` draws three lands (the development mission's valley; a wide
valley with plains of 22 and 16; the test town) in three states (flood standing at 15 cubits; growing
season; dry season), whole and close up on the edge between bank and basin, and with the flood lens at
13 and 16 cubits: `test-results/render/land-<land>-<state>-whole.png`, `-close.png`,
`land-<land>-lens-13.png`, `-16.png`. Looked at in four rounds.

- **Dry season:** the crest is a pale tan strip on both sides of the river, the fall a mid-brown band,
  the basin dark brown with cracks. This is the state that failed before.
- **Growing season:** the basin is near black under the green fields; the bank is unchanged.
- **Flood:** the water covers the basin; crest, fall, rises and the settlement's mound stand dry.
- **Rises** are round hillocks with a skirt, not squares. **Channels** are dark reedy lines from the
  river to the back marsh, with a thread of water. **Back marsh** is dark reed beds at the desert's foot.
- No seam between blocks, no banding: the sheet compares painting whole with painting in blocks of 16, 8
  and 5 tiles and reports no difference.

Cost: as first redrawn, ground and cover took about twice as long per block as before (4.1, 5.9 and
10.3 ms at tile 16, 32 and 64 on the development valley in the dry season). That has been put right; the
strict before and after on the same maps is in "After the critic's review" below. Frame times in the
test scene are unchanged in kind (0.3 to 2.2 ms issued per frame). Not measured on a phone.

## What is still weak

- Where the river meanders, the landward edge of the crest steps tile by tile. The tongues and rounding
  soften it; it is still a staircase at tile 16.
- A field laid against a rise is painted over the rise's skirt and tongues, which cuts that side
  straight. The step is now drawn again on the field's edge (see below), so the side reads as a step,
  but it is still a straight one, and where the rise's corner is rounded a small dark notch is left
  between the field's square corner and the round of the rise.
- A rise is three tiles across with a one-tile skirt: at tile 14 the lit lip and the pebbles are gone and
  it is a pale dot with a darker ring.
- On the flood lens the bank reads only as "not reached"; the lens is the renderer's, not the art's.
- Under the flood the channels and back marsh show as paler green bands in the water. That is the water
  layer over the marsh's tones, left as it was.
- The fall's three tones and the basin's seven change at different moistures, so for a few days in the
  drying season the lowest tile of the fall and the highest of the basin are close in tone. The skirt
  line still separates them.
- The skirt has only two tones (dry, and dark on soaked soil). On damp but not soaked basin in the
  growing season it is the dry tone, a clear pale band; where one basin tile is soaked and the next is
  not, the skirt changes tone at the tile's edge.
- The bands at the foot of high ground follow the tiles' rounded edge, not the tongues, and do not know
  about the corners kept square at the shore (below): there the band stops a little short of the corner.
- Where a channel meets the river its bed still ends in a round cap that reaches a little into the water.
- An empty dry field bed (`BED_DRY`) was not changed with the stubble and is still paler than the basin.

## The copper icon

Decision 7 above kept the "oxhide" ingot. The designer's ruling (`designer-rulings.md`) is that the shape
is known only from a shipwreck of the late fourteenth century BC, so the icon is now a plain rough lump
of copper with a smaller piece beside it, a light on its shoulder and, from 30 pixels, a few slag pits.
It differs from bread and pottery by its colour and its flat-based, uneven outline.

## The test scene and the sheet

- `src/dev/fixture.ts` is built on the generator (`generateLand`, 54 by 64 tiles, seed 91, chosen so
  that the spots the fixture tests pin still hold). Roads, dikes, canals, fields and buildings are laid
  on that land by hand; fields go only in the basin. `Scene` has a `land` (`town`, `dev`, `wide`) and a
  `dry` season; the page reads `?land=` and `?season=`.
- The flood's scratch space is keyed on `map.rev`, so the fixture raises `map.rev` before it asks where
  the water reaches; otherwise dikes laid after generation are ignored.
- `scripts/dev/shot-render.mjs` takes its port as a bare number or `--port` (default 5211), has
  `--land`, and no longer takes the `lens-fertility` picture. The pictures in `docs/media` were not
  regenerated.
- `src/dev/ground-sheet.ts`: the sheet's valley is a short generated one (seed 12) with a rise raised by
  hand; `terrain-low` shows back marsh, a channel, the basin by moisture, the bank and a rise; `soil`
  shows basin, fall, crest and rise at five moistures. `scripts/dev/shot-ground.mjs` was not changed
  and still uses port 5181.

## After the critic's review

A critic looked at the pictures and the code and found six defects (two major). All six were there. What
was changed, in `ground.ts`, `ground-shape.ts`, `ground-tones.ts`, `cover.ts`, `cover-fields.ts` and
`ground-layers.test.ts`:

1. **Flood channels were painted over where they cut through the bank** (major). The skirt and the shade
   at the foot were strokes clipped to "land", and marsh counted as land. Now the skirt lies on basin
   tiles only, and the foot bands and the cast shadow on basin and fall only. A channel keeps its green
   margin, its dark bed and its thread of water all the way to the river. Tested: "a channel through the
   bank" (no skirt, band or shadow has a point inside the marsh tiles or the river; the same tile gets
   them when it is basin).
2. **Painting a block took about twice as long** (major). The time went on three clips with long paths
   and on wide round-joined strokes, not on the script. All of them are gone:
   - `traceBandTile` (`ground-shape.ts`) lays a band of a given depth round an area as filled pieces
     inside each neighbouring tile (strips along sides, pie pieces round outer corners, a ring quarter
     in a corner the area wraps). The caller chooses tile by tile where it lies and in what tone. Skirt,
     foot bands and the marsh's green margin use it.
   - The lit lip is the crest filled whole in the lip's tone and then again in its own tones, each tile
     shifted a little south-east (not shifted towards open water directly beside it).
   - The cast shadow is each high tile's own shape laid east and south, only where basin or fall lies
     there. `castShade` (sand, rock) now lays only the tiles at the layer's edge.
   - A class, or a tone of a class, with no tile in or near the block is skipped.

   Ground and cover per 16 by 16 block, same maps, same machine (headless Chromium, software drawing;
   the three versions painted in turn, eight times each, quickest painting of each block, mean over all
   blocks of the map; milliseconds). "Before" is the art at commit 29efad3, "redrawn" the first redrawn
   land (f3d7bcf), "now" this state.

   | Map and season | Tile | Before | Redrawn | Now | Worst block: before / redrawn / now |
   |---|---|---|---|---|---|
   | development valley, dry | 16 | 1.93 | 3.88 | 2.23 | 2.5 / 7.0 / 3.5 |
   | | 32 | 2.94 | 5.69 | 3.29 | 3.7 / 10.5 / 5.5 |
   | | 64 | 5.89 | 10.16 | 6.19 | 6.9 / 17.1 / 9.1 |
   | development valley, growing | 16 | 2.08 | 3.96 | 2.29 | 2.7 / 7.3 / 3.8 |
   | | 32 | 3.41 | 6.12 | 3.71 | 5.1 / 11.9 / 6.9 |
   | | 64 | 8.76 | 12.85 | 8.85 | 12.5 / 22.4 / 14.5 |
   | wide valley, dry | 16 | 1.83 | 3.71 | 2.10 | 2.3 / 7.2 / 3.0 |
   | | 32 | 2.98 | 5.67 | 3.38 | 4.7 / 10.6 / 5.4 |
   | | 64 | 5.77 | 9.96 | 6.30 | 8.0 / 16.5 / 9.8 |
   | wide valley, growing | 16 | 2.04 | 3.86 | 2.25 | 2.9 / 7.2 / 3.4 |
   | | 32 | 3.44 | 6.04 | 3.78 | 6.4 / 10.6 / 7.0 |
   | | 64 | 9.18 | 13.03 | 9.38 | 18.9 / 22.5 / 20.0 |

   So the redrawn land now costs 1 to 16 per cent more than the old flat one, where it cost 42 to 103
   per cent more. Taking the quickest of eight paintings leaves out the browser's pauses; a mean over
   single paintings is up to about 20 per cent higher, for all three alike. Not measured on a phone.
3. **Pale blocks under the flood.** The skirt was the fall's dry tone whatever the soil. On soil that is
   soaked through (the basin's last tone, which is what the flood stands on) it now has a dark tone of
   its own, two thirds of the way from the soaked fall to the soaked basin (`SKIRT_TONES`). Matching the
   fall's three steps of dampness tile by tile was tried first: it left a visible pale block under the
   water and put tone steps along tile edges in the growing season.
4. **A rise was cut ruler-straight by a field.** `drawFieldSteps` in `cover.ts` runs after the fields:
   on a field tile beside high ground it draws two soft shade strips, a short cast shadow where the high
   ground lies north or west, and the lit lip where it lies south or east. The side is still straight
   (see "What is still weak").
5. **A green wedge at a channel's mouth.** An outer corner of a class with open water on one side and
   lower land on the other now stays square, so the crest runs straight on to the shore
   (`squareCorners` in `ground.ts`; `traceAreaTile` and `traceAreaEdge` take a mask of corners to keep
   square).
6. **Stubble had the bank's tone.** The bed under stubble is now the dry basin's tone with six parts in a
   hundred of `stubble` (`BED_STUBBLE`). Measured on the development valley in the dry season: stubble
   plot (115, 93, 70), bare basin (101, 79, 60), fall (136, 109, 82); it was (145, 121, 86). The pale
   stalks still tell a harvested plot from bare ground. No palette entry was added.

Also found and fixed while testing: the skirt was only painted when a tile of the fall was in or near
the block, so a rise far from the bank could lose it in some blocks. It is now painted whenever fall or
high ground is near.

Checked afterwards: all three lands re-shot in all states and looked at; the sheet's audit (painting
whole against painting in blocks of 16, 8 and 5 tiles, and twice the same) reports no problems.
`chunks.ts` did not need changing: the skirt's tone depends only on the soil tone already in the block's
signature.
