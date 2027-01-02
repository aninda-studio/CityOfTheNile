# The new pictures: decisions and contracts

25 December 2026. The project's owner asked for better graphics, made with Blender, and then set the
standard in these words: "make sure that all graphics look realistic, authentic as well accurate and verify
everything with credible & authentic sources only". Until now everything on the map was drawn by code as
flat shapes with dark outlines. From now on, what stands on the map is modelled in Blender and photographed
(see `art/README.md`), and the land and the water are painted by the graphics chip. This note holds the
designer's decisions and the contracts between the parts of the work.

## Decisions

0. **Evidence before models.** Nothing is modelled before its evidence sheet in `docs/research/visual/` has
   been written from sources that count (museums, universities, excavation teams, peer-reviewed work,
   official bodies; no Wikipedia, blogs or travel sites) and has been checked by a second reader who opened
   the sources again. What nobody knows is marked as a guess there and stays plain in the picture. Where one
   form would be plainly wrong for some missions, the building gets an early and a late form (a mission's
   `drawAs` table chooses; missions 2 to 7 take theirs from `src/content/missions/forms.ts`, mission 1 has
   its own beside its words). A valley for free building has no date and shows every building's own picture.
1. **Realistic.** The map should look like the real place photographed from the air on a clear afternoon:
   natural colours, worn hand-made surfaces, real plants, true proportions, light worked out by the laws of
   light. No outlines, no glow, no toy shapes, no candy colours. The sun stands in the west-south-west, 46
   degrees high (an afternoon of spring or autumn in Egypt), so a thing one tile high throws a shadow 0.81
   tile to the right and 0.53 tile up the screen. Land, figures, trees and boats follow this light.
   A third of the light on level ground (0.35) comes from the sky, as it was measured at Cairo from 1992 to
   2003 (S. M. Robaa, International Journal of Climatology, 2006, https://doi.org/10.1002/joc.1349, abstract
   read). Until 31 December 2026 it was less, and whatever stood in the shade of a wall turned black. How dark
   the shadows on the ground are is decided by the game, not by the pictures.
2. **Angle.** The ground is seen from straight above, so every tile stays square and no rule, footprint or
   touch target changes. Heights go up the screen by **0.78** of their measure: a thing one tile high rises
   0.78 tile (`LIFT` in `art/blender/nile/stage.py`). That is a camera looking down at 52 degrees. The old
   drawings used the full measure, which makes round things look stretched in a true picture; three angles
   were tried side by side on 25 December 2026. Smoke, river banks and anything else that has a height use
   the same 0.78.
3. **Order of drawing**: land and water; then all shadows on the ground, as one layer, so that shadows that
   overlap do not add up; then everything that stands, from the back of the map to the front; then smoke;
   lenses, marks and effects as before, on top.
4. **Buildings have no floor of their own.** The land paints trodden earth under every footprint and joins
   it to the roads, with soft uneven edges.
5. **The flood is the heart of the game and must look it.** Water creeps over the land from day to day
   instead of jumping from tile to tile, goes round what stands dry, darkens the ground it leaves, and
   turns brown with silt in the season of the flood. Buildings and people in it stand in it.
6. **Fallback.** Where a telephone cannot give the graphics chip to a page (WebGL 2), the land is painted
   by the old code. The old drawing of a building stands in only for a picture that does not exist or could
   not be fetched, never for one that is on its way: a cartoon that turns into a photograph after some seconds
   looks worse than an empty plot. (A line on which nothing comes any more is another matter: see "On a slow line".) While a picture is on its way its place is empty, or what stood there before
   stays; then the picture rises on it within a third of a second (at once with reduced motion). A veil lies over
   the map until the pictures of what it shows are there, 3 seconds at most, and 10 on the title. (Changed on
   25 December 2026: before, the title opened with old drawings, because it never waited.)
7. **Budget.** Pictures at most 20 MB in all, the Android package under 25 MB (before: 3 MB). A mission loads only
   what it can show. The game must stay offline and ask for no permission. This changes section 9 of the
   technical design. (28 December 2026: the scripts were to stay under 1.5 MB, which was the whole game before PixiJS,
   the life of the town and the lists of 1,800 pictures. They now weigh 2.3 MB, 0.7 MB as they come over the line, and may
   weigh 2.5. `npm run build` weighs every build and refuses one that is too heavy.) The picture of a building site is
   seen for some weeks of the calendar only and is packed more tightly than the others (70 instead of 76 in `bake.py`).
8. **Still honest.** What the pictures show follows the research notes; guesses are owned up to in the
   notes as before.
9. **Scale.** A person 1.65 m tall is 0.36 tile, so a tile is about 4.6 m, and homes and workshops keep that
   scale. Great works are shown much smaller than life beside people, in their true proportions: a map of a
   whole town cannot hold a pyramid 230 m wide. The notes and the "About" page say so.

## The list of pictures: `src/art/pictures.json`

Written by `art/blender/bake.py`, never by hand. One entry for each drawing (a building's id, or the name
of a stand-in such as `storePit`):

```
"dock": { "w":3, "h":2, "ppt":128, "small":40, "variants":1, "levels":[], "facings":["w","e","n","s"], "steps":[],
          "looks": { "w": {...}, "e": {...} } }
```

- `ppt`: picture pixels for one tile. `small`: the same for the small sheets (shadows, strips under flood water, heights).
- The name of a look is made of the parts the drawing has, in this order: `l<rank>`, `v<variant>` (only if
  `variants` > 1), the side the water lies on (`w`, `e`, `n`, `s`), `s<index of the step, two digits>`.
  Examples: `l3v1`, `v0`, `e`, `s07`, and the empty name for a drawing with a single look.
