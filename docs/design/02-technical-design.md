# Civilization of the Nile: technical design

Version 0.5, 24 December 2026. This document is the specification the code is written against. The shared types in `src/core/types.ts`, `src/core/views.ts` and `src/render/types.ts`, the tunable numbers in `src/core/constants.ts` (called `K` below) and the tables in `src/content/` are part of it. If code and this document disagree, fix one of them in the same change.

## 1. Stack

- TypeScript (strict), built with Vite. Interface in Preact (a small library for building screens from components) with plain CSS. The map is drawn on a 2D canvas by our own renderer. Sound is synthesised with the Web Audio API. No runtime dependency other than Preact.
- The Android app is a small Kotlin shell that shows the bundled web build in the system WebView (the browser component built into Android). It asks for no permissions and never touches the network.
- Checks: Biome (lint and format), `tsc`, Vitest (unit and simulation tests), Playwright (browser tests at phone sizes), Android Lint, an emulator test on GitHub Actions.

## 2. Folders and owners

| Folder | Contents | Rule |
|---|---|---|
| `src/core/` | The simulation. Pure functions over `GameState`. | No DOM, no timers, no `Math.random`, no `Date`. |
| `src/content/` | Data tables, missions, English text, history cards. | Data only; no logic beyond tiny helpers. |
| `src/art/` | Procedural drawing of terrain, buildings, people and icons. | Pure drawing onto a canvas context. |
| `src/render/` | Map renderer: camera, caches, layers, lenses, ghosts. | Reads state; never changes it. |
| `src/audio/` | Music and effects. | Reacts to `Fx` events. |
| `src/input/` | Touch gestures and the placement controller. | |
| `src/app/` | Session, game loop, saving, native bridge, self-test. | |
| `src/ui/` | Screens, HUD, panels, styles. | Reads views from `selectors.ts`, sends `Command`s. |
| `src/bots/` | Scripted players for automated playthroughs. | Use only commands and views. |
| `tests/unit/`, `tests/e2e/` | Tests. | |

## 3. Determinism

- One step of the simulation is one day: `stepDay(state, ctx)`. Given the same starting state and the same commands on the same days, the result is identical. Tests and bots depend on this.
- All randomness comes from `state.rng` through `src/core/rng.ts`. Stateless noise for map generation uses a hash of seed and coordinates.
- Iterate buildings in array order and tiles in index order. Never iterate a `Map` or object where order affects results unless the insertion order is itself deterministic.
- `state.fx` and `SimCache` are never saved.

## 4. The day step

`stepDay` runs these in order. Each is `updateX(s: GameState, ctx: SimContext): void` in its own file.

1. `calendar`: `s.day += 1`; at day-of-year 0 run new-year work (flood year, yearly records, trade order counters).
2. `flood.updateFlood`
3. `pathing.ensureCache`
4. `labour.updateLabour`
5. `farming.updateFarming`
6. `economy.updateProduction` (also capacity and spoilage)
7. `construction.updateConstruction`
8. `monuments.updateMonuments`
9. `housing.updateHousing`
10. `maat.updateMaat`
11. `knowledge.updateKnowledge`
12. `trade.updateTrade`
13. `events.updateEvents`
14. `objectives.updateObjectives`

Helper names used below: `doy` = day of the year (0 to 364), `year` = `floor(day / 365) + 1`, `season` = 0 Akhet (doy < 120), 1 Peret (< 240), 2 Shemu (< 360), 3 the five days. `smooth(t) = t*t*(3 - 2*t)`. Heights on the map are quarter cubits: `q = cubits * 4`.

## 5. Rules

### 5.1 River and flood (`flood.ts`)

