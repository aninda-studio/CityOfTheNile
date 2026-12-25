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

## Contract 2: the figures' sheets (`src/art/atlases.json`)

Sheets `people`, `beasts`, `boats`, `things`, at 128 pixels a tile, each cell `[sx, sy, w, h, ax, ay]` as in `pictures.md`.
A cell's name: `<who>-<act>-<side>-<frame>`; the list of what exists stands beside the cells:

```
"acts": { "walk": { "sides": 8, "frames": 8, "stride": 0.31, "who": ["man","worker", …] },
          "hoe":  { "sides": 4, "frames": 6, "ms": 1500, "who": ["worker"] }, … }
```

- Sides: 8 are `e se s sw w nw n ne`, 4 are `e s w n`: the way the figure faces.
- `stride`: ground covered by one whole cycle of the picture, in tiles, for acts that move. `ms`: length of one
  cycle for acts that stay in place.
- Who (each in two tones of skin, `a` and `b`: `man-a`): `man` (kilt), `worker` (loin cloth), `elder`, `official` (long
  kilt, wig), `priest` (shaven), `guard`, `woman` (dress), `lady` (fine dress, wig, collar), `crone`, `boy`, `girl`, `child`
  (under six, naked as in the pictures). In missions 1 and 2 `man`, `worker`, `woman`, `boy`, `girl`, `child` wear what the sheet
  `people-animals.md` gives for the time before the kings (`early-man-a` …).
- Acts that move: `walk`, `head` (load on the head), `yoke`, `shoulder` (sack or beam), `hands` (something held before
  the body), `lead` (a rope to a beast behind), `drive` (stick, beast in front), `child` (a small child on the hip), `plough`, `sow`, `pull`,
  `run` (children), `wade`.
- Acts in place: `stand`, `talk`, `greet`, `squat`, `sit`, `eat`, `sleep`, `pray`, `offer`, `mourn`, `dance`, `clap`, `flute`, `play`, `hoe`, `reap`, `pluck`, `bundle`,
  `winnow`, `sieve`, `scoop`, `tread`, `mould`, `grind`, `knead`, `bake`, `stir`, `pour`, `spin`, `weave`, `turn` (potter), `blow` (pipe at the fire), `hammer`, `saw`, `chisel`,
  `write`, `count`, `teach`, `tend` (physician), `watch` (guard), `cast` (net), `haul` (net), `spear`, `split` (fish), `cut` (reeds), `row`, `pole`, `steer`, `sail`, `lay` (bricks), `lift`.
  An act the sheets show to be wrong is dropped; one they add is added here.
- The kit's `person()` takes the same words as `pose`, with `phase` from 0 to 1 for the point in the cycle.
- Shadows need no cells: the scene lays the same cell on the ground, sheared by the sun's rule (0.81 tile right
  and 0.53 up for each tile of height), dark and soft.
- `things`: loads and tools that lie about and change with the work: heaps, sheaves, jars, blocks, sledges (with
  the block's size), rafts of reed.

## Contract 3: the module `src/life/`

Pure TypeScript without any drawing; it reads the state and the clock and keeps its own memory.

```ts
export interface LifeView { x0: number; y0: number; x1: number; y1: number; tile: number } // tiles in sight; pixels a tile
export interface Figure {
  /** Feet (or the boat's middle at the waterline), in tiles; z is height above the ground. */
  x: number; y: number; z: number;
  sheet: 'people' | 'beasts' | 'boats' | 'things';
  who: string; act: string;
  /** The way it faces, radians, 0 east, turning towards the south. */
  heading: number;
  /** 0..1, the point in the act's cycle. */
  phase: number;
  /** How deep it stands in water, in tiles; the scene hides that much of its foot. */
  sunk: number;
  /** For a tap and for the card: 0 when it is nobody in particular. */
  person: number;
}
export interface Life {
  /** `seconds` of the town's own time: real seconds times the game's speed; 0 while paused. */
  update(state: GameState, ctx: SimContext, view: LifeView, seconds: number): void;
  /** Who is in sight now. The list and its items are used again next time: do not keep them. */
  readonly figures: readonly Figure[]; readonly count: number;
  /** The person nearest to a point, within `reach` tiles. */
  personAt(x: number, y: number, reach: number): number;
  /** Who that is: name, age, household, trade, what they are doing and why, in text keys. */
  describe(person: number, state: GameState, ctx: SimContext): PersonCard | null;
  /** The weather now, the same for everything that moves. */
  readonly weather: Weather;
  /** How much each quarter of a tile is trodden, 0..255, four by four to a tile; `rev` rises when it has changed enough to be painted anew. */
  readonly footfall: { cells: Uint8Array; rev: number };
  reset(): void;
}
export interface Weather {
  /** Wind: 0 still, 1 a fresh breeze, 1.6 a gale; direction in radians it blows towards. Gusts are in it. */
  wind: number; heading: number;
  /** Felt warmth: -1 a cold winter morning, 0 mild, 1 the hottest day. */
  heat: number;
  /** 0..1 each. */
  dust: number; mist: number; rain: number; cloud: number;
}
```

Parts: `folk.ts` (households: who lives where, ages, names, trades, from the state and a fixed scatter of the home's
number, so that nothing needs saving), `plan.ts` (a day's plan by trade, age, season, mission), `trades/` (the steps of
each work), `places.ts` (doors, places, banks, wells, fields, shade), `ways.ts` (the way from place to place over the
tiles: roads first, doors, no crops trodden, no water but fords and ferries; straightened), `walk.ts` (steering: pace,
turning, giving way), `boats.ts`, `beasts.ts` (and birds), `weather.ts`,
`errands.ts` (what each home needs fetched, from the rules' own reach), `happenings.ts` (feasts, burials, visits, newcomers, alarms and small scenes),
`footfall.ts`, `index.ts`.

The same state and the same clock give the same town (tests need that): all chance comes from a scatter of
numbers, none from `Math.random`.

## Contract 4: the scene

- Drawing order inside the layer that stands: buildings, works and trees from back to front, each writing how far
  south its surfaces stand (from `front`; trees and things without it: the foot of the trunk); then the figures,
  each hidden where something stands before it. The graphics chip's depth buffer does this.
- The weather is seen: haze and a paler distance in heat, streaming dust and a yellow light in the hot wind, low mist over water and wet
  fields on winter mornings, dark spots and rings on water in a shower, cloud shadows drifting over the valley, palms, reeds, crops, sails,
  smoke and cloth all moving with the one wind.
- Fabric (decision 15): `fabric.ts` in `src/life/` says what stands on which free tile, from the map, the homes near by, the town's age and the
  mission; pieces are models in `art/blender/models/fabric.py`, listed in `pictures.json` under names that begin with `fab-`.
- Overlays, marks and the selection stay above, as in `pictures.md`.
- Where the old painting is the fallback (no WebGL 2) the old figures of `src/render/actors.ts` stay.

## Progress

(Each part of the work adds its notes here.)