- `levels`: ranks of a home. `steps`: for the date grove, growth from 0 to 1; for a great work, stages
  finished plus the share of the present one (`riseOf(...).at` in `src/art/buildings/works-kit.ts`). Show
  the last step that is not above the present value.

One look:

```
{ "b": { "idle":[x,y,w,h], "work":[…], "hurt":[…], "site0":[…] … "site3":[…] },
  "low":  { "shade-idle":[sx,sy,x,y,w,h] },
  "low2": { "shade-hurt":[…], "flood-hurt":[…], "shade-site0":[…] … },
  "front": { "idle":[sx,sy,x,y,w,h], "site0":[…] … },
  "smoke": [[x,y,z,size], …],
  "v": "8 letters that change when the pictures change" }
```

- Files lie in `public/art/b/`. With `F` = drawing name, then `-` and the look's name if it has one:
  `F.webp` (idle), `F-work.webp`, `F-hurt.webp`, `F-site0.webp` … `F-site3.webp`, `F-low.webp`, `F-low2.webp`, `F-front.webp`.
  Ask for them with `?v=<v>` so that a new picture is never taken for an old one.
- `b`: where the picture's top left corner lies, in picture pixels from the footprint's north-west corner
  (negative above and to the left), and its size. The picture holds nothing else.
- **work** is laid over **idle**: it holds only what changes when the place is busy. The others stand alone.
- `low`, `low2`, `front`: one sheet of small pictures each: `sx, sy` is the place on the sheet, then as above but at
  `small` pixels a tile. `shade-…` is the shadow on the ground (dark brown, transparent where light); the busy look throws the shadow of
  the idle one. The `-front` sheet says how far south each point stands, and so what goes under in the flood: "What stands in the
  flood", below. A damaged look has no front sheet: `flood-hurt` marks the lowest strip of its picture, which goes under instead.
- **The shadow sheet also says how light it is on a mat** (31 December 2026). The living ask it how much of the sun they get where they stand. Under a mat, a paved
  floor or a low step the ground is always dark, so until then whoever knelt on a mat in the sun was drawn as if in deep shade, and a sack on it too. Under everything
  lower than .3 tile the sheet now holds the light that falls on its top: 0 in the sun, 188 of 255 where only the sky lights it. `art/blender/nile/underfoot.py` works
  that out from the sheet of heights, by looking from each point towards the sun; nothing changes that a player sees of the shadow itself, because the picture lies over it.
  Of 1,692 places of people in finished buildings 324 had neither sun nor sky before and 52 have none now, nearly all of them behind walls. The shadows of the living
  still fall on the land only: none is seen on a mat, a paved floor or a ship's deck.
- **Nothing lies on these sheets that the game does not ask for** (30 December 2026). A shadow of the busy look, which was that of the idle one in 375 of
  376 looks, and strips for what has a front sheet were left out: 1.55 MB of 4.18. The finished sheets were packed anew, without a new photograph.
  `picture-looks.test.ts` asks for exactly these cells.
- A look without `work`, `hurt` or `site…` has none: show `idle`. Building sites exist for the first rank
  and the first step only. Great works have neither `hurt` nor `site…`: their steps are their sites; show
  damage by laying mud colour through the strip at their foot, `flood-idle`, which only drawings with steps have.
- `smoke`: where smoke rises while the place is busy, in tiles from the footprint's corner, `z` upwards (on the
  screen: `0.78 z` above the point).

Which drawing, which look:

- The **side of the water** (`facings`) is the side of the footprint with the most river or canal tiles
  against it, west before east before south before north when equal.
- The **quarry** has two variants: 0 limestone, 1 granite, chosen by the rock it stands on.
- Everything else takes `building.variant % variants`. The variant is chosen when the building is founded (`lookApart` in
  `src/core/state.ts`): a look that its neighbours of the same kind do not have. What stands keeps its look for good. The table of
  looks there has to agree with the photographs; `tests/unit/core/looks.test.ts` holds the two together.

## Buildings in the form of their age

Three thousand years lie between mission 1 and mission 8. Where one picture would be plainly wrong in part of
them, the building has a form for each age. `src/content/missions/forms.ts` names them by mission (mission 1
has a table of its own in `m1-village.ts`); the rules,
the footprint and the words of the build bar stay the building's own. What was seen in which age stands under
"When" in the entry of the evidence sheet.

| Building | Forms in the game | Still missing |
|---|---|---|
| town centre | `meetingGround` m1, `townCentrePosts` m2, `townCentreEarly` m3 to m5, own m6 to m8 | |
| shrine, temple, cemetery, mastaba | `shrineEarly` m2 and m3, `templeEarly` m4 to m7, `cemeteryEarly` m2, `mastabaStone` m5 | a white chapel in m7; a plain plastered bench with two niches for m4 |
| granary | `storePit` m1, `granaryEarly` m2, `granaryRooms` m3, own m4 to m8 | m6 to m8: hatch halfway up, a stair to a walk behind the bins; the square block with four pointed corners is right for m6 and m7 only |
| brewery and bakery | `bakeryVats` m2, `bakeryBank` m3, own m4 to m8 | m7 and m8: a closed ochre house with an open middle, drum ovens, long thin bread cones |
| potter | `potterEarly` m2 to m5, own m6 to m8 | |
| fishery | `fishingPlace` m1, own m2 to m8 | the sloping board for splitting fish of m7 and m8 |
| storehouse | `storehousePits` m2, `storehouseRooms` m3, own (three vaults) m4 to m8 | |
| coppersmith | `coppersmithEarly` m3 to m6, own m7 and m8 | m8: bellows trodden with the feet, a row of clay funnels on a big mould |
| cattle yard | own | m1 and m2: the mat fence without shade roof and foot ropes; m3 to m6 and m8: an oval pen of mud brick, chest-high; m7: plain ochre walls with one low door |
| homes | five ranks, own | ranks 2 and 3 in m2: posts, reeds and mud, a rounded roof, one door in the short wall; rank 3 in m3: brick rooms round a court; rank 5 in m4 to m7: no wind scoops, square store rooms, a court with columned shade |
| woodcutter, brickyard, date grove | own | m1 and m2: flint axe, no planks; m2: a few lumpy bricks shaped by hand; m3 to m6: a clump of palms, no planted grove |