- **Peak.** `drawPeak` = `mission.flood.script[year - 1]` if present, else `clamp(mean + r * (last - mean) + spread * sqrt(1 - r*r) * K.diffFloodSpread[d] * normal(), K.floodMin, K.floodMax)` rounded to 0.1, where `last` is the peak of the year before (the mean in the first year) and `r = K.floodPersistence` (0.4: good and lean years come in runs, as in the Cairo record). The coming year's peak is drawn into `flood.nextPeak` at `doy == K.forecastStartDay`; at new year `peak = nextPeak` (drawing it then if it is still 0), the old peak is pushed to `history`, `floodDays` is zeroed and the tally reset.
- **Level.** `riverLevel(peak, doy)`: `K.lowWater` before `riseStart`; rises with `smooth` to `peak` at `riseEnd`; holds to `fallStart`; falls with `smooth` to `lowWater` at `fallEnd`; low after.
- **Spread.** Each day, if the level in quarter cubits or `map.rev` changed: breadth-first fill from every `Water` tile through 4-neighbours. A tile is covered if its barrier is below the level. Barrier = `elev`; for a sound dike (`feature == Dike`, `dikeHp > 0`) `elev + K.dikeHeight*4`; for a canal `max(0, elev - K.canalBed*4)`. Buildings do not stop water. Write `map.water`, bump `waterRev` if it changed.
- **Effects, daily.** For each covered land tile: `floodDays += 1` and `wet = min(100, wet + K.soakPerDay)`: the ground takes up water over about twenty days, so land the flood covered only briefly bears less. Tiles within `K.canalSeep` (in both axes) of a covered canal tile: `wet = max(wet, 80)`. (There is no soil fertility: see 5.5.) Dry tiles lose `K.wetDecay` moisture a day on average (use the day number to spread the fraction). A staffed shaduf keeps soil within `K.shadufRadius` at `wet >= K.shadufWet`; one that stands by a canal alone lifts only on days when the canal carries water, and asks for no hands on the others (`economy.hasWaterToLift`). A crop that is `Sown`, `Growing` or `Ripe` on a tile that becomes covered is lost (stage `Empty`).
- **Dikes.** Water passes over a dike as soon as the level is above its barrier. A sound dike next to covered ground with the level at or above its barrier loses `K.dikeBreachDamage` condition a day; at 0 it is breached, holds nothing until rebuilt, and is planned again automatically.
- **Buildings.** A finished or part-built building that is not `floodProof` and has any covered footprint tile loses `K.floodDamagePerDay` condition a day; at 0 it is destroyed (removed; its people become homeless; `fx destroyed`). The town centre and great works are never destroyed by water: their condition stops at 20. A building whose placing rule demands the bank or the marsh counts as flood-proof (`map.standsInFlood`), and the table marks it `floodProof`. A covered store loses `K.floodStoreLoss` of its share of the stock of each class it holds, per day.
- **Forecast.** Null without an active nilometer. With one: from `K.forecastStartDay` the range is `nextPeak` plus or minus a half-width that starts at `K.forecastWide` (half that with `starCalendar`) and narrows linearly to `K.forecastNarrow` by the time the river has done 60% of its rise. The range is shifted by a fixed fraction of the half-width derived from a hash of seed and year, so the true peak always lies inside it and the range does not jitter.
- **Report.** The day after `fallEnd`: count field tiles that were covered or are damp enough to sow (`fieldsWatered`) and those that are not (`fieldsDry`); copy the tally to `lastReport`; log it. `fx`: `floodStart` at `riseStart`, `floodPeak` at `riseEnd`, `floodEnd` with the report.
- **Queries.** `floodReachAt(map, cubits): Uint8Array` (the same fill with no side effects) and `floodHeights(map): Uint8Array` (for each tile the lowest whole cubit from `floodMin` to `floodMax` that covers it, 255 if none; cached per `map.rev`).

### 5.2 Map generation (`mapgen.ts`)

