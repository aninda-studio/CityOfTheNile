# The living town: people who live, and nature that behaves

25 December 2026. The project's owner asked, in these words: "Make sure that the physics in the game works
like real life as well as the in game NPCs acts and functions like real life Egyptian people." (NPCs are the
people the computer moves.) The same day followed: "Add more townspeople and make sure to cover all social status.
Also ensure that the townspeople interact with the in-game town elements as well as react with the nature/climate
naturally as like real life." and "Make sure that all town infrastructures and layouts are historically,
architecturally and engineeringly accurate." Until now the figures on the map were decoration: a porter's path
walked there and back, a ring of builders round a site. This note holds the designer's decisions and the
contracts between the parts of the work. The facts come from the sheets in `docs/research/life/`; what is marked
[guess] there stays plain here. How a thing avoids looking stamped out by a machine: `hand-made.md`.

## Decisions

1. **Every figure is somebody.** A home holds a household: man, wife, children, now and then an old parent, a
   widow or a servant, with names of their time (none before writing), ages, a trade. The same person comes
   out of the same door every day, grows older with the years, dies, and is followed by a child. The rules
   of the game still count people and work by the head; the living town gives those heads faces. It never
   changes the state of the game, and it never shows what is not so: if a bakery has three workers, three
   people walk to it; if nobody works there, nobody stands there; if the fields lie under water, nobody
   ploughs.
2. **Each has a day.** Rising, water from the river or the well, the morning's work, the rest and the meal in
   the heat of noon, the second half of the work, home, the evening before the door. Its order and its parts
   follow `day-and-year.md`, by trade, age, rank, season and mission. The calendar runs far faster than a
   man can walk (a year passes in five and a half minutes), so a person's shown day lasts about three minutes at
   normal speed and people are at different hours of it: the town is always half busy and never empty. The
   map always shows the light of the afternoon, so that no shadow is ever wrong.
3. **Work is done in its true steps**, those of `work-steps.md`: the ploughman behind two cows, the woman who
   sows before them, the potter who turns with one hand. Things in hand are the things of that step.
   Something is carried from where it is to where it goes: never walk with a full basket towards the place
   where it was filled.
4. **Season and state lead.** Flood: boats between the villages, herds on high ground, men called up to the
   great works, women at the loom. Growing: plough, sow, tread in, hoe, scare birds, water. Harvest: rows of
   reapers with a flute player, donkeys, the threshing floor, winnowing, scribes at the heap. Hunger, sickness,
   a feast, a death, the coming of the flood change what people do, as the rules report them.
5. **Movement obeys the body.** Speeds, steps, loads, starts and stops are those of `nature-in-numbers.md`.
   Feet do not slide: the picture of a step advances with the ground covered, not with the clock. People go
   round one another and round things, use roads and doors, wait, and never pass through a wall. A load slows
   them, and so do water, sand and a slope. At game speed 1 people move at life's own pace; at 2 and 3 all goes
   faster together.
6. **Water, wind and weight obey nature.** The river runs north; what floats without sail or oar drifts north
   with it, faster in flood. The wind blows mostly from the north; it fills the sails of boats going south,
   bends smoke, palms and reeds to the south, all of them at the same moment and by the same gust. Boats
   gather way slowly, turn in a curve and leave a wake. A block on a sledge needs as many men as its weight
   asks, with a man pouring water before the runners. Walls that stand in water slump; a dropped thing falls.
7. **Honest and gentle.** No whips at the pyramids. Bondage, beating at school, hunger and death are shown
   soberly or told in words. Nothing is shown that the sheets call wrong for its time.
8. **Never in the way.** The town plays the same with the living town switched off (a setting for weak
   telephones: "People on the map: all, fewer, few"). Work per frame at most 2 ms on a middling telephone. With
   "reduced motion" set, people stand at their work and change place only between looks.