**To add one:** a model in `art/blender/models/ages.py` on the footprint of the building; its pictures (`bake.py
bake NAME`, then `listing.py tidy` and `npm run format`); its floors (`floors.py make NAME`); its name in
`forms.ts` and in the test "draws a building only as something that has been photographed"; sentences in
`life.en.ts` (`life.doing.work.NAME.act`) where the usual one for a movement does not fit. All forms together
have to stay under the limit for pictures.

**What a fresh reader found in the eight oldest workshops and stores** (31 December 2026, fifteen remarks, four of them
serious), and what follows from it for every form to come:

- **What tells the age has to be seen.** The smith's lidded crucible is 12 cm wide, three points on a telephone: nobody saw it. It is
  drawn 2.1 times its size, the only thing in these yards that is, and the history card gives the true width. The pictures of a
  place where work goes by turns ask for more places than there are hands: in time all of it is done (`living-town.md`).
- **A store stands in numbers, so it has two looks** (`variants=2`): another plan of rooms, other pits, another way in. Two looks
  that differ only in what lies about are one look.
- **A building site shows what was built.** A round bin begins as a ring of single bricks and grows as an open drum, a doorway is a gap
  until its lintel lies, and nothing that only work leaves behind, such as ash, lies there yet (`states.py`, `parts.py`).
- **What is not walled with brick gets no bricks, clay or scaffold.** Such a model says itself what lies about while the place is made
  (`site='own'`): baskets of mud beside a well, reeds and poles at a ferry, stakes at a dock, trees that still stand where woodcutters will
  work; and a quarry is a whole hill at first, into which the cut is driven from its foot. People bring the same things there
  (`WITHOUT_WALLS` in `src/life/handwork.ts`).
- **Damage shows how it was built.** A wall breaks along its bricks. Behind the break the roof of the room has come down: a hole with a
  ragged edge, its beams still hanging from one wall, on the floor the mud of the roof and whatever stood on it. A vault has no beams
  (`stage.mass(vault=…)`). Under an upper storey, and where two rooms prop each other up, nothing falls.
- **What lies flat is not cut out.** Trodden earth, ash, stains and washed-down mud thin out to nothing. They are joined into an object of
  their own that throws no shadow (`_join` in `stage.py`): the dirt that a material gathers in its corners had taken their clear
  edges for a wall, so that straight lines showed wherever one such sheet lay over another.
- **Goods are known by their shape.** Cloth and hides lie folded on one another in flat packs: the folds show in the sides, the cords cut in
  (a bale that bulges between two cords reads as a barrel). Dates are a heap of small dark fruit, grain poured out lies as a cone of thirty
  degrees and never as a ball, ears lie in sheaves, tall jars lie side by side with their necks one way, and pots that stand show the
  dark of their mouths, because without it they read as eggs.
- **What stands at a wall stands in its light.** The light of the pictures comes from the west, so a bin whose foot lies in the shadow of the west wall is lost in
  the dark. In the granary of mission 3 they stand a step away from it.
- **A yard without walls breaks too.** The water lays a stretch of its fence flat and snaps the posts, a bin of mud slumps open and the grain
  runs out of it, and raw pots are clay again.
- **Work moves on.** Along a bank of vats some are heated, some cool under a cover, some are empty and some are being mended; the stoke
  holes stand at uneven distances, and only the heated ones glow.

## What moves, and what grows

**Changed on 25 December 2026. There are no sheets of small figures any more, and no `atlases.json`.**

- **People, beasts, boats and the loads they carry are living bodies in three dimensions**, drawn by a layer of their own: Contracts 2, 3 and 4 of
  `living-town.md`. Their bodies are in `src/art/live.json` and `public/art/live/`, their layer in `src/render/live/`, their lives in `src/life/`, and
  `src/render/scene/living.ts` joins them to the scene: after what stands and before the smoke, their shadows in the shadow layer. The beasts and birds,
  the people of every rank and ten boats are all there. The old flat figures and boats are only left where there is no WebGL 2.
- **One wind** (`gust` in `src/life/weather.ts`) moves trees, reeds, smoke and pennants together, gusts travelling from north to south.
- **What grows** is chosen in `src/render/scenery.ts`: the kind of a tree follows from the land as it was made and from a fixed scatter of the tiles, so that it
  is the same tree every time the town is opened. `src/render/scene/growth.ts` shows it and lets it sway.
- **The fields are worked plot after plot** (`src/core/plots.ts`): narrow strips in blocks of about 11 by 11 tiles, small uneven patches in the two oldest
  villages. The painter of the land draws an earth bank round each. The work goes from north to south with a ragged front, so that neighbours
  differ and yet one part of the land is done before the next. Two other orders were tried in 18 whole games each and given up: by pure chance
  the ways to the stores grew so long in mid-harvest that 6 to 9% less grain came in and mission 8 took a year longer; the plots near a store
  first meant that what was sown first was not ripe where the reapers began, and three times as much grain spoilt in the field.