`generateMap(p, seed): MapState`. The river runs from the south edge to the north edge, `riverWidth` tiles wide, wandering with `meander`. The plain is the real one, whose highest ground is beside the river (research document 1, section 3; designer's rulings, last section). Outward from each bank, with `plain` = `plainWest` or `plainEast` (the whole width of the plain on that side):

- **The river bank** (soil): the first `B = clamp(round(plain * 0.3), min(4, floor(plain / 2)), 8)` tiles. All but the last two are its crest, a level top of 17.5 to 18.5 cubits (a slow noise along the valley decides where it is higher and lower, and small noise roughens it); the last two fall on the land side to about 16.5 and 15.5. The crest is where a town stands: a plain 14 tiles wide gives a crest two tiles wide, one of 20 gives four, and one of 27 or more gives six, so a mission that asks for a large town needs a wide plain, a second bank, rises, or homes on the desert edge with wells.
- **The basin** (soil): from the foot of the bank to the foot of the desert, `10 + 5 * t^1.8` cubits, where `t` runs from 1 at the bank's foot to 0 at the desert's foot, with gentle noise of about half a cubit either way (the curve is chosen so that the shares below come out as the research gives them). So the basin slopes down away from the river.
- **The back marsh** (marsh, 8 to 9.5 cubits): patches one to three tiles wide at the desert's foot, along the share `marsh` of the valley's length. (On a valley whose plains average under ten tiles, at most six tenths of the length, or too little black land would be left to feed a town.)
- **Flood channels** (marsh, 8 to 9 cubits, one tile wide, two where the plain is wide): old channels that cut through the bank and run across the basin to its low side, wandering by at most one row at a time (drawn dead straight they looked dug). One about every 14 to 20 tiles of the valley's length, placed by noise, never fewer than one on each side that has a plain three or more tiles wide, and none through the first settlement's mound. They are how the flood reaches the basins: no change is needed in the flood's own rule (5.1).
- **The low desert** (sand, 18 rising to 26), then **rock** (30 or more) to the map edge, as before.

Add `mounds` rises inside the basin (soil, 19 to 21 cubits, 3 to 5 tiles across), `trees` groves on the bank and on the desert margin, `limestone` and `granite` outcrops on rock near the desert (clusters of 6 to 12 tiles). Soil starts at moisture 0; the river is `Water` at height 0. Shape `'lake'` adds a low basin (9 to 12 cubits) west of the plain, separated from it by a ridge of 18 to 19 cubits that a canal can cut; `'delta'` splits the river into two branches in the northern half, and the land between the branches is low silt with a slight bank along each branch. `findStartSite(map)` returns the 3 by 3 spot for the town centre, on a mound raised on the bank: dry (20 cubits or more), soil, as near the river as possible, near the middle of the map's length.

**What the land must do** (tested on valleys with the default parameters and on at least twenty seeds; shares are of basin soil tiles, with a tolerance of eight points): a flood of 12 cubits waters about 60% of the basin, 13 about 75%, 14 about 88%, 15 and a half all of it; at 16 the water stands on the lower slope of the bank; the crest tiles go under only between 17.5 and 18.5; at 10 or less little but the channels and the back marsh is wet. Every basin tile below 15 cubits has a sill (5.1) no higher than its own height plus half a cubit: nothing is cut off from the channels. The town centre's mound is dry at 19.5.

### 5.3 Reach (`pathing.ts`)

- Walking cost to enter a tile: road or sound dike `K.costRoad`; marsh `K.costMarsh`; other land `K.costGround`; covered by water and not a dike: times `K.costFloodedFactor`. River tiles and tiles under buildings cannot be entered. Moves are 4-neighbour.
- All finished docks and ferries are linked: from the walkable tiles around one you may continue from the walkable tiles around any other for `K.ferryCost`.
- For each `ReachId` there is one distance field. Sources are active buildings whose definition lists that id; the walkable tiles around a source's footprint start at cost `(maxRadius - radius) * 2`, where `maxRadius` is the largest radius any definition gives that id. A tile is **in reach** if its value is at most `maxRadius * 2`. For `water`, every land tile next to river water, to a finished canal or to ground the flood is standing on is also a source (radius `K.waterReach`). For `store` use plain distance (start at 0) because the distance itself matters.
- A building's value for a field is the least value over the walkable tiles around its footprint.
- `ensureCache` rebuilds all fields when `map.rev`, `map.waterRev` or the set of active sources changed, at most once per day step and once after each command that changes the map.
- `reachFactor(dist)`: with `g = dist / 2` ground tiles: 1 up to `K.storeNear`; falling in a straight line to `K.storeFarFactor` at `K.storeFar`; `K.storeFarFactor` beyond; `K.storeNone` if unreachable.

### 5.4 Labour (`labour.ts`)

- `workers = floor((people + homeless) * K.workerShare)` minus workers away on expeditions. People whose home is gone work while they wait for a new one: after a flood that took every home, they are the only ones who can build.
- Demand by category. **food**: the fields (below) plus the jobs of finished, switched-on food workplaces. **services**, **crafts**: the jobs of their finished, switched-on workplaces; a workplace whose inputs are not in store asks for none. **building**: for each unfinished site `min(K.siteCrewMax, ceil(workLeft * K.siteCrewPerWork))`, plus `min(60, planTiles * K.earthCrewPerTile)`, plus 2 for each damaged building. **works**: `maxWorkers` of each great work under way that has work today (see 5.8).
- Fields ask for `ceil(sowable * sowWork / 15 + ripe * K.harvestWork / 15 + growing * K.careWork)` hands, but never more than `K.fieldsShareMax` (0.5) of the workers, where `sowWork` is `K.sowWork`, times `K.oxPloughSowFactor` if `oxPlough` is known and a pasture stands.
- A finished workplace that asked for hands, got fewer and stood idle counts the day in `Building.idleDays`; the count goes as soon as it is staffed or asks for nobody.
- A workplace under water (and not flood-proof) asks for none. A workplace asks only for the hands that today's room in the stores can use (`labour.handsAsked`): none when its product has no room, and its card then says so before any word about workers.
- Hands are given in two rounds (`labour.shareOut`). First round: in priority order (rank 1 first), each category gets up to half of what it asks, with two exceptions: the services' excused people (`BuildingDef.excused`: scribes, school, court, physician, guard post, shrine, temple) are served whole in the services' turn, because they are never called up, and called-up great works come after every other category wherever they are ranked, because half of a great crew can be more than the whole town. Second round: what is left, in the same order, until each has all it asked. (Half is the staff a workplace needs to work at all. With a strict order, a town that lost people collapsed whichever category came first.) Great works are served at their rank only if `callUp` is `'always'`, or `'akhet'` and it is Akhet; otherwise they wait for the second round and get what is left after every other category. Inside `services` the oldest buildings are staffed whole (a market with a third of its staff serves nobody); inside the other categories each asker gets the same fraction of what it asked for.
- The default order is services, food, building, crafts, works.
- During a strike only **food** is served.
- Set `staff` on every building and `active` (finished, switched on, `hp > 0`, and `staff >= jobs / 2` or no jobs). Fill `s.labour`.

### 5.5 Fields (`farming.ts`)

- A field tile is any tile with `crop != 0`. Stages: `Empty`, `Sown`, `Growing`, `Ripe`, `Stubble`.
- **Sowable:** stage `Empty` (a field bears one crop a year, as the flooded land did: stubble is not sown again), not covered by water, `wet >= K.sowMoisture`, not before the crop's own season (`sowingFrom`: grain from `K.grainFrom`, day 90, the first of the fourth month of Akhet; flax from `K.flaxFrom`, day 120, the first of Peret), and `doy <= SOW_LAST_DAY` (180), so that the last grain is ripe on day 330, when the river gauges give their first forecast. A field that is damp enough before its season says on its card when the seed goes in. (Until 30 December 2026 seed went in on any day from the new year on, also in the flood; why that changed: `notes/missions.md`, 14.)
- Today's labour-days = `farmHands * productivity` plus the carry in `acc.farm`. Spend first on harvest (ripe tiles, `K.harvestWork` each), then on sowing (`sowWork` each). Both go plot after plot in the fixed order of `src/core/plots.ts`: strips side by side from the third mission on, small uneven patches before it; over the land from north to south, with a front made ragged by chance (up to 12 tiles before or behind). Carry what is left, up to one tile's worth.
- **Sow:** stage `Sown`, age 0, `cropYield = round(10 * base * max(0.5, min(1, wet/80)))` where base is `K.grainYield` or `K.flaxYield`. There is no soil fertility: one crop a year did not exhaust land the flood covered (research document 1, section 9). What the ground gives depends on its moisture alone.
- **Grow:** age rises daily; `Growing` at 10 days; `Ripe` when the crop has had its days (`daysToRipe`): grain `K.growDays` (150), flax `K.flaxDays` (120). A ripe crop that stands more than `K.ripeGrace` days longer loses `K.ripeLoss` of its yield a day. (Until 29 December 2026 both had 105 days, and the harvest fell in the middle of winter; the evidence is in `docs/research/visual/land-plants.md`, what the change did to the missions in `notes/missions.md`, 13.)
- **Harvest:** add `cropYield/10 * reachFactor(store distance at the tile)` of grain or flax to the stores (what does not fit is lost, with an alert); stage `Stubble`; count it in the statistics; `fx harvest` (at most a few per day). The count of fields (`stats.fieldsHarvestedThisYear`, asked by the goal `fields`) starts again when the flood has gone (`NEW_HARVEST_DAY`, day 118), so that a harvest which runs over the new year is one harvest; the amount of the year (`harvestThisYear`) starts at the new year.
- On stubble the age counts the days since the harvest, because it is grazed off and trodden down. After `K.stubbleDays` (85), or under water, it becomes `Empty`; the new year changes nothing on the fields.
- When the river takes ripe corn, the flood's report counts the fields (`ripeLost`) and the log names them.

### 5.6 Stores and production (`economy.ts`)

- `capacity[class]` = sum of `storage[class]` of finished buildings (food times 1.25 with `granaryDesign`). A made food (any food other than grain) may fill at most `K.madeFoodShareMax` (0.25) of the food room, and the made foods together at most `K.madeFoodTotalMax` (0.75), so that the grain harvest always finds room (`economy.madeFoodRoom`). `addStock` adds what fits within those limits and returns the amount added; `takeStock` removes up to the amount asked and returns what it took.
- Spoilage each day: `stock *= 1 - spoil/30` (food spoils half as fast with `granaryDesign`). Stock above capacity loses 2% of the excess a day.
- For each finished, switched-on workplace with `production`:
  `eff = staff/jobs * reachFactor * tools * productivity * admin * hp/100 * seasonal * special`, and 0 if under water and not flood-proof.
  - `tools` = `1 + K.toolsBonus` (plus `K.bronzeBonus` with `bronze`) if the definition has `usesTools` and tools are in store, using up `K.toolWear * staff` tools a day; otherwise 1.
  - `admin` = `1 - K.adminOverPenalty * clamp((load - capacity) / capacity, 0, 1)`.
  - `special`: quarry gives 1 granite a day if its footprint covers granite, else its listed limestone; woodcutter times `min(1, treesWithin5 / 8)`; hunters times `clamp(1.2 - people/150, 0.2, 1)`; date grove gives nothing until it is 730 days old (`timer`).
  - Discoveries: potter output times 1.5 with `pottersWheel`; brickyard times 1.5 with `brickMoulds`.
  - Cycles today = `eff / days`, limited by inputs in store and by room for the outputs. Consume and add. `b.eff = eff`; `b.buf` = cycles done today divided by cycles wanted (1 if it wanted none).
- Scribes, school and temple have inputs and no outputs; `buf` tells how well they are supplied.

### 5.7 Building, earthworks and repair (`construction.ts`)

- Today's labour-days = `buildHands * productivity * tools`. Spend in this order:
  1. **Repair** damaged finished buildings not under water: `K.repairWorkPerHp` labour-days and `K.repairBrickPerHp` mud bricks per point (without bricks, at half speed).
  2. **Sites** in array order: if not `paid` and the stores cover the cost, take it and set `paid`; if they do not, skip it and raise `noMaterials`. Add `spent / buildWork` to `built`; at 1 it is finished (`fx built`, bump `map.rev`). Sites under water wait, unless the building is flood-proof.
  3. **Earthworks:** planned tiles in index order; when a tile's `planWork` reaches 0 the feature is finished (a dike gets `dikeHp = 100`; a breached dike is repaired the same way by planning it again automatically).
- A building with `buildWork == 0` is finished when placed.

### 5.8 Great works (`monuments.ts`)

- A great work is a building whose definition has `monument: true`; its stages are in `content.monuments`. `built` is overall progress by labour-days and reaches 1 when the last stage ends.
- Hands: `worksHands` shared between unfinished, switched-on great works in proportion to `maxWorkers`, never more than `maxWorkers` each. A work that can neither haul today (nothing it still lacks is in store) nor build (the delivered materials are used up) asks for nobody and eats no rations; its card says what it waits for.
- Rations: need `hands * K.rationsPerWorksDay`; take what there is. With paid share `p`, work factor = `K.unpaidWorkFactor + (1 - K.unpaidWorkFactor) * p`. If `p < 1` set `events.flags.unpaidDay = day`.
- Labour-days today `L = hands * productivity * factor * tools`. First **haul**: for each material still missing for the stage, move up to `K.haulPerDay * reachFactor(store distance) * (1 + K.sledgeBonus with sledge)` units per labour-day from the stores to `delivered`. Then **build** with what is left: `stageWork += rest * (1 + K.rampsBonus with ramps)`, but never beyond `stage.work * min(delivered/needed over the stage's materials)`.
- Stage complete when the work is done and everything is delivered: next stage (`fx stage`, log). After the last: `built = 1`, `fx monument`, `maat.lasting += def.maat`.

### 5.9 Homes and people (`housing.ts`)

- `kinds` = number of foods with more than `0.5 + people * K.foodPerPersonDay * 3` in store.
- For each finished home, with reach read at the building:
  - **Food access:** a working granary, the town centre or a working market in reach gives every food in store. Each person eats `K.foodPerPersonDay` a day, taken from the foods in store in proportion to the amount of each.
  - **Needs met today:** `water` (in reach); `food1` (ate today); `food2`, `food3` (market in reach and `kinds` at least 2, 3); `pottery`, `linen`, `rations` (market in reach and the good in store); `fine` (market in reach and jewellery or incense in store); `shrine`, `temple`, `court`, `physician`, `school` (in reach).
  - **Use:** a home at a level that has the need uses `K.potteryPerHomeDay`, `K.linenPerHomeDay`, `K.finePerHomeDay` a day and `K.rationsPerPersonDay` per person.
  - **Improve:** if the level is below the mission's `maxHouseLevel` and every need of the next level is met, count up; after `K.upgradeDays` days, if the stores hold the upgrade cost, beyond what the dearest journey the king's office could send would take (`goodsKeptForJourneys`), and no unpaid site is waiting for one of those materials, take it and raise the level (`fx upgraded`).
  - **Decline:** if a need of the present level is unmet, count down; after `K.declineDays * K.diffPatience[d]` days lower the level by one (`fx declined`); people above the new capacity become homeless. While any home has lacked a need of its level for more than a third of that time, the alert `decline` names the need most homes lack. At level 1 with no water or no food the home loses one person every 3 days.
- **Arrivals:** if there are free places in homes that have water and food, `foodDays >= K.arrivalMinFoodDays` and ma'at at least `K.arrivalMinMaat`: add `(K.arrivalBase + people * K.arrivalPerHead) * maat/60` to `s.arrivals`; whole people move in, homeless first (`fx arrivals`).
- **Hunger:** if there is no food at all in store, `hunger += 1` (and count the day in the year's statistics); after `K.leaveHungerDays` days `ceil(people * K.leaveShare)` people leave each day. Otherwise `hunger = 0`.
- Homeless people leave after `K.homelessLeaveDays` days without a place.
- `s.people` = people in homes. `foodDays` = total food in store divided by `people * K.foodPerPersonDay` (999 if no people).

### 5.10 Ma'at (`maat.ts`)

Target = `clamp(50 + sum of parts, 0, 100)`; the value moves `K.maatDrift` a day towards it.

| Part | Rule |
|---|---|
| food | Hungry: -30. Otherwise by `foodDays`: 120 or more +12; 60 or more +8; 30 or more +2; 10 or more -6; fewer -15. |
| homes | `(average level - 1) * 4` minus `25 * homeless share` minus `15 * share of homes below 60 condition`. |
| gods | `10 * share of people with a shrine in reach` + `4 * how well temples are supplied` (the average over temples that are switched on) + the festival glow; -6 if the settlement is a village or more and has no shrine. |
| justice | From village up: `6 * share of people with a court in reach`. -8 if call-up is `'always'`. -12 if rations went unpaid in the last 10 days. |
| burial | From village up: +4 if at least half the people have a cemetery in reach, else -5. |
| order | `-20 * share of buildings damaged`; -4 if administration is over capacity. |
| works | `maat.lasting`. |
| events | Sum of temporary modifiers (each has days left). |

- `productivity = K.productivityMin + (K.productivityMax - K.productivityMin) * value/100`.
- **Strike:** if the value is below `K.strikeBelow`, each day a 5% chance of a stoppage of `K.strikeDays` days.
- **Festival** (command): needs a shrine or temple; at least `K.festivalGap` days since the last; costs `people * K.festivalCostRations` rations (half during the five days), or one and a half times that in grain if rations are short. Sets the glow to `K.festivalMaat`, fading in a straight line over `K.festivalFade` days.

### 5.11 Scribes and knowledge (`knowledge.ts`)

- Administration: capacity = `K.adminBase + K.adminPerOffice * sum over scribes' offices of (staff/jobs * buf)`; load = sum of `adminLoad` of finished buildings + field tiles times `K.adminFieldLoad`.
- Points per day = `K.knowledgeBase + people * K.knowledgePerHead + K.knowledgePerSchool * sum over schools of (staff/jobs * buf)`.
- `research` needs the discovery to be offered by the mission, its prerequisites known and the points in hand.

### 5.12 Trade and expeditions (`trade.ts`)

- A partner visits every `every` days once a dock is active (and its discovery, if any, is known). On a visit, with a budget of `capacity` deben (times 1.5 with `plankBoats`): first sell, for each export order the partner buys, everything above the level to keep, at `value * multiplier` (10% better with `weights`); then buy, for each import order the partner sells, up to the yearly amount, as far as deben, budget and store room allow (10% cheaper with `weights`). Log a summary. Order counters reset at new year.
- An expedition needs the office, the discovery if any, the stage of a great work that it serves if any (`needsStage`), free workers, the rations and the materials. Its workers are away until it returns. Its outcome is fixed when it sets out: poor (half) with probability `risk * K.diffFloodSpread[d]`, else full. On return the goods are added and it is logged.

### 5.13 Events (`events.ts`)

- **Requests:** arrive on their day; the player hands the goods over with the `request` command. Met in time: the reward. Missed: the penalty as a ma'at modifier lasting 120 days.
- **Cards:** fixed-day cards appear on their day; chance cards (from the mission and from `content.cards`) are tested once a year on a day picked at new year. Only one card waits at a time; others queue. The `card` command applies the chosen option; an option whose cost cannot be paid is not possible.
- **Alerts:** rebuilt every day from the state (see `AlertKind`), most serious first, at most six. `noWorkers` waits until some workplace has stood idle for want of hands for `K.shortOfHandsDays` (10) days running, and goes the day it is staffed. The `decline` alert carries the need most homes lack in `Alert.need`; `alertLine(alert)` turns any alert into a text key with its arguments.
- **Log:** the last 100 entries.
- **Tutorial:** if the mission has steps, advance when the present step's condition holds. `built` waits for a finished building, `placed` for a site set out (a great work takes years to finish).

### 5.14 Goals, standing and the end (`objectives.ts`)

- Standing (rank): the highest `r` with `people >= K.rankPeople[r]` and `prestige >= K.rankPrestige[r]`; prestige = sum over homes of the level's prestige + sum over finished buildings of their prestige.
- Each `GoalDef` kind is evaluated as its comment in `types.ts` says; `progress` is a fair 0 to 1 measure for display. A `before` goal fails for good once its year has passed.
- **Won** when every goal in `goals` is done (`fx won`); play may continue. **Lost** if nobody is left after day 60, if `lastYear` passes without a win, if ma'at stays at 3 or below for 90 days (unless the mission says `maatNeverLoses`, as the valleys of free building do), or if a main goal fails (reasons `empty`, `time`, `maat`, `goal`; the heads-up view carries the reason, and `GoalView.failed` marks the goal).

### 5.15 Commands (`commands.ts`)

`applyCommand(s, ctx, cmd): Verdict` checks, then changes the state. `checkPlacement` and `checkPaint` do the checks only, for previews.

- **place:** the mission allows it; discovery and standing are met; not a second unique building; the footprint is on the map; every tile has an allowed terrain, no building, no plan, no canal or dike, and is not under water; the placement rule holds (`besideWater`: the river; `besideWaterOrMarsh`; `besideMarsh`; `waterWithin`: the river or a finished well, and a canal only with `canalCounts`, which the shaduf alone has; `onDeposit`; `nearFeature`). Warnings, which do not prevent it: `floodRisk` (some footprint tile floods at the mission's mean peak plus one spread, and it is not flood-proof), `farFromStore`, `noMaterials`, `noWorkers`. Placing clears roads, trees and field marks under the footprint.
- **paint:** `road` on any land tile with no building or canal (done at once); `grain`, `flax` on soil with no building, road, dike, canal or plan; `dike`, `canal` (no discovery is needed) on soil, sand or marsh with no building, as a plan needing `K.dikeWork` or `K.canalWork` labour-days; `erase` removes roads, field marks, plans and finished dikes and canals.
- **demolish:** not the town centre and not a finished great work; returns `K.demolishRefund` of the cost if it had been paid.
- The others (`pause`, `priority`, `callUp`, `research`, `order`, `expedition`, `festival`, `card`, `request`, `tutorialNext`) are as described in their sections.

### 5.16 Starting and saving (`sim.ts`, `save.ts`)

- `newGame(content, missionId, difficulty, seed?)` returns `{ state, ctx }`: generate the map; place the finished town centre at the start site; stock = the mission's starting stock times `K.diffStartStock[d]`; place finished rank-1 homes close by for the starting people (five each, all that a first-rank home holds) joined to the centre by road, across a flood channel if need be, and one tile back from the river and from the reeds of a channel wherever the bank gives a plot there as dry, so that a dike can ring them; ma'at at `K.maatStart`; draw the first peak and run the flood alone, day by day, up to `start.startDay` (default 95) so the land is wet and silted when play begins.
- `makeContext(content, state)` rebuilds the context after loading.
- `serialize(state): string` gives JSON with typed arrays run-length encoded and base64'd; `deserialize(text, content): GameState` checks `v` and rebuilds. Unknown versions are refused with a clear error.

### 5.17 Views (`selectors.ts`)

One function per view type in `views.ts`: `hudView`, `buildOptions`, `paintOptions`, `buildingView`, `tileView`, `labourView`, `maatView`, `stockView`, `goalViews`, `knowledgeView`, `tradeView`, `cardView`, `requestViews`, `tutorialView`. They take `(s, ctx)` plus an id where needed, and never change the state. `perMonth` in `stockView` is the net change over the last 30 days, kept in `acc`.

## 6. Drawing the map

- The view is from above and slightly in front. Ground tiles are squares of `TILE` world pixels; a building stands on its footprint and rises up the screen, hiding part of what is behind (north of) it.
- Layers, back to front: ground (terrain, shore, height shading); field marks and crops; canals, dikes, roads, plans; river and flood water with moving ripples; shadows; things that stand up, sorted by the south edge of their footprint (trees, buildings, great works, people, boats); lens tint; ghost; effects (sparkles, dust, floating numbers).
- Ground is cached in chunks of 16 by 16 tiles and redrawn only when `map.rev` or `cropRev` changes; water is drawn over it each frame from `map.water` with a cheap animated pattern. Building sprites are cached per type, level, stage and zoom step.
- The camera never shows more than a small margin beyond the map. Zoom from `ZOOM_MIN` to `ZOOM_MAX`; device pixel ratio is capped at 2, and at 1 on a machine that turns out to have no graphics chip (`notes/pictures.md`, "The pace").
- Every building type must be recognisable at zoom 1 on a phone and distinct in silhouette, not only in colour.
- Reduced motion switches off ripples, sways and walking figures.
- Target: 60 frames a second on a mid-range phone, never under 30 on a low-end one, on a map of 96 by 128 tiles with 400 buildings.

## 7. App and interface

- `Session` (in `src/app`) owns the state and context, runs the loop (a day every 0.9 s (`DAY_MS = 900`) divided by the speed: 1, 3 or 8; 0 = paused), applies commands, autosaves at each new season and when the app goes to the background, and exposes a change counter the interface subscribes to.
- The interface reads views a few times a second, not every frame.
- Saves: one autosave and three named slots per device in `localStorage`, plus export to and import from a file through the native bridge (or a download and file picker in a browser).
- Native bridge (`window.NileNative`, present only inside the Android app): `platform()`, `appVersion()`, `insets()`, `haptic(kind)`, `keepScreenOn(bool)`, `exportFile(name, text)`, `importFile()`, `exit()`. The app calls back into `window.__nile`: `onBack()` (return true if handled), `onPause()`, `onResume()`, `setInsets({top,right,bottom,left})`, `onExportResult(bool)`, `onImportResult(base64 or null)`.
- Self-test: opened with `?selftest=1`, the app starts the first mission, plays a fixed script of commands through two game years at full speed, draws frames, saves and reloads, checks invariants, and writes one console line `NILE_SELFTEST PASS {json}` or `NILE_SELFTEST FAIL {json}`. The emulator test waits for that line.
- All text comes from tables in `src/content/text/` by key; nothing shown to the player is written inline in components.

## 8. Tests

| Layer | Tool | What it proves |
|---|---|---|
| Rules | Vitest | Each system's rules on small hand-made maps |
| Properties | Vitest and fast-check | No negative stock, people conserved, same seed gives same result, save and load round-trip |
| Playthroughs | Vitest with bots | Every mission can be won by a simple strategy within its time; no dead ends |
| Browser | Playwright, phone sizes, portrait and landscape | The app starts, a mission can be played by touch, no console errors; screenshots |
| Android | Lint; APK checks; emulator self-test | The packaged app starts and plays on Android |

## 9. Budgets

- The build at most 20 MB of pictures and letters, 4 MB of bodies, 1 MB of voices and 2.5 MB of scripts (about 0.7 MB as they
  come over the line); release APK under 25 MB. `npm run build` and `scripts/ci/check-apk.sh` refuse more. (Before the painted
  pictures, the living town and PixiJS: a web bundle of 1.5 MB, an APK of 3 MB.)
- Start to title screen under 2 seconds on a mid-range phone.
- A day step under 4 ms on a mid-range phone at 400 buildings.
