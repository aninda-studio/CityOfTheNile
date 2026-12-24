# Art direction: the whole picture

24 December 2026. The renderer, the ground art and the building art were made separately. These notes
record what was done to make them one picture: what was joined, what was looked at and changed, what
was measured, the pictures for the project page, and what is still weak. They follow
`art-ground.md`, `art-buildings.md` and `render.md`, and close most of the requests those three made
of each other.

## Joined

- `src/art/index.ts` now re-exports the real `drawGround`, `drawGroundCover`, `drawWater`, `drawTree`,
  `treeHeight`, `drawPerson` and `drawBoat`, and `drawIcon` uses the real good and tool icons from
  `icons-goods.ts`. `src/art/fallback.ts` and the stand-in icons at the foot of `icons.ts` are gone.
- The renderer keeps walking figures as pictures, as it keeps trees (`SpriteCache.person`): kind,
  facing, step and look. Each figure has one of eight looks from its source's seed, so farmers carry
  hoes or sickles, porters baskets or yokes, and skin tones vary.
- The ground cache now also watches what the ground art shows of soil: the tone (fertility and
  moisture), the growth step of a crop and whether an empty field is damp enough to sow
  (`cellSignature`, `soilLook` in `chunks.ts`). These change without the map's revision counters
  moving, so every cell is compared again every four game days, all on the same day.
- A date grove's maturity (`timer / 730`) is passed to the art as `progress`, so groves grow.
- `BuildingSprite` has a new optional field, `flooded`. The renderer sets it when water stands on more
  than half of a footprint; it is part of the sprite key (as the top bit, so every older key keeps its
  value). `plot()` then draws wet mud with a pale line of water round it instead of a clean pale plot.
- The barge's shadow is as long as the barge.

## Looked at, and what was changed

Three rounds of pictures at phone size (412 by 915 CSS pixels at device pixel ratio 2, and on its
side), from the far zoom to the near one.

| Question | Finding | Change |
| --- | --- | --- |
| Scale | Walkers were about half as tall again as the people the building art stands in yards, and taller than doors. Trees, homes and great works agree. | Walkers are 0.36 tile tall instead of 0.4 (`PERSON_HEIGHT`); yard people stay at about 0.32. |
| Outline and palette | One hand: dark umber outlines on everything that stands, none on the ground. No change needed. | None. |
| Ground against buildings | Buildings sit on their plots with short shadows to the south-east; trees and figures get the renderer's. In a flood, plots floated on the water like rafts. | The `flooded` look above. |
| Black land, river, flood | **The flood was almost the river's own blue**: a flooded plain read as a river four times as wide. | The flood is now paler, greener and thinner (`PAL.flood`), and deepens towards a lighter blue than the river's (`FLOOD_DEEP`). The river is found at once inside a flooded plain. |
| Wet and dry, fertile and poor, ripe and growing | Field stages read at once (seed dots, green rows, gold, blue flax flowers, pale stubble). Soil tone moves only a step or two between a damp and a dry season; the lenses carry the exact answer. | None in the art. The test scene's soil no longer changes at random from tile to tile, which made the plain look camouflaged; it now varies in broad patches, as it would in play. |
| Sorting and overlap | No fault found: palms over the pasture, ramps on pyramids, figures in front of and behind buildings. | None. |
| Seams at chunk edges | None seen at any zoom; field rows, roads and soil run across. | None. |
| Far zoom (tile 14) | The town, the fields and every great work can be told apart; figures are specks, as intended. | None. |
| Near zoom (tile 96) | Crisp. Soil patches have scalloped edges, in keeping with the rounded shores. | None. |
| Lenses and ghost | All four lenses and the ghost read over the real art. The fertility lens buried the town under a dark wash. | The wash over ground that is not soil is lighter (`NOT_SOIL` in `lens.ts`). |
| Motion | Ripples drifted by fractions of a pixel, which blurred them (and was slow, see below). | Ripples move in whole pixels. |
| Reduced motion | The town and the harvest fields stood empty. | Figures and boats are held still at one moment instead of being removed (see deviations). |

## Speed

Headless Chromium on the development machine (software drawing, no graphics chip), the test scene,
240 frames with moving figures, real art. "Finished" includes the browser carrying the drawing out.
Milliseconds, mean.

| View | Before (real art wired in) | After |
| --- | --- | --- |
| Portrait, whole valley (zoom 0.45) | 8.85 | 6.01 |
| Portrait, town (zoom 1) | 6.22 | 3.65 |
| Portrait, zoomed in (zoom 2.4) | 4.40 | 3.83 |
| Landscape, whole valley | 4.87 | 3.56 |
| Landscape, town | 5.27 | 3.64 |
| Landscape, zoomed in | 3.78 | 3.68 |