- **What a field looks like** follows `docs/research/visual/land-plants.md`, "fields" and "flax" (second-checked): seed strewn by hand, so an even
  carpet and no rows; mud that is scratched and trodden, not turned into furrows; grain as high as a man's shoulder, which hides the bank behind
  it, shows its side towards the south and throws a shadow; thigh-high stubble that thins out in patches over about 85 days until the ground lies
  bare and cracked; flax blue for a fifth of its time only, brown-headed when it is ripe, and bare dark earth with a few forgotten stalks after it, because it is pulled up with its
  roots. Neighbouring plots differ in tone. Young corn comes up everywhere at once, first as a green haze over the mud and then as a stand; until 29 December 2026 it came in round spots.
- **No corn is green in the flood.** The rules let a field be sown from a certain day on: grain from 23 September, flax from 23 October (`missions.md`, 14). Before, every field that was dry and damp enough took seed on any day,
  and the picture showed fresh green beside the highest water.
- **No edge of a field shows the tiles.** The outlines of the plots bend with the land by up to half a tile and turn their corners in a curve, because neither a
  plough nor a hoe goes into a corner. Between plots runs a ridge a hand or two wide that serves as the path, green while the ground is damp and the colour of straw
  later; the two oldest villages leave a strip of wild ground there instead, and the tops of a crop lean over it as they lean over a ridge. No ridge parts grain from flax within a plot. What only ripens or dries sooner changes over in broad
  tongues; where men have reaped or sown there is one front, nearly straight. Bare ground dries from its high places on, whatever tile they lie in.
- **Whoever goes into a field stands in it up to the thighs** and throws the shadow on the ears (`src/render/land/corn.ts`; `life-engine.md`). Until 29 December 2026 reapers walked on top of the grain like men on a carpet.
- **Trees and plants are pictures like those of buildings**, in `src/art/pictures.json`, made from `art/blender/models/trees.py`: names `tree-<kind>` and
  `plant-<kind>` (`tree-palm`, `tree-palmgroup`, `tree-sycamore`, `tree-acacia`, `tree-thorn`, `tree-tamarisk`, `tree-hillock`, `tree-willow`, `tree-persea`, `tree-dom`, `tree-dead`; `plant-papyrus`, `plant-reed`,
  `plant-lotus`, `plant-grass`, `plant-scrub`, `plant-stones`), footprint 1x1 (the palm group 2x2), several variants, no building sites, no damage, each with its shadow. The
  scene picks the variant by a fixed scatter of the tile, moves the foot a little off the middle of the tile, mirrors none (the light has a side), and sways them by a slight shear about the foot, taller ones slower,
  each a little out of step with its neighbour but in the same gust; still with reduced motion.
- **The river's banks have trees** (28 December 2026; a reviewer had found them bare). The sheet speaks of "a dark band on top of the bank" and of almost no trees in the fields. So a loose row stands on the first
  two tiles from the water, on each bank by itself: of its stretches of nine rows some have a tree in most rows, some a few, some hardly any, and in the two oldest villages, before people cleared it, the row is closer and single
  trees stand on the open plain. How many is a guess. They are scenery and belong to the town's fabric (`growWild` in `src/life/fabric.ts`), not to the map: the maps, saved games and the woodcutter's rules stay as they
  were, and the woodcutter's card says that single trees are not enough for him. A tree gives way at once to a building, a road, a ditch, a plan or a field, and none stands before a door, just south of a house or in a way
  down to the water. The living find shade and boughs there.
- **A tamarisk on bare sand** mostly stands on the hillock of sand that it has caught (`tree-hillock`), round towards the north wind and with a low tongue behind it. The drift grows thinner on every side
  (`faded(…, gently=True)`), so that no line parts it from the painted ground. Before, a cushion of yellow sand with a cut edge belonged to one look of the tamarisk and would have stood on black land too.
- **Standing plants** along marsh and banks, on fallow land and at the desert's edge by a fixed rule from the tile (ground, distance to water, crop state), few enough to stay fast, none at far zoom.
  Reeds only in the beds of the swamps: "both stand in dense beds at the edge of still water" (`land-plants.md`). Until 29 December 2026 single clumps stood on the dry banks of canals too and looked like cut-out squares of stalks;
  there halfa grass grows now, as the sheet has it for "banks of ditches, field edges, waste ground".
- **A clump of reeds is a wall of upright stems** on a dark foot of last year's leaves and litter, its leaves rise off the stems and its plumes hang to one side (29 December 2026). The first ones hung over
  on all sides like a weeping willow, and a fresh reader took them for that.
- **Water lilies flower from the middle of August until October or November**, each patch from its own day on (`blooms` in `reedbeds.ts`); after that only the leaves lie there. So there are two pictures of each patch, leaf for leaf the same, one with flowers and one without.
  The sheet says that the white kind flowers from summer to autumn (`land-plants.md`); the days are a guess.
- **The town's fabric** (`fab-<kind>`, Contract 5 of `living-town.md`) is drawn like buildings, in the same order from back to front.

## The engine: PixiJS

The owner asked for a proper game engine. Unity needs a person's sign-in on the build machines, and both
Unity and Godot would mean writing the rules, the screens and their tests again. **PixiJS** (MIT licence, no
account) is made for pictures like ours, runs inside the page the game already is, and draws with the
graphics chip. It is used for the map and for nothing else.

- Version pinned exactly (`pixi.js` 8.24.0). Tried on 25 December 2026 under the game's own security rule:
  works with `import 'pixi.js/unsafe-eval'` (which does **without** making code from text; the rule in
  `index.html` is never loosened), about 105 KB when compressed.
