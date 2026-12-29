# Core, land: notes

Map generation (`mapgen.ts`), the river and flood (`flood.ts`) and reach (`pathing.ts`), written against sections 5.1 to 5.3 of the technical design, 24 December 2026. No shared file (types, constants, rng, calendar, state, map) was changed.

## Decisions where the design was unclear

### Flood (5.1)

- **One walk per change of the map, not one fill per day.** `flood.ts` works out for every tile its "sill": the lowest river level at which water from the river can reach it. A tile is under water when its sill is below the day's level. A test compares this with a plain breadth-first fill on thousands of random maps; the answers are identical.
- **A dike is overtopped, then breached.** By the fill rule a tile is covered when its barrier is below the level, so water goes over a dike as soon as the river stands higher than its top. Wear starts when the level is at or above the top; after `ceil(100 / K.dikeBreachDamage)` = 3 days the dike is breached. A basin therefore "stays dry until the breach" only when the river stands exactly at the top; in the common case the breach means the dike holds nothing in later, lower floods until it is rebuilt.
- **A breach plans its own repair.** `flood.ts` sets `plan = Dike` and `planWork = K.dikeWork * 10` on a breached tile (5.7 says a breached dike is planned again automatically, without saying who does it).
- **The town centre and great works are never swept away.** Their condition stops at 20. The design says a building at 0 is destroyed, but the town centre cannot be demolished or rebuilt and nothing covers a game without one. This is a deliberate departure.
- Covered land of any terrain gets `wet = 100`; only soil gains silt. Ground beside a canal gains silt and moisture only while it is itself dry.
- `buildingsDamaged` counts a building once, when it first drops from full condition.
- A flooded store loses `K.floodStoreLoss` times its share of `s.capacity[class]`, which is the value the economy step left the day before. With no capacity recorded, nothing is lost.
- The forecast range sits off-centre by up to 0.8 of its half-width (hash of seed and year), is clamped to `floodMin`..`floodMax` without ever shutting out the true peak, and ends on the day of the peak.

### Reach (5.3)

- "The tiles around a footprint" are the tiles that share an edge with it (no corners), to match 4-neighbour moves.
- Only the `store` field is measured over the whole map. The others stop at their limit (`maxRadius * 2`); beyond it a tile reads 65535, which the comment on `SimCache.reach` already calls "out of reach".
- A dike tile, sound or breached, is never slowed by flood water; a breached dike costs as ground.
- Docks and ferries link the banks once finished, staffed or not. The first landing the search reaches opens all the others at once, which is exact because the cost is the same for every pair.
- Water sources are land tiles beside the river or beside a finished canal, whether or not the canal is running.
- Sources are buildings with `active` set. The labour step sets it after `ensureCache` in the day, so a new building serves from the day after it starts work.
- `ensureCache` does not maintain `cache.byId`; whoever adds or removes buildings does.

### Map generation (5.2)

- The valley's edges keep to the asked widths while the river wanders between them, so the banks are uneven. The river may stray by `meander * 0.55 * the narrower plain`. It starts exactly at `riverAt` on the south edge.
- A tile's band and height come from its distance to the bank along its own row.
- **The settlement's rise.** Every map gets one extra rise, not counted in `mounds`: about 8 by 9 tiles, 20.25 cubits at the rim and 21 at the core, its centre 5 tiles from the bank, near the middle of the map's length (a little south of the fork in a delta). It stands on the bank with the wider plain, unless the map is too narrow to show rock on that bank and the other bank has some.
- **`findStartSite(map)` returns a tile index**: the north-west tile of the 3 by 3 site, or -1 if the map has no such site of soil or sand. A site at 21 cubits or more within 6 tiles of the river is taken first, so that on generated maps the town centre is never flooded; otherwise the nearest site of 20 cubits or more; otherwise the highest.
- Reeds take at most a quarter of a bank's width, and at most 3 tiles.
- The first limestone outcrop is placed on the settlement's bank in the nearest row that has rock.
- `'lake'`: the basin is an ellipse west of the plain, up to 26 tiles wide; the first 2 tiles beyond the plain are the ridge. It needs at least 8 free tiles west of the plain (set `riverAt` to about 0.65 or more), otherwise the map has no basin.
- `'delta'`: the valley's edges move apart with the branches, so the rock may leave the map in the north.

## Numbers I would look at again