9. **Many people.** Everybody the rules count has a place in the plan: a town of 500 has 500 lives, and at any moment about
   half of them are in the open, for that is where people lived and worked (share by hour, season and rank from
   `day-and-year.md`). On top come those the rules do not count: crews of boats, an official's party, herders from the desert
   edge, mourners from the next village. The gangs at the great works are as large as the labour the rules give them. Drawn at
   a time: up to 600 on a computer or a strong telephone, 350 on a middling one, 150 on a weak one, those in
   view first; the rest are kept as plans only and stepped into their places when they come into view. The number is
   measured while playing (time for a frame), not guessed from the name of the device.
10. **Every rank.** From the king's people to the captive, each where and when `ranks.md` has them. A household's rank comes from the
    rank of its home and from what stands in the town: a town centre brings the mayor and his followers, a temple its priests in their
    turns, a guard post its men, a dock its crews, a workshop master, hands and apprentices. The poor, the old, the lame and
    the widowed are there too, and are helped or not as the town's state allows. Rank is told by cloth, hair, staff, company and
    by how others behave: who steps aside, who bows, who carries the stool. The king is seen only at great moments, from afar,
    carried, under his sunshade. Bondage is shown where it is known, soberly, never as a joke or a decoration.
11. **People use the town.** Whatever a building gives in the rules is an errand that somebody runs: water from the very well or bank
    that serves the home, bread from that bakery, grain rations from that granary in jars with a scribe counting, fish,
    greens, pots and cloth at that market, a prayer at that shrine, a boy to that school, a sick man led to that
    physician or the physician walking to him, two neighbours before that court, the ferry when a home lies across the water. The errand
    takes the roads that are there. What a home lacks shows in what its people do instead (a long walk to the river, an empty basket
    brought home). New roads are used at once and old ways left; new buildings draw a few onlookers and then their workers; goods leave a
    place on somebody's shoulder and arrive in the next.
12. **One weather for everybody.** Heat, cold mornings, the north wind and its lulls, the hot dusty wind of spring, mist over the winter fields, a
    rare shower: by month, place and age as in `weather-and-people.md`, worked out from the day of the year and a fixed scatter,
    never changing the rules. People, beasts, boats, plants, smoke, dust, water and light all answer the same weather at the same moment: in
    the heat they seek the shade that is really there (under that tree, along the north side of that wall), drink, slow down; in the
    cold they wear cloaks and sit at fires and in the sun; when dust blows they cover mouth and nose, turn their backs, tie down, go in, and
    boats lie at the bank; the winnowers wait for a breeze. The flood is weather too: people watch it come, carry stores and lead herds up, mend banks,
    wade, take boats, fish over their fields, and follow the falling water with the seed.
13. **The neighbours of man.** Birds, dogs, cats, geese, cattle, hippopotamus, crocodile, frogs, kites, storks in their months: each with its place, its
    hour and the distance it keeps, from `weather-and-people.md`. People keep an eye on the bank.
14. **Small scenes.** Now and then something that is in no plan, taken from what tomb painters saw (each with its source; see `hand-made.md`).
    Never announced; at most one or two at a time on the whole map.
15. **Paths and fabric.** Feet wear the ground: the living town keeps a map of footfall, and the land shows it. The free ground among
    homes and workshops fills by itself with what stood there in life (yards, low walls, ovens, pens, ash, a tree), older and
    denser as the town ages, true to its period, and gives way at once when the player builds. While something is being placed it fades, so that
    free ground is plain to see.

## Contract 1: places in the pictures (made by the Blender kit)

A model calls `person(...)`, `ox(...)`, `donkey(...)`, `goat(...)`, `goose(...)` as before inside `with working():`. The
kit no longer paints them into the picture: it writes them down as **places**, and the game puts living
figures there. `doorway(...)`, and the gate of `court(...)`, are written down as **doors**. For the modeller's own look
(`bake.py look`) people are painted in, so that a sheet shows the place as it will be.

In `src/art/pictures.json`, in a look:

- `"folk": [[x, y, z, face, "act", "who", "thing"], …]`: tiles from the footprint's north-west corner (z up),
  `face` in degrees (0 east, 90 south, 180 west, 270 north), then an act and a kind of person from the lists
  below, and what is held ("" for nothing). Beasts: the act is `stand` or `graze`, `who` is `ox`, `cow`, `donkey`, `goat`, `sheep`, `goose`.
  Places on a building site stand in the same way under `"folkSite": {"site1": […], …}`.