- **No list of constants in a shader** (`const float X[3] = float[](…)`), and none that is worked out as one: the software renderer of the
  Android emulator (an old SwiftShader) lays it over the shader's own numbers and says nothing. The land was black there for two days while every
  number, asked back, was right. A list becomes a `vec2` for each entry (`groundConstants`) or a picture; a test reads all shader texts for it.
  Such faults can be looked for without an emulator: `libEGL.so` and `libGLESv2.so` from the folder `lib64/gles_swiftshader` of Google's emulator package run
  under Chromium (`--use-gl=angle --use-angle=gles-egl`, their folder in `LD_LIBRARY_PATH`). That renderer needs 25 to 35 seconds to learn the land's
  shader before it paints the first picture; phones do not use it.
- `WebGLRenderer` only (WebGL 2; our shaders are GLSL ES 3.00). No ticker, no `Application`, no `Assets`, no
  workers, no text, no events: the game has its own loop, loader and touch handling. `manageImports: false`,
  and only the extensions that are used are imported.
- **Two canvases.** `createRenderer(canvas)` keeps its signature. It puts a canvas of its own (`map-scene`,
  hidden from screen readers) just below the one it is given. The scene canvas shows everything that has a
  place in the world. The given 2D canvas stays on top, clear where nothing is drawn, for lenses, the
  selection, the ghost, marks and effects.
- **The scene**, back to front: `land` (its own package, below), `shadows` (all shadows drawn opaque into one
  picture at half size, then laid down once at about half strength, so that overlaps do not add up),
  `standing` (buildings, trees, plants, people, boats: one container sorted by the line on which each thing
  stands), `smoke`.
- **Pictures are drawn from their full size** with mipmaps (smaller copies made by the chip), so zooming is
  smooth and nothing is painted again when the zoom changes. Pictures of one kind share texture sheets where
  that saves drawing calls.
- **Painted on demand**: only when the view, the map or something that moves has changed; moving water and
  leaves at about 30 pictures a second; nothing while the game is in the background. How often and how finely: "The pace", below.
- **Fallback.** No WebGL 2, or the chip lost and not given back: the old 2D painting takes over, whole. It is
  also what lies under the veil until the engine is ready.

The land's side of the contract (`src/render/land/index.ts`):

```ts
// Device pixels. `share`: how many of the points across that the screen could show the canvas has, 1 or less.
export interface LandView { left: number; top: number; tile: number; width: number; height: number; share?: number }
export interface LandInput {
  state: GameState; ctx: SimContext; view: LandView;
  timeMs: number; dayFraction: number; reducedMotion: boolean;
}
export interface Land {
  readonly node: Container;              // put at the bottom of the scene, in device pixels of the screen
  update(input: LandInput): boolean;     // true when the scene has to be painted again
  prepare(): Promise<void>;              // kept when the pictures of the ground have been read
  readonly settled: boolean;             // false while the next picture will look different
  destroy(): void;
}
export function createLand(renderer: WebGLRenderer): Land;
```

## The pace