The worst 95th percentile is 6.6 ms. What was found:

1. **Ripples moved by part of a pixel.** A repeating pattern moved by a fraction has to be blended
   from its neighbours for every pixel it covers. On the whole-valley view this was about 40% of the
   frame. The drift is now rounded to whole pixels and the rectangles the ripples show through have
   whole-pixel edges.
2. **Figures were drawn stroke by stroke every frame** (about 3 ms for a busy street). They are now
   small kept pictures.

The ripple pattern is still the dearest single thing on the whole-valley view (about 2 ms of 6).
Nothing was measured on a phone.

## The showcase and the pictures

`makeFixture()` is unchanged as the renderer's test scene. `makeFixture({ season, works })` shows the
same valley as a player would see it: `season` is `flood`, `growing` or `harvest` (river height, soil
moisture, the day, and the same blocks of grain and flax at the stage the season brings), and `works`
sets every great work to one share of its building. In these scenes the town is finished and sound,
and a workplace the flood stands in is idle. `dev-render.html` takes them from its address:
`?season=harvest&works=1`, and `&bare=1` hides the read-out and the buttons.

`node scripts/dev/shot-render.mjs --media` writes the pictures to `docs/media/`, each at most 1200
pixels on its long side and under 600 KB (the script makes a picture smaller until it is):

| File | Shows |
| --- | --- |
| `valley-portrait.png` | The whole valley upright, in the growing season |
| `valley-landscape.png` | The valley on its side, under the flood |
| `town-street.png` | A close view of the town's streets at harvest |
| `fields-three-seasons.png` | The same fields under the flood, green and at harvest, side by side |
| `great-work-half-and-finished.png` | The pyramid and the step pyramid half built and finished, side by side |
| `flood-lens.png` | The flood lens at 16 cubits over the valley in the growing season |

The script also takes `--only`, `--size`, `--scene`, `--look` and `--times`; its head lists them.

## Deviations from the design documents

- **Reduced motion keeps the figures, standing still.** Section 6 of the technical design says reduced
  motion "switches off ripples, sways and walking figures". Nothing moves, but the figures and boats
  are still drawn, each held at one moment (`STILL_MS` in `src/render/index.ts`): an empty town reads
  as abandoned. If the stricter reading is wanted, it is one line to restore.
- **`BuildingSprite.flooded`** is an addition to the drawing contract in `src/art/index.ts`; it is
  optional, so nothing else has to change.
- **`Actor.look`** is an optional addition in `src/render/actors.ts`, and `spriteKey` and
  `describeBuilding` take an optional last argument `flooded`.

## Asked of files this work does not own

- `docs/design/notes/render.md`: its "Measured" table and the lines "none under reduced motion",
  "Building pictures are cached ... `flooded` field" and the sprite key description are out of date;
  the figures above replace them.
- `tests/unit/render/`: no test yet covers the figure pictures (`SpriteCache.person` needs a canvas),
  the `flooded` bit of `spriteKey`, the soil part of `cellSignature`, or the season scenes of
  `makeFixture`. Three short tests would guard them.
- The project page (`README.md`) can now show the pictures in `docs/media/`.
- `docs/design/02-technical-design.md`, section 6: say whether reduced motion removes figures or
  holds them still (see above).

## Still weak

- **The flood hides the fields.** Under water the furrows and roads show only as a pale ghost, and the
  flooded plain is one flat tone with a deeper middle; depth is not shown tile by tile.
- **Buildings in a flood.** Only the plot is wet. The water does not climb the walls, and the dock's
  and the ferry's own basins show as blue boxes with dark outlines inside the flood.
- **Docks, ferries, the fishery and the nilometer still do not face the river** (the sprite does not
  say on which side the water lies; request 1 of `art-buildings.md` stands).
- **Smoke and pennants stand still**, because building pictures are kept and drawn at time 0.
- **Damp and dry soil differ by only a step or two of tone**; without the water lens a player cannot
  tell at a glance which fallow ground is ready to sow, though field tiles show it clearly.
- **The high desert is paler than the low desert and nearly flat**; cliffs show only where rock meets
  sand to the south. The valley's edge does not yet rise like a wall.
- **Roads on sand** are told from the sand only by their edge lines.
- **At the far zoom figures are specks**, and the ripples step eight to fifteen times a second rather
  than glide.
- **Walkers are still a little larger than the people in yards** (0.36 against about 0.32 tile).
- **The fertility and reach lenses are blocky**: honest tile squares over rounded ground.
- **Speed was measured on a desktop processor only.** The kept pictures use up to about 92 MB.