- `"doors": [[x, y], …]`: middle of the sill, first the main one. People go in and out here. A look without a
  door is an open place: people enter it from the side of the nearest road.
- `"front"`: which part of the picture stands in front of what. A sheet `F-front.webp`, without loss, grey, `small`
  pixels a tile: `"front": {"idle": [sx, sy, x, y, w, h], "site0": […] …}`. Its grey value `v` (0 to 255) says how far
  south the surface seen at that point stands: `y = v * (h + 2) / 255 - 1` tiles from the footprint's north edge
  (`h` the depth of the footprint); 0 where there is nothing. A figure whose feet are at `y` is hidden wherever
  the building's value there is more than 0.03 tile larger.

## Contract 2: living bodies (`src/art/live.json`, `public/art/live/*.bin`)

Decided on 25 December, in place of sheets of small pictures: **whatever moves is a true body in three dimensions**, posed and
lit by the graphics chip while the game runs; whatever stands still is a picture from Blender. Reasons: sheets for sixty acts would
fill a telephone's memory; pictures turn in jerks and blur when one looks closely; a body can have its own height, skin, hair, dress
and step, darkens when it walks into the shade, throws its own true shadow, and wades to the knee.

The kit makes the bodies (`art/blender/figures.py`) and writes four files, `people`, `beasts`, `boats`, `things`, each with its part in the list `src/art/live.json`. The exact
shape of the list is `src/art/live-types.ts`, which is the contract; in short (changed on 25 December: every skeleton has its own acts, for an ox does not walk like a goose):

```
{ "v": 2, "sets": { "beasts": {
  "file": "art/live/beasts.bin", "mark": "1a2b3c4d",
  "reach": 2,                          places of points are signed 16-bit shares of this many tiles
  "points": [byte, count], "indices": [byte, count], "poses": [byte, texels],
  "colours": ["#2b2019", …],           for the parts from the fourth on; parts 0 to 3 take the figure's own four colours
  "rigs":   { "ox": { "bones": ["root", "chest", …], "acts": { "walk": [at, 12, 0.55, 0, 0], "graze": [at, 6, 0, 2400, 0], … } }, … },
  "models": { "ox": { "rig": "ox", "kind": "body", "near": [first point, points, first index, indices], "far": […], "box": [length, breadth, height], "ahead": 0.02, "seats": [["steer", x, y, z, turn], …] }, … }
}, "people": …, "boats": …, "things": … } }
```

An act is `[first texel, moments, ground covered by one cycle in tiles, or 0, milliseconds of a cycle, or 0, 1 if done once and then held]`. Bodies of the same build share a skeleton (`man`, `worker`, `official` … on `adult`);
a load or tool names the skeleton of its bearer, so a child's basket is a model of its own. Horns and a ram's curls are loads too: one cow, one goat and one sheep are enough for all breeds. What lies on the ground (a bundle of
fodder) stands in the set `things`, on a skeleton of one bone, and has coats like a beast.
`ahead`: how far the middle of a beast lies before the point between its feet; it is put on its place by that middle. `seats` (boats): where the crew sits or stands and what each does there: its role, its place on the deck,
measured as the points are, and how far it is turned against the bow, in degrees. The roles of those places say what is done there: `row`, `paddle`, `steer`, `helm`, `look`, `pole`, `haul`, `roof`, `lie`, `cabin`; `door` and `corner` are nobody's place, they lead round the deck house (`boats.md`, 9), and so are `tie` (where her rope is made fast), `over` and `plank` (where one goes over the rail), and the two of `cargo`, corners of the room for goods on deck. A mast with its sail (`ship-sail`, `ship-m7-sail` …) is a load on a skeleton of its own, `rigging-ship`, `rigging-ship-m7` and so on, with acts of the same names as the hull's: `stand`, `moored` (the sail lies on its lower yard), and `lower` and `hoist`, which are done once. A load on another skeleton than its bearer's takes the bearer's act and moment if it has an act of that name. The mast laid down (`ship-down` …) is a load on `rigging`, which does nothing.