| Number | Now | Remark |
|---|---|---|
| Start site height against `K.floodMax` | 20 and 21 cubits | Ground at exactly 20 cubits floods when the peak is above 20. Either the design's "dry" should be 21 cubits or `floodMax` 20. |
| `K.dikeBreachDamage` | 34 | Three days from overtopping to breach. As the basin is already wet by then, the breach only costs repair. A dike that held for a few days against a slightly higher river would be more interesting. |
| `K.floodDamagePerDay` | 10 | A home at 12 cubits is lost after 10 days; an ordinary flood stands there for about 55. Clear, perhaps harsh on a first mission. |
| `K.wetDecay` | 0.45 | Soil stays sowable for about 111 days after the water leaves; ground at 12 cubits could be sown until about day 200. Good as it is. (The sowing limit in 5.5 was day 200 then; it is day 180 since 29 December 2026.) |
| Soil flooded on generated maps | 28% at 13 cubits, 75% at 16, 90% at 17, 97% at 19 | Mean of 30 seeds on a 96 by 128 map. Fits the design's low, good and high floods. |
| Timings on the development machine, 96 by 128 | flood step 0.6 ms; reach rebuild 2.1 ms with 200 buildings; map 2.5 ms | Reach is rebuilt on every day the water moves (about 100 days a year). If a phone needs more room in its 4 ms day, rebuild on those days only when a flooded tile lies within reach of a source. |

## Requests

- **`sim.ts` / the calendar step:** call `newYearFlood(s, ctx)` at day-of-year 0 before `updateFlood`. In `newGame`, set `s.flood.peak = drawPeak(s, ctx, 1)` and then call `updateFlood` for each day up to the start day.
- **`commands.ts`, `construction.ts`:** bump `map.rev` whenever a feature, plan, dike condition or footprint changes (a repaired dike included). The flood and the reach fields are both keyed on it. Breached dikes arrive already planned; do not plan them a second time.
- **`economy.ts`:** keep `s.capacity` current; store losses in a flood use it.
- **Text tables:** the flood logs `log.floodPeak` `{peak}`, `log.floodReport` `{peak, watered, dry}` and `log.floodDamage` `{damaged, lost, breached}`.
- **Design document:** 5.1 should say that water passes over a dike once the river is higher than its top, and that the town centre and great works are not destroyed by floods (or the content tables should mark them `floodProof`).
- **Mission authors:** leave at least 5 tiles of map beyond plain plus desert on the bank where the settlement starts, or there is no rock for limestone on that bank.
- **Everyone writing tests:** in the installed fast-check, `fc.assert` returns a promise. A failing property passes silently unless the test is `async` and awaits it.

## 24 December 2026: the land redrawn (technical design 5.2)

This section replaces what the notes above say about the bands, the settlement's rise and the share of soil a flood covers. The rest above still holds. The river, the three shapes, the map-parameter names, `findStartSite` and the flood rule are unchanged.

### The bands, from the river outward

`generateLand(p, seed)` returns the map and, for each tile, its band (`Band`); `generateMap` returns the map alone. Heights are in cubits above low water.

| Band | Where | Height | Terrain |
|---|---|---|---|
| Crest of the bank | the bank, all but its last two tiles | 17.5 to 18.25, level along the river with a slow swell | soil |
| Slope of the bank | the last two tiles of the bank | 16.5, then 15.5 | soil |
| Basin | from the bank's foot to the back marsh | `10 + 5 * t^1.8`, where `t` is 1 at the bank's foot and 0 at the desert's foot: 15 falling to 10 | soil |
| Back marsh | the lowest strip at the desert's foot; `marsh` sets how much of the valley's length has one (at most a quarter of the plain, at most 3 tiles) | 8 to 9.5 | marsh |
| Flood channel | one row (two on a plain of 20 or more) from the river to the foot of the desert | 8 to 9 | marsh |
| Desert | beyond the plain | 18 rising to 26 | sand |
| Rock | beyond the desert | 30 and more | rock |
| Settlement mound | on the bank, at the water's edge | 20.25 at the rim, 21 at the core | soil |
| Rises (`mounds`) | inside the basin, 3 to 5 tiles across | 19 to 21 | soil |

The bank is `B = clamp(round(plain * 0.3), min(4, floor(plain / 2)), 8)` tiles wide, and the crest is `B - 2` (at least 1). A plain narrower than 3 has no channel; a plain of 2 keeps a one-tile bank.

The lake's basin (9 to 12 cubits) and its ridge (18 to 19), and the delta's two branches, are as before. The land between the branches is now low: a bank tile of 11 to 12 cubits along each branch, 10 to 11.5 inside, and reeds in the middle where it is 7 tiles wide or more. An ordinary flood covers it.