A browser takes every order for a picture at once and hands them to the graphics chip one after the other. Whoever orders more than the chip can paint
does not see it: the pictures wait in a row, and with them every touch, because a page is only shown when what was ordered before is done. A chip needs
a few milliseconds and never has a row. A computer without one (GitHub's machines, most cloud machines, some old desktops) draws with its processor, and
there the first version of this scene had hundreds of pictures waiting. The rules since 28 December 2026:

- **No picture is ordered while the chip still works on the last** (`src/render/scene/pace.ts`). It is asked with a fence, without waiting for it. After a
  picture that took long the chip rests for twice as long, at most a second and a half, so that the page can answer. Only what the player's own hand moves, and an
  empty canvas, go ahead of that; a chip that is quick may then have two on their way.
- **A chip that never says that it is done** would hold the map still for ever. The first time, eight seconds are waited, and from then on nobody asks it any more; a chip that has
  answered before gets three such waits. Time in which the page itself was held up does not count: only a chip that has been asked ten times in vain is given up.
- **A photograph that arrives, or a new day, asks for no picture of its own.** It is seen in the next one. While a town's 250 photographs came in, each of them had been
  answered with a whole new picture of the map.
- **A device without a chip is known before the first whole picture**: a patch of 256 by 256 points of the land is painted up to three times, and only when every one is far
  too slow is the device called slow (`src/render/device.ts`), for as long as the program runs. Its canvas then has one point for each point of the page and not two, which is a quarter
  of the work; smoothed edges of the living bodies are left out from the start. On a telephone's screen the map is softer there, and nothing else is different.
- **The crowd is thinned only when it is the crowd that takes the time** (`src/render/live/quality.ts`): in pictures with fewer figures than the smaller crowd would show, nobody is sent away.
- **Work that is spread over the frames is spread by the clock** (`stepsIn` in `src/render/land/pace.ts`): one step with each frame where frames are short, as many as would have had their turn where a frame
  takes long. So the twenty pictures of the ground, and the eight bands of a day. One with each picture meant that a machine with one picture a second painted the whole land twenty times over.

Measured with the browser held to two fifths of one processor core, which is what one of two tests at a time gets on GitHub: all pictures of the development town stood there after 71 seconds before and 18 after,
for 28 and 7 seconds of processor time. `scripts/dev/like-github.sh` holds a command to such a share.

## On a slow line, on a dead one, and on none

In a browser every picture comes over the player's own line. The rules since the code review of 28 December 2026:

- **A request on which nothing comes is given up and asked for again.** One place fetches all pictures, grounds, bodies and voices (`src/art/bring.ts`), and the service worker listens by the same
  rule to what it fetches itself. It is the line that is judged and not the request: only when nothing has come for anybody for twenty seconds is whatever still waits given up. On a slow line a
  request may stand in the browser's own queue for longer than that while others are served. Before, six requests that hung were enough for a town without buildings.
- **After fifteen seconds without any picture the old drawings stand in** (`SILENT_MS` in `src/render/pictures.ts`). A photograph that comes after all takes its place.
- **Those who live in the town wait at most ten seconds for the ground** (`LAND_FIRST_MS` in `src/render/scene/index.ts`). Without its pictures the ground lies there in its plain tones.
- **Whoever cannot be drawn yet is not there for the player either**: nobody is tapped, described or heard before the file with the bodies has come (`drawable` in `src/life/types.ts`).
- **What is kept first for playing without the internet** (`scripts/make-service-worker.mjs`, `keepSome` in `sw.js`): what this player's town has already shown; then the ground and the bodies, the finished
  buildings, trees and plants, the voices; last the building sites, the damaged buildings, and what nothing in the game names yet. After a first visit of 45 seconds on a fast line that was all of the ground and
  the bodies and 683 of 1,197 finished pictures; before, it was the first 400 names of the alphabet and no ground. When a file does not come, the page asks again after a minute, five times at most in one visit.
- **Before a version is set up, only what the page names has to arrive**: 13 files, before 75, 62 of which nothing used.
- **After an update** a browser may still hold files of the version before (GitHub Pages lets it do so for ten minutes). The worker knows every file by its mark and then asks the website itself.

## The land: `src/render/land/`

A PixiJS `Mesh` that covers the screen, with a shader of our own (GLSL ES 3.00), painted into a
`RenderTexture` first where the device is too slow for full resolution (0.75, then 0.5).

- **The land is painted into a kept picture** and only what has changed is painted again (`src/render/land/ring.ts`): what changed at
  one stroke (a field reaped, a road laid) whole and first, the slow change of a day in eight bands, one a frame or more where frames are long, which go round and round.
  They must not begin again at the top with every new day: when days pass faster than eight frames, the lower rows would never have
  their turn and lie months behind the calendar.
- **What the map gives** goes into small data textures, rebuilt only when `map.rev`, `map.cropRev`,
  `map.waterRev` or the day changes: soft weights of marsh, black land, sand and rock; height; moisture;
  water today and water the day before, so that the shader can move from one to the other in about a second.
- **Roads, canals, dikes and yards under buildings** are distances (`lines.ts`): for eight by eight points a tile, how far it is to the middle of the
  nearest of each. The shader makes their shapes, ragged edges and relief from these numbers, sharp at every zoom.
- **A way is trodden, not laid** (`docs/research/life/engineering.md`, 5): 1.5 to 2 m wide within a tile of 4.6 m, winding, dark on wet ground and pale on dry, with worn patches
  beside it; in the two oldest villages a footpath of a metre. In the desert it is paler than the sand, because the dark pebbles are swept aside, and lies between two broken
  lines of stones; single stones stand on both sides. Where a road crosses a river arm that has fallen dry, the arm's cracked mud lies under it and no water. Where it goes on beyond a canal, it crosses on earth and bundles of stalks (`crossing.ts`); the rules know nothing of that, but whoever walks does (`src/life/land.ts`).
- **Canals and dikes are dug by hand**: no two edges alike, heaps of dug earth here and there and not in a row, grass at the foot, mud in the bed. Beside a dike lie the
  shallow hollows from which its earth was taken, and its top is a trodden line. Ends run out into the ground. Dikes that touch only at a corner are one bank, because by the rules
  they hold the water. There is no plug of earth at the mouth of a canal, though the evidence has one: by the rules the water in it always follows the river.
- **Natural rises are long low backs.** The rules have boxes of three by three tiles; away from the river's own bank the heights run into one another over several tiles (`form.ts`).
- **The desert** (`desert.ts`) is gravel for the most part, with sand in hollows. The rules have two bands with nearly straight edges. The picture bends the edge towards the fields by up to 0.85 tile, lets
  it run over the last furrows, and blows thin sand over the black land on the west side only: a few patches, and at missions 6 and 7 long low tongues that lie over the western fields. (Whoever works there is still hidden by the corn that the sand has covered: rare, and left so.) The rock behind it stands in steps: broken stone, a wall, a
  ledge, a second wall, a slope to the flat top. Every twenty to thirty tiles a dry valley comes down through it and spreads its gravel at the edge of the fields. The stone has the tone of its place: brown
  sandstone in mission 2, light yellow in 1, 3 and 4, grey with a touch of brown at Giza, light brown at Thebes. For missions 6 and 7 no description was found; 6 has the tone of Thebes and 7 that of the north [guess].
- **Materials** are seamless textures of 4 by 4 tiles made in Blender (`art/blender/ground.py` into
  `public/art/land/`): sand, gravel, cracked black earth, wet silt, meadow, trodden earth, sown soil, the
  growth of grain and of flax, stubble, reed marsh, limestone, granite, and water ripples. The plates of the cracked
  earth are 0.3 to 0.5 m wide: a fine grain, never drawn lines. The cracks are hairs when the water has just gone and open
  with the summer until a hand fits in (`bakedOf` in `tide.ts`). Sand has ripples a hand or two apart, gravel pebbles up to a hand, dark
  flint and white quartz among them. Limestone that nobody has broken is worn, half under sand and no paler than the hills:
  only a fresh face is white. Each ground is read at two places of its picture that change over with the noise, so that no repeat shows.
- **The last rows of every ground picture are mended when it is read** (`mendSeam` in `grounds.ts`). In the files the colours stand above the heights, and the packing lets a bluish tint of the heights run up into them; it showed as a straight line at every fourth tile.
- **Relief**: one height field (land, dikes up, canals down, the edge of the high desert as a cliff, and the
  fine relief of the textures) gives light and shade and short cast shadows from the same sun.
- **Water**: colour by depth, moving ripples, glints, thin foam. Reduced motion holds it still. The river is red-brown from
  July until October and clears slowly; it is clear from the middle of February on, and green for a good two weeks in June before the brown water
  comes all at once (`docs/research/visual/land-plants.md`, "river, banks and flood").
- **The waves of the river are two patterns, each at one speed**, laid over each other: a slow one that weighs more near the banks and a quick one that weighs more in the middle. One pattern that went faster in the middle was pulled out of shape a little more with every
  second, and after a minute and a half of play the banks were lined with streaks. All pictures that anybody had looked at were taken in the first seconds. In a shader `uTime` may now only be multiplied by numbers (`shader-texts.test.ts`), and a picture of water
  is also to be taken after some minutes.
- **The flood's edge is soft.** The floor over which the water spreads slopes evenly from the middle of one tile to that of the next, and the ground
  strays from it by up to half a cubit, so the water goes in tongues and leaves pools. Clods and tufts go under almost at once. Above the edge the ground is
  dark with wet, and a film of water throws the sky back. **Far from the river the flood stands still**: its silt sinks, the wind has little hold on it,
  and it lies there paler and smoother than the river, which stays brown and ruffled. Its water is as thick as the river's: from a hand's breadth on hardly anything shines through, no plot, no ridge and no road, and the towns lie in one closed brown sheet.
- **At a steep bank the water's line is as sharp as the picture allows**: it ends within one point, and both water and bank are seen in that point. Thin froth and chaff lie only along
  the flood's own edge, where the ground is flat. Until 29 December 2026 they also lay over the pools that the flood leaves in the swamps and made pale patches of them with hard edges.
  Tried and given up: telling from the slope of the depth how far off the edge is. The chip knows that slope only for blocks of two by two points, and the froth became rows of dots.
- **A canal fills from its bed upwards** (29 December 2026). By the rules it is dug six cubits deep; the picture cuts it 2.6 cubits deep. So its water climbs less there than in truth: it
  comes into the bed when the river does, stands at the lip when the flood reaches the land beside it, and leaves its last puddles on the mud when the river falls. The hollows beside a
  dike are no canals, also where one lies next to them: before, canal water stood in them as a pale strip along the foot of the dike.
- **Between ditches and dikes the ground is as high as the land they were made in** (`sillsBeside` in `tide.ts`). Where several lie side by side no open tile is near to tell the water how
  high it has to come, and a corner of ground stayed dry in the deepest flood.
- **The river's bed** (`river.ts`). The rules know a river of one width with two equal banks. The picture lets it cut the outer side of each bend, where the bank stands steep and dark
  with deep water before it, and lay pale sand on the inner side, a flat shelf of one to two tiles that comes out as the water falls. Here and there a bar lies along the shelf; behind it a long pool stays until the
  spring. Low ridges of sand run along the shelf, with a brown pool here and there between them. A channel of about two tiles stays free everywhere. By the rules the river is at its lowest from the end of October on. **The painted one goes on falling until May** (`shownLevel` in `tide.ts`, after 4.2 of
  `nature-in-numbers.md`): four fifths of the bed are under water at the beginning of December, seven tenths in March, a little more than half in May. Nothing in the rules hangs on it, for no field, marsh or
  canal begins below eight cubits; a test asks for that on every map. How far each shelf reaches is a guess. The rules' river stays 5 or 6 tiles wide, so the bends keep their place.
- **Ways are worn down the bank** (`landings.ts`) wherever people go to the water: at every dock, ferry and fishery, at the end of a road that reaches the river, and from homes that stand near it, one for
  about every six tiles of bank. Until 28 December 2026 docks and ferries ended at the top of the bank. A dock has a broad straight slope of earth, a ferry a short one; the others go slantwise down a
  steep bank and straight over a flat one (5.3 of `docs/research/life/engineering.md`), as far as the river at its lowest, so that the foot goes under as it rises. The slope is painted by the land and not
  part of the building's picture. People fetch their water by these ways. Which homes and roads have one, and how wide it is, is a guess: no such path has been dug up.
- **The gauge of the river is a flight of stone steps** between two low walls with lines for the levels, pale sandstone, painted into the bank by the same shader. The river covers it step by step as it rises and leaves
  it dark and muddy as it falls. The stair sinks between its walls, so that one sees into it. The shader has room for four of them on a map (`STAIRS`); a fifth would stand there without its steps.
- **The side arms** (`swamp.ts`) are what the rules call marsh: a strip at the desert's foot and, every 14 to 20 rows, an arm from the river to it. As tiles they were rungs of a ladder.
  The picture draws one winding outline round them, never more than a tile from where the rules have them, and lets each arm end at the river in a gully through the bank, which has the arm's own bent
  sides and runs out in its bed. (Until 31 December 2026 it ended at once, and where somebody had built on an arm the wet ground had a square corner.) Through those gaps
  the flood comes in first and fills the low ground by the desert before it goes over the bank (4.4 of `nature-in-numbers.md`; tested on every map at 8, 9, 10, 11 and 12 cubits).
- **From December on the arms fall dry**, from the river inwards: cracked mud, straw-yellow reeds. At the desert's foot water stays all the year, less of it at the lowest (`staysWet`, `waterLeft`). When exactly is a guess.
- **Reeds and papyrus stand in closed beds** with lanes of open water between them, not as single shrubs (`reedbeds.ts`). Papyrus keeps to the ground that stays wet, reeds go further out. A
  bed bends, and grows lower and thinner towards its rim; until 29 December 2026 each clump of reeds was a block of leaves with straight sides. The flood goes over them as it does over a house, by its true depth. Nothing grows on bare sand, on a way, or where somebody has built, dug or planned.
- **Reeds are cut where reed cutters work** (`cutOf` in `reedbeds.ts`): all of them round the plot, and bites out of the beds up to some twenty metres off; how far is a guess. The picture of the
  workplace shows what lies on dry ground, bundles, stems laid out to dry and a skiff that is bound together, and no thicket of its own. Until 28 December 2026 it was a square block of green
  with a pool in it, which stood on the bank like a hedge. The papyrus maker's yard has lost its two living clumps for the same reason: they grow in water.
- **The pools lie in the lanes** and end before every house and pen, where the ground has been filled up and trodden, and under every field. They are up to a man's knee deep [guess], enough for a duck.
- **Where the water ends** is worked out twice: by the graphics chip for every point of the picture (`water-glsl.ts`), and by `edge.ts` for whoever swims, wades or
  lies on the bank. Both use the same smooth fields and the same picture of unevenness. A change to one is a change to the other; a test reads the shader's numbers and compares.
- **What the old painting told the player must still be told**, at least as clearly: rich and poor soil, wet
  and dry, mounds, the stages of a field, empty fields that are damp enough to sow and those too dry, dry and
  full canals, whole and broken dikes, plans of works, deposits of limestone and granite. See the tables in
  `art-ground.md`. (Granite is painted fresh and pink, as in a quarry. No map has any today: it comes from Aswan by ship.)

- **The land ends in a haze and not in an edge.** Beyond the last tile land and river fade over 1.25 tiles into the dark ground of the screen (`OUTSKIRTS` in `water-glsl.ts`), and since 30 December 2026 so does all that lives, with its shadow and its wake. Boats, birds and beasts
  come out of that haze (`life-engine.md`, "Over the edge of the map").

## What stands in the flood

28 December 2026. Until then a flooded building or tree lost the lowest strip of its picture, whether the water was a hand deep or two metres, and its shadow lay on
the water like a slab. Low places seemed to float: rows of drying bricks, mats, jars, a whole brickyard at Thebes with people at work on the river.

- **Each picture knows the height of every point it shows.** The `-front` sheet holds how far south on the footprint the thing stands that is seen at a point. The
  picture is taken from a known angle, so the distance up the screen between the point and the place where the thing stands gives its height (0.78 of it, decision 2).
  `src/render/scene/wet.ts` rubs out what lies below the water and keeps the result, once for each look and depth.
- **The depth is the river's true depth there**: the level of the day less the sills of the flooded tiles under the footprint, the middle of them, in steps of 0.04 tile (18 cm), 2 m at most. Without
  a graphics chip the steps are twice as high, so that fewer pictures have to be made. At most three are made in a frame, and 40 MB of them are kept.
- **What would rise less than half a metre out of the water is not shown at all.** Nobody leaves mats, jars and bricks in the flood, and half under water they seem to swim. A
  place of which nothing is left to see is drowned; its shadow goes with it, and the shadow of what stands ends where the water begins.
- **Where the water does not cover a place alike, the ground is measured point by point** (29 December 2026, `src/render/scene/under.ts`). A dock lies half on the bank and half
  before it, and at the flood's edge a yard is wet on one side only. One depth for all of it drew grain heaps, jars and a boat on her trestles as if they floated, and
  whatever had more dry tiles than wet ones stood on brown water with its feet dry. Now four points to a tile side ask the painter's own edge of the water how deep it is there. What stands on a dry
  point stays as it is; what stands in the water is cut by the depth at its own foot. One depth still does for whatever is wholly under water on fairly even ground (1.5 cubits),
  and nothing is measured while the river keeps to its bed (up to 8.5 cubits).
- **From the brink the water grows deep by half a tile on a tile at most** (by eye). The pictures are made on level ground: cut by the true depth of a steep bank, a boat that lies
  at the brink lost half her hull along a ragged line.
- Each stage of the river needs a picture of its own there, for this one building. So the river is shown in stages of half a cubit (a whole one without a graphics chip), and the
  same pictures serve again when it falls. The ground is measured once until something is built or dug, three buildings a frame at most. At Giza 43 of 134 buildings have to be measured in
  the flood, at Thebes 35, in the first village 19: 3 to 6 ms in all, 10 to 22 ms in a browser without its optimiser; each change of the level costs 0.3 to 1 ms.
- **Nobody works in water over the knee** (0.1 tile; `KNEE` in `src/life/errands.ts`). Up to there a place that the rules allow to work in the flood goes on; deeper, its
  people stay away and its fire is out. A place that stays dry over the greater part of its ground goes on too, and a fire burns as long as its own hearth is dry.
- A damaged building has no front sheet. It loses only the lowest strip.
- **Weak:** a roof of reeds or a mat on poles with gaps in it is cut by the water inside its gaps too, which shows as a few dark dashes (the shade in the
  storehouse of mission 3); small things that stand half in the water crumble into dots at their edge.
- **Until its front sheet has come, a building or a tree stands in the flood as if it were dry**, for a moment and with nobody at work in it. Before 30 December it lost
  its lowest strip meanwhile; those strips weighed 0.72 MB, as much as eight looks of a workshop.