- **A point** is 16 bytes, little end first: x, y, z as signed 16-bit shares of `reach` and, as a fourth, how far the wind moves it (0 nothing, 32767 a loose hem, a mane, the edge of a sail); the normal as three signed bytes and the
  shade that lies in the folds (0 dark to 127 open) as a fourth; then four bytes: first bone, second bone, weight of the first (0 to 255), part.
  Triangles are three unsigned 16-bit numbers counted from the model's first point, seen from outside in one sense of turning.
- **Resting body:** x is the way it faces, y its right-hand side, z up, feet at (0, 0, 0); in tiles, a grown man 0.36 tall. In the world x runs
  east, y south; a heading `a` turns a point to `(x cos a - y sin a, x sin a + y cos a)`.
- **A moment** of an act is a row of texels: for each bone two texels of four 16-bit floats: a shift (x, y, z, 0) and a turning (qx, qy, qz, qw), so that a
  point goes from the resting body to `turn(q, p) + shift`, with `turn(q, p) = p + 2 q x (q x p + qw p)`. Neighbouring rows keep the sign of
  their turnings, so that a straight blend between them is right. After the last frame comes the first again.
- **What is carried or worked with** is a model of kind `load` or `tool` in the same set: its points hang on a bone of the bearer in the resting body, so it is
  drawn with the bearer's own place, act and moment. An old man's skeleton has the joints of a grown one's in the same shares of its height, so he holds and carries whatever was made for them (`sharesThings` in `ids.ts`). A child holds nothing yet.
- **Standing still with a load is a movement of its own**: `head-still`, `yoke-still`, `staff-still` and so on, one for each manner of bearing something on the way.
- `near` has at most 700 triangles for a person or beast, 2,500 for a boat; `far` about 180. Small birds and creatures need far fewer: what cannot be seen is not modelled. All four files together: at most 4 MB. (At most 3 MB until the people of all ranks and the boats were in. 30 December 2026: 136 beasts weigh 2.1 MB, 44 people with 105 loads and tools 1.2 MB, ten boats with their rigging 0.4 MB, together 3.8 MB.)
- **Parts** 0 to 3 take the figure's own four colours (people: skin, hair, cloth, trim; beasts: coat, second colour, horn or beak, and one that each body uses in its own way); from 4 on they stand in the list as `"colours"`.
  Coats that differ from beast to beast (pied cattle, goats, dogs) are part 0 throughout: the graphics chip lays patches of the second colour over it, by the figure's `pied` and `seed`. Marks that every one of a kind has (the ibis's black head, the plover's bib) are parts.

- **More than one body for one kind.** A folded wing cannot be bent out of a spread one, so a bird has two bodies: `ibis` for the ground (`stand`, `walk`, `feed`, `preen`, `sleep`, `float` …) and `ibis-wing` for the air (`fly`, `glide`, `rise`,
  `land`, and for some `soar`, `hover`, `dive`). `ids.ts` picks the body that has the act that is asked for. In the same way a beast that lies curled up may have `dog-curled`.

Acts, the same words that `person()` in the kit takes as `pose`, with `phase` from 0 to 1 for the point in the cycle. `stride`: ground covered by one whole cycle,
in tiles, for acts that move. `ms`: length of one cycle for acts that stay in place.

- That move: `walk`, `stroll` (old or idle), `head` (load on the head), `yoke`, `shoulder` (sack or beam), `hands` (something held before the body), `lead` (a rope to a beast behind),
  `drive` (stick, beast in front), `child` (a small child on the hip), `pole2` (one of two men with a pole), `plough`, `sow`, `pull`, `run`, `wade`, `climb`.