### How the channels are placed

- Each side of the river with a plain of 3 tiles or more gets channels, one every 14 to 20 rows (the gap is drawn afresh for each), so every such side has at least one.
- A channel runs straight through the bank, then wanders by at most one row at a time across the basin, and ends in the back marsh or at the desert's foot. It keeps clear of the settlement mound.
- Its bed is 8 to 9 cubits, so its sill is never above 9: the basin behind the bank starts to fill when the river passes 9 to 10 cubits, long before the crest (17.5) is overtopped.
- After the channels are cut, any basin tile that water could reach only at more than 2 cubits above its own height is raised to that level less 2 (`fillHollows`). So no part of the basin is stranded behind higher ground: every basin tile below 15 cubits is under water when the river stands half a cubit above it, or a little more.
- A dike across a channel shuts its basin off (tested), and a canal dug through the dike or the bank lets the water in again.

### The settlement

- The mound is measured from the water in each row, so it follows the bank and always touches the river. `findStartSite` finds its 3 by 3 site there; the nearest tile of the site is at most 4 tiles from the river.
- `newGame` now lays a first street of 6 road tiles from the town centre's yard straight away from the river. Without it the first homes could wall the yard in against the river: on one of the first twenty seeds tried, only 20 of 24 people were housed.
- First homes are scored so that they stand on ground an ordinary flood does not reach (the mound, then the crest), before the gap to the centre counts. They are full: five people each, the last one taking who is left.

### The flood on this land

No rule of `flood.ts` had to change for the land. Measured by the tests on 20 seeds and on narrow (8 and 6), default (18 and 12) and wide (28 and 22) plains:

| River peak | Basin under water | Asked |
|---|---|---|
| 10 cubits | under 10% | almost none |
| 12 cubits | 52% to 68% | about 60% |
| 13 cubits | 67% to 83% | about 75% |
| 14 cubits | 80% to 96% | about 88% |
| 15.5 cubits | all of it | all |
| 17.5 to 18.5 | the crest goes under somewhere in this range | the same |
| 19.5 and the highest flood | the mound is dry | the same |

The ranges are the tolerance the tests allow (8 points), not a spread I saw.

### What the tests prove (`tests/unit/core/c1-mapgen.test.ts`, 33 tests)

- Every property under "What the land must do", on 20 seeds and the three plain widths: the shares above; a level crest that goes under only between 17.5 and 18.5; the slope; the basin sloping down away from the river; no stranded basin; the order of the bands in every row.
- The bank table: plain 0, 2, 3, 6, 8, 14, 18, 20, 24, 27, 40 gives bank 0, 1, 1, 3, 4, 4, 5, 6, 7, 8, 8 and crest 0, 1, 1, 1, 2, 2, 3, 4, 5, 6, 6.
- Channels: each side with a plain of 3 or more has one and narrower sides none; the spacing; reeds at 8 to 9 cubits; a sill of 9 or less; a wander of one row at most; clear of the mound; a dike shuts the basin and a canal opens it again.
- The mound: at the water's edge, 20 cubits or more, dry at 19.5 and at the highest flood, the site on it.
- Lake and delta still work; 150 random parameter sets give a playable map.
- `c1-determinism.test.ts`: on 20 seeds with 24, 40 and 60 people, every first home is dry at an ordinary flood, everybody is housed, and there is a way out of the yard. `c1-flood.test.ts`: a year's flood of 15 cubits on a generated valley wets through every field it covers and leaves the crest, the mound and the rises dry.

### What a mission author must know

**The crest decides how much town fits beside the river.** A home is 2 by 2 tiles, so a crest of 1 holds none, a crest of 2 or 3 holds one row of buildings, 4 or 5 holds two rows, 6 holds three.

| Plain (tiles) | Bank | Crest | Building plots (2 by 2) on one bank per 100 rows of river |
|---|---|---|---|
| under 3 | 0 or 1 | 0 or 1 | none: only the mound (about 11 plots) |
| 3 to 7 | 1 to 3 | 1 | none: only the mound |
| 8 to 14 | 4 | 2 | about 40 |
| 15 to 18 | 5 | 3 | about 45 (the third tile is too narrow for a second row) |
| 19 to 21 | 6 | 4 | about 80 |
| 22 to 24 | 7 | 5 | about 90 |
| 25 and more | 8 | 6 | about 120 |

