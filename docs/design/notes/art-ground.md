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