- In place: `stand`, `lean` (on a staff), `talk`, `greet`, `bow`, `squat`, `sit`, `stool`, `eat`, `drink`, `sleep`, `pray`, `offer`, `mourn`, `dance`, `clap`, `flute`, `play`, `hoe`, `reap`, `pluck`, `glean`, `bundle`,
  `winnow`, `sieve`, `scoop`, `tread`, `fork`, `mould`, `grind`, `pound`, `knead`, `bake`, `stir`, `pour`, `spin`, `weave`, `turn` (potter), `blow` (pipe at the fire), `bellows`, `hammer`, `saw`, `chisel`,
  `write`, `count`, `teach`, `tend` (physician), `watch` (guard), `cast` (net), `haul` (net), `spear`, `split` (fish), `cut` (reeds), `row`, `pole`, `steer`, `lay` (bricks), `lift`, `lever`, `polish`,
  `wrap` (a cloak held close in the cold), `cover` (face from dust), `shade` (hand over the eyes), `fan`.
- An act the sheets show to be wrong is dropped; one they add is added here.
- Beasts, by kind, as far as the kind does it. That move: `walk`, `trot`, `run`, `swim`, `wade`, `stalk`, `hop`, `crawl`, `plough`, `tread`, `pull`. In place: `stand`, `alert` (head up), `graze`, `browse`, `drink`, `feed`, `chew` (lying, cud), `lie`, `sleep`, `sit`, `scratch`, `shake`,
  `sniff`, `dig`, `call` (bray, bleat, bark, boom), `wallow`, `bask`, `gape`, `yawn`, `groom`, `play`, `suckle`; birds besides: `preen`, `peck`, `probe`, `float`, `dabble`, `display`, `perch`. A kind has at least `stand`.