Counted on three seeds of a 128-row valley. Channels, the river's bends and the map's ends take the rest. A plot holds 5 people at the first rank and 9 at the third, but wharves, markets and shrines want the same ground: in the scripted town on the development map 17 of the roughly 39 plots on its bank were homes (153 people at the third rank), and the other 20 homes (157 people) stood at the desert's foot round wells.

- **The development map** (64 by 80, plains 14 west and 9 east) has a crest of 2 on both banks: about 39 plots east and 29 west (counted on one seed). The settlement stands on the east bank. A town of 300 does not fit on that bank; half of it lives by wells. A mission meant to be built along the river wants a plain of 19 or more on the settlement's side.
- A plain under 8 gives a crest of 1: nothing but roads, wells and one-tile things fits beside the river outside the mound.
- The crest floods when the peak passes 17.5 to 18.25. With the development mission's flood (mean 15, spread 1.4) that is about one year in 25 at standard difficulty, reckoned from the bell curve of the peaks, not counted in play. A mission with a higher mean or a wider spread floods the bank more often: at mean 16 and spread 1.6, about one year in 6.
- Fields belong in the basin. A flood of 12 waters about 60% of it and one of 13 about 75%; the highest fields, at the bank's foot, are the first a lean flood misses, and a canal from a flood channel along the bank's foot reaches them.
- The basin is under water for most of Akhet and cuts the bank off from the desert: walking through flood water costs more. Services for homes on the bank must stand on the bank.
- Groves grow on the bank and on the desert's margin, alternately. One may stand beside the mound.
- Leave room for rock on the settlement's bank, as before.

### What I saw in the pictures

I drew generated valleys with the game's own renderer (development mission, the full valley and a wide plain; plain view and flood lens at 13 and 16 cubits). The valley reads as one: a pale strip beside the river, wide dark fields behind it, reeds and wet ground at the desert's foot, channels crossing. The flood lens at 13 covers the basin and leaves bank and mound dry; at 16 only the crest stays dry.

**The bank cannot be told from the basin by its own colour.** It differs only while the basin is damp and the bank dry. In the dry months, when the basin has dried, both are the same pale soil, and with no lens on a player cannot see where the dry ground is. The ground art is not mine: see the requests. The rises in the basin show as square patches, as they did before.

`scripts/dev/shot-render.mjs` could not be used for this: it draws the hand-made fixture, which still has the old land, not a generated map.

### Departures from the design

- **Channels wander** by one row at a time across the basin. 5.2 says they run straight; drawn straight they looked like canals.
- **The first street and the scoring of first homes** in `newGame` are additions (see above).
- **The delta's island** is lower than "low silt with a slight bank" might suggest (10 to 12 cubits), so that a flood of 12 covers most of it as the tests for the delta ask.

### Requests

- **Ground art** (`src/art`): give the bank's crest and slope a look of their own (a lighter, drier soil or a different edge), keyed on height or handed a band, so that the dry ground beside the river shows in every season.
- **`src/dev/fixture.ts`** is mine only where a removal forced a change: its land is still the old shape (rising from the river to the desert). Whoever owns the pictures should rebuild it on `generateLand`.
- **`scripts/dev/shot-render.mjs`**: draw a generated map as well as the fixture; take the port from an argument (5179 is written in); remove the `lens-fertility` shot (the lens is gone).
- **`tests/unit/app/session.test.ts`, "takes back a painting"** (line 602): it expects the tile to carry nothing after the undo. The spot it finds now lies in a grove on the bank, so the undo rightly puts the trees back. Compare with the feature the tile had before the road was painted.

## 25 December 2026: a rare unplayable valley, homes off the water, water for placing

- **The rare failure of "give a playable map".** Found by running the property over 73,000 valleys: two failed, both with plains of eight or nine tiles and reeds asked for along the whole length. A tile of reeds is a fifth of so narrow a basin, and only 38% of the plain was left to the flood (the test asks for 40%). The generator now lays reeds along at most six tenths of a valley whose plains average under ten tiles (`marshShare`). The two valleys are kept as fixed tests. No shipped mission asks for more than half, so none of their maps changed.
- **Homes one tile back.** `newGame` marks down a spot at the river's edge, or beside the reeds of a channel, by `AT_WATERS_EDGE`, so that a ring of dike has room. Where the bank is too narrow for that, homes still stand at the water.
- **Water for placing.** A canal is not water for a building made for the river; see `core-rules.md`, same date, 5.