Bodies: `man` (short wrap), `worker` (linen loincloth: field, river and herd in missions 4 to 6), `strips` (belt with hanging strips: ship's crews and sledge-haulers only), `elder`, `official` (long skirt), `noble` (wide stiff kilt, wig, collar), `priest` (shaven), `guard`, `stout`, `woman` (dress to the calf),
`workwoman` (short wrap, head cloth), `lady` (fine dress, wig, collar), `crone`, `boy`, `girl`, `child` (under six), `cloaked` (cold mornings, the old); for missions 1 and 2 `early-man` (loin band; field hands wear it in mission 3 too), `early-woman`, `early-elder`, `early-boy`, `early-girl`; for mission 8 `net` (leather
net over the wrap). What each wears by period: `people-animals.md`; who they are: `ranks.md`. Beasts: `ox`, `cow`, `calf`, `donkey`, `goat`, `kid`, `sheep`, `pig`, `dog`, `cat`, `goose`, `duck`, `crane`, `ibis`, `egret`, `kite`, `hippo`, `crocodile`, `gazelle`. Boats: by `town-boats.md`,
with sail, oars and steering oars as bones of their own.

## Contract 3: the module `src/life/`

Pure TypeScript without any drawing; it reads the state and the clock and keeps its own memory.

The interfaces `Life`, `LifeView`, `Figure`, `Trace`, `Weather`, `BeingCard` stand in `src/life/types.ts`, which is the contract. A figure names its body and acts by reference (`BodyRef`, `ActRef`), looked up once by name in
`ids.ts`; an act or body that has not been made yet falls back (the act to `stand`; the body to nobody), so that lives can be written before every body is finished.

Parts: `folk.ts` (households: who lives where, ages, names, trades, from the state and a fixed scatter of the home's
number, so that nothing needs saving), `plan.ts` (a day's plan by trade, age, season, mission), `trades/` (the steps of
each work), `places.ts` (doors, places, banks, wells, fields, shade), `ways.ts` (the way from place to place over the
tiles: roads first, doors, no crops trodden, no water but fords and ferries; straightened), `walk.ts` (steering: pace,
turning, giving way), `boats/` (`boats.md`), `beasts/` (animals: `animals.md`), `weather.ts`,
`errands.ts` (what each home needs fetched, from the rules' own reach), `happenings.ts` (feasts, burials, visits, newcomers, alarms and small scenes),
`footfall.ts`, `index.ts`.

The same state and the same clock give the same town (tests need that): all chance comes from a scatter of
numbers, none from `Math.random`.

## Contract 4: the scene

- Order: land; shadows; the pictures of what stands, back to front; then **their depth**, without colour; then the living bodies, tested against it;
  then smoke, dust and mist; then marks and overlays. The depth of a thing is how far south its surface stands: of two surfaces that meet in one point of the
  screen, the one farther south is the nearer one. For buildings and works it comes from `front`; for a tree it is the foot of the trunk, wherever the picture is not clear.
- A living body is drawn at `(x, y - 0.78 z)` tiles, the same rule as the pictures. Many of one model in one call (instances), the pose rows as a texture.
- Its light is the pictures' light: sun from the west-south-west, 46 degrees high, warm; blue sky from above; the fold shade of its points; and the shadow
  layer of the scene read at its feet, so that it darkens when it walks into the shade of a wall or a tree.
- Its shadow is the same body laid on the ground by the sun's rule (0.81 tile right and 0.53 up for each tile of height), drawn into the shadow layer.
- In water it is cut off at `sunk` with a ring of light on the surface; a boat has its waterline at z = 0, heels and pitches a little, and leaves a wake: pieces of her track (`Trace.wake`), from which the shader works out the waves. One that is held in the stream leaves a small one below her stern. A sail lets a part of the sunlight through (`uLinen`).
- In a field it is hidden from the ground up to `Figure.corn` by a ragged edge of ears or straw, and its shadow lies on the ears and not on the ground (`hiddenBy` in `src/life/walk.ts`, heights from `src/render/land/corn.ts`).
- The layer is given the size of the map (`LiveInput.map`): beyond its edge bodies, shadows and marks fade into the haze over the same 1.25 tiles as the river. (Until 30 December 2026 hulls and people were cut off at the edge like paper.)
- Up to 600 at a time, with the numbers of decision 9; the far models below 40 pixels a tile.
- The weather is seen: haze and a paler distance in heat, streaming dust and a yellow light in the hot wind, low mist over water and wet
  fields on winter mornings, dark spots and rings on water in a shower, cloud shadows drifting over the valley, palms, reeds, crops, sails,
  smoke and cloth all moving with the one wind.
- Fabric (decision 15): `fabric.ts` in `src/life/` says what stands on which free tile, from the map, the homes near by, the town's age and the
  mission; pieces are models in `art/blender/models/fabric.py`, listed in `pictures.json` under names that begin with `fab-`.
- Overlays, marks and the selection stay above, as in `pictures.md`.
- Where the old painting is the fallback (no WebGL 2) the old figures of `src/render/actors.ts` stay.

## Contract 5: the town's fabric

What fills the free ground between the player's buildings. It is scenery that grows by itself: it costs nothing, gives nothing, is not saved, never blocks a building
site, and is worked out anew from the state (`src/life/fabric.ts`, a pure function of the map, the buildings with their age, the mission and a fixed scatter of the tiles).

- **Pieces** are models in `art/blender/models/fabric.py`, in `pictures.json` like buildings, without building sites and damage: `site=False, hurt=False`. Names
  `fab-<kind>`; an earlier form for missions 1 and 2 is `fab-<kind>Early`. Footprints in whole tiles; what stands keeps 0.05 from the edge unless it is meant to join a neighbour.

| Kind | Footprint | What | Where it grows |
|---|---|---|---|
| `yard` | 2x1, 1x1 | low mud wall round trodden ground, open towards the home; a water jar on its stand, a quern, a mat | before or behind a home |
| `oven` | 1x1 | a round bread oven, ash, brushwood, a reed screen against the wind | near homes, never upwind of a door (the wind is from the north) |
| `pen` | 2x1, 1x1 | goats, sheep or geese behind mud wall or thorn | at the edge of the quarter, near homes |
| `bins` | 1x1 | two or three small household grain bins | in the lee of homes of rank 3 and more |
| `shade` | 1x1 | a reed shade on poles, mats, a jar | along ways and squares |
| `wall` | 2x1, 1x2, 1x1 both ways | a low wall from the wall of one building to that of the next; the longer ones may have a gateway or be half fallen in the middle, those of one tile are whole. It goes on past its tiles, .16 to west and east, .08 to north and .16 to south, because a house's own wall stands a little inside its plot | only where both buildings have a wall within .14 of the edge of their plots (`src/art/floors.json`) and nobody goes through between them |
| `fence` | 2x1, 1x2 | reeds or thorn | round gardens, near fields |
| `ash` | 1x1, 2x2 | rubbish: ash, sherds, straw, bones, a dog's favourite place | on the edge of the town, down the slope, away from the river side and the doors |
| `wood` | 1x1 | brushwood, dung cakes, palm ribs stacked to dry | beside homes and bakeries |
| `bricks` | 1x1 | a few rows of bricks and the pit they came from | from mission 3 on near anything of brick that is under construction or lately built |
| `plot` | 1x1, 2x1 | a small kitchen bed with its water channel | near water, behind homes |
| `loom` | 1x1 | a ground loom pegged out in the open | near homes and the weaver |
| `ruin` | 2x2, 2x1 | a home given up long ago, rain-worn, with a path across it | where homes were taken away, and in old towns |
| `post` | 1x1 | tethering stones, a trough, trodden dung | near stores, docks, markets, pastures |
| `heap` | 1x1 | clay, sherds and wasters, chips of stone, slag | near the workshop that makes them |

- **Growth.** A piece appears when the buildings it belongs to have stood long enough (weeks for a jar stand, years for a rubbish slope), gets older looks with the years,
  and goes when they go. About half the free tiles next to homes are filled in an old quarter; ways that people take (footfall) stay free, and so do the front of every door, roads and
  squares, one tile along the river, and everything the player has marked. Trees that the fabric plants (a persea in a yard, a sycamore fig at a square) are pictures of trees like the others.
- **The wild trees of the river's banks are pieces too** (28 December 2026), with 0 in place of the building they belong to. They are the only ones on the tiles beside the river; how they are spread is told in `pictures.md`.
  People and beasts know all trees of the fabric as trees: they walk under them, slowly, and seek their shade.
- **Nobody walks through it**: `ways.ts` treats what stands as closed. While the player places something, all fabric fades to a third, and what would stand under the new building disappears.
- Places for people in it (`folk`) are used by the living town like those of buildings.
- **A wall joins two walls or it is left out** (28 December 2026). It used to be put wherever anything stood at both ends, a tethering post or a heap too, and stood about in the open like a sample. Now
  there are few: of twelve towns looked at two have one. That is accepted. Rows of homes that share their walls belong to the pictures of the homes, not to the fabric. A wall from west to east is
  drawn beneath both houses, so that it ends at them and not on top of them.

## Progress

(Each part of the work adds its notes here.)

- **25 December 2026: the engine and the animals.** `src/life/` runs in the game with 42 kinds of birds and all beasts of `animals.md`. How the engine works, what a step can say and what is
  watched: `life-engine.md`. Changed against the contracts above: a kind has a size on the ground and another in the air (`size`, `aloft`), because the two bodies may come from different models;
  lengths and speeds are true ones; a step may lead into a pen (`gate`), wait for those behind (`waits`), creep (`gait`), leap, or ride on a back; the reasons of all steps are a closed list
  (`whys.ts`), and the card says each in a sentence; `BeingCard` carries the reason and the act, no finished text; `Life.hear` says who is heard. The parts `plan.ts`, `trades/` and
  `happenings.ts` do not exist yet, and `folk.ts` stands in a first form as `errands.ts` and `hands.ts`.
- **27 December 2026: the beasts after a fresh reader's forty findings.** Horns and the mother's fodder on the ground are bodies of their own (contract 2); yards have floors, read off the models by
  `art/blender/floors.py`, so whoever crosses one goes round what stands in it; whoever stands in a yard is hidden by it point by point; the living know the painted edge of the water. What was decided and why:
  `animals.md`, 16 to 48.
- **29 December 2026: the boats.** Ten boats with their crews on every river from mission 2 on: ships under sail, ferries with passengers, fishermen on papyrus skiffs. They have taken the place of the old drawn boats. Changed against the contracts above:
  a boat gathers way, glides and turns like a ship, but in a tighter curve, because the river of the map is only five tiles wide; `boats.ts` has become a folder. Decisions, guesses and what was given up: `boats.md`.
- **30 December 2026: people at work, after a fresh reader had looked at place, dress and movement.** What is done where was in the pictures all along (contract 1); now it has bodies.
  - *Dress* (`wardrobe.ts`): one body for each dress, chosen by the age of the mission, by who somebody is and by what they are about: the street, heavy work, grain and flour, a herd, nets, ropes, a cold morning, an office, a temple, a
    guard's post, a great house. One changes indoors only. How many of a kind wear what is a guess wherever the sheet gives no number.
  - *Work at a place* (`handwork.ts`): each word of the pictures is a movement with its own tool, or a load that is taken up with bent knees, borne somewhere and set down. One grinds kneeling until mission 6 and standing at a bench from 7 on.
  - *The fields* (`fieldwork.ts`): three to five reapers in a row before the standing corn, bent double until mission 7 and nearly upright in 8; hoers side by side with the sower ahead of them; sheaves bound in missions 3 to 7; one man with
    a long pipe among the reapers in 5 and 6; women who glean from 7 on, and pull flax beside the men in 8. Women reap only where nobody knows who did, in missions 1 and 2. That one field hand in four is then a woman, and that
    a field is gleaned for ten days, are guesses.
  - *Sticks* (`sticks.ts`): a herdsman holds his out over the last backs, leans on it while they feed, or squats beside it; an old man leans on his.
  - *Heights* are those of the bones: men 1.61 to 1.68 m, women 1.50 to 1.54 m.
  - *Words*: the sentence on a card goes by the reason, the place and the movement (`BeingCard.at`), about 150 of them. What mission 1 can show is tested for words of later ages.
  - *Not yet*: households, names, the order of steps in each trade, and work beasts with their drivers. A child has nothing in its hands.
- **31 December 2026: the river at work.** Ropes, stakes and mallets; jars, sacks, bales, baskets, beams and white stone on deck and on the mats of the docks; a plank with a file of men; two men of the dock and three from the houses near by, who carry between the mats and the stores; crews who talk, eat, mend and drink when
  they have nothing to do, and sleep on the bank when there is no room on board. Things without life have become a set of bodies that a company may move (`laid.ts`), and four of them count as one figure (decision 9). `boats.md`, 5 to 9.
- **31 December 2026: work by turns.** In a workshop or a store there are more places in the picture than hands. Until then each hand took the first free
  one and stayed at it for ever, so that what tells the age (the coils of the early potter, the pipes of the smith) was often never done. Now whoever comes back to work in the morning or from
  the noon rest goes to what has been left undone longest; the one of the highest rank keeps the books and stays at it (`BY_TURNS` and `CLERK` in `hands.ts`, `errands.ts`). `at-work.test.ts` changes the shifts in one place of each kind in all
  eight ages until everything in its picture has been done. Some whom the pictures show at a court, a physician's, an office, a cemetery, a town centre or a well are guests: they do not come yet.
  *Weak*: who fetches water where the bank is steep now and then wades to the hip before he turns back (4 of 445 ways in mission 8).
- **2 January 2027: people go round whatever lies or stands in a yard.** What was no higher than a step had counted as floor, so people walked over hot vats, heaps
  of grain, fresh bricks, fish and linen laid out to dry, looms, beds of onions and graves. Now floor is only what was built or laid to be trodden on. What
  work has brought there (`item`, `fragile`, `work` in `stage.py`) is none, save a bare mat; nor is a round thing of mud, nor the top of a wall, nor what a model itself asks to be kept
  clear (`keep_off`); ash and rubbish that have grown into the ground are (`litter`). Steps, terraces, quays, spoil heaps and quarry floors are still walked on. The
  ground of all 223 looks was read anew, and a test names 51 places that nobody may tread on, from hot vats to dates spread in the sun (`floors.test.ts`).
- **The fabric** (contract 5) stands: `src/life/fabric.ts`, drawn by `src/render/scenery.ts`.
