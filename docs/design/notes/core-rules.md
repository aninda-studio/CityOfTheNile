# Core rules: the designer's rule changes

Package: the nine rulings listed under "Still to make" in `designer-rulings.md` ("Rule changes for the
core", 24 December 2026), made in `src/core` as the technical design (sections 5.1 to 5.10 and 5.14)
words them. Written for the designer, the integrator and the people building the interface.

All figures come from `npx vitest run tests/unit/core` on 24 December 2026: 25 files, 677 tests, all
passing.

## 1. The rulings accepted as the integrator built them

Checked against the code, nothing changed: sharing in two rounds, services staffed whole, the fields'
half (`labour.shareOut`, `K.fieldsShareMax`); no hands for a workplace with no room
(`labour.handsAsked`); a quarter for each made food (`economy.madeFoodRoom`); flood water as water
(`pathing.seedOpenWater`); bank buildings spared by the flood (`map.standsInFlood`); a town at 200
prestige (`K.rankPrestige[2]`); dikes overtopped and damaged, the town centre and great works stopping
at condition 20 (`flood.ts`). Code and design agree on each.

## 2. The nine rulings

**1. Homes eat what the stores hold (5.9).** `housing.foodsFor`: a working granary, the town centre or
a working market in reach gives every food in store. Before, a granary gave grain alone. The market is
still what makes a second and third food, and household goods, count for better homes. The home card no
longer says "A granary gives only grain" (`line.adviceGrainOnly` is removed from the text table), and
the granary's description now reads "Stores food, and gives every food in store to homes within reach."
Tests: `c1-homes` ("eats when the stores hold only fish…", "…by the town centre alone…"), `c1-village`
("feeds a home on fish from a granary…").

**2. People eat in proportion to what is in store (5.9).** `housing.eat` takes from each food the same
share of what is there, so every food lasts as long as the others. Tests: `c1-homes` ("eats every food
in proportion…", "takes little of a scarce food…", "keeps its second food for as long as the first…":
300 grain and 20 fish, six people in a mud-brick house, played until a third of the food is left, with
no day without a second food and nobody turned out).

**3. Grain always has room for a quarter (5.6).** `K.madeFoodTotalMax = 0.75`. `economy.madeFoodRoom`
is now the smaller of the food's own quarter and what is left of the three quarters for all made foods
(`economy.madeFoodTotalRoom`). `addStock` applies both limits, as the design says, and the labour step
counts the shared room down across workplaces (`labour.shareWanted`). Made food means every good in the
food stores except grain: fish, vegetables, meat, dates, and bread and beer. Tests: `c1-production`
("keeps a quarter of the food stores for grain…", "four kinds of made food working all year…"),
`c1-labour` (two tests on hands asked).

**4. Sites before home improvements (5.9).** `housing.goodsSitesWaitFor` lists the materials of every
unpaid site that is switched on; a home whose improvement costs one of them waits
(`housing.sitesComeFirst`). The home's card says so: `line.adviceSitesFirst`. Tests: `c1-homes`,
"homes: building sites come before improvements" (six tests; with five bricks a day the granary site is
paid on day 6 and the first home improves on day 8).

**5. An idle great work asks for nobody (5.8).** `monuments.hasWorkToday`: something it lacks is in
store, or the materials on site allow more building. Without either it asks for no hands
(`labour.handsAsked`, `monuments.worksDemand`, `monuments.crewsToday`), eats no rations, and is not
marked as unpaid. Its card says `line.adviceWorkWaits` with the material. Tests: `c2-monuments`, "great
works: nothing to haul and nothing to build" (seven tests), `c1-labour` ("calls nobody to a great work
that waits…"), `c1-village` (the card).

**6. A failed main goal ends the mission (5.14).** `objectives.lossToday` returns `goal` when a main
goal can no longer be reached (its year has passed, or its request was missed); a mastery goal failing
ends nothing. Added to the interface of the core, as the ruling names: `LossReason` in `types.ts`
(`'empty' | 'time' | 'maat' | 'goal'`), `HudView.lossReason` (null unless lost), `GoalView.failed`.
The sentence for each reason is `log.lost.<reason>`; `log.lost.goal` is new. If the last year passes on
the same day, the reason given is `time`. Tests: `c2-objectives`, "losing" (six new tests).

**7. A warning before homes fall back (5.9).** New alert `decline` (`events.declineAlert`), shown while
any finished home has gone without a need of its rank for more than a third of the time it takes to
fall (10 days at standard, 15 gentle, 7.5 hard). `n` is the number of such homes, `tile` the first home
that lacks the need named, and the new optional field `Alert.need` the need most of them lack (the
more basic need where two are lacked alike). It ranks just below `homeless`. `K.homelessLeaveDays` is
30. Tests: `c2-events` (four tests), `c1-homes` ("warns from the eleventh day, falls back on the
thirtieth, and those turned out wait thirty more").

**8. The gods' share of ma'at (5.10).** `maat.templeSupply` averages over finished temples that are
switched on. Tests: `c2-maat` (two tests).

**9. The table says what the rule does.** `brickyard` is marked `floodProof: true`; it was the only
bank building without the mark. A site of a flood-proof building is paid for and built in any water
(`construction.siteHeldByWater`), and its card no longer says it must wait for the flood to fall.
Tests: `c1-construction` (three tests, one of them over every bank building in the table),
`c1-village` ("a dock ordered just before the flood").

## 3. Added to what the core exports

Nothing was renamed or removed. Added: `LossReason`, `Alert.need` (optional), `AlertKind` member
`decline`, `HudView.lossReason`, `GoalView.failed`, the constant `K.madeFoodTotalMax`, and one helper,
`alertLine(alert)`, exported from `src/core/index.ts`. It turns an alert into a line of text
(`alert.<kind>` with `{n}` and, for `decline`, `{need}` as `need.<id>`), so that the interface need not
know which alert carries which value. The helper is not named by a ruling; it is there because the
ruling asks the alert to name a need.

`src/core/needs.ts` is new: the bits of the needs and the people's patience, shared by the homes and the
alerts (`events.ts` must not import `housing.ts`). `housing.ts` still exports `needsMask`, `needMet` and
`declinePatience`.

## 4. Text

New file `src/content/text/core-rules.en.ts`, merged in `index.ts`: `alert.decline`, `log.lost.goal`,
`line.adviceSitesFirst`, `line.adviceWorkWaits`. In `core-land.en.ts`: `b.granary.d` corrected,
`line.adviceGrainOnly` removed.

## 5. Existing tests whose expectations changed

Each because a ruling changed the rule; none loosened.

- `c1-homes`: a granary gives every food (was grain alone); eating is in proportion (was equal parts);
  the homeless wait 30 days (the test reads the constant; its title and a check of the figure changed).
- `c1-production`: "adds only what fits": bread and beer are added up to a quarter of the food stores
  (150 of 600), not 600, because `addStock` now applies the share of made food.
- `c1-village`: the card of a waiting great work says `line.adviceWorkWaits` (was
  `line.adviceWorkGood`, which is still shown when the crew has other materials to haul); the card of a
  home by a granary with fish only shows a fed home; the list of alerts gains `decline`; the file reads
  the land table and the new rules table together.
- `c2-monuments`: two tests of the crews give the stores mud bricks, so that the White Walls have
  something to haul and ask for hands.
- `c2-objectives`: "before: fails for good once its year has passed" now ends with the mission lost.
- `c3-text`, `text-keys.ts`: the new alert, the four reasons for a loss, alerts read through `alertLine`.

## 6. The integrator's whole-game town

`c3-town.test.ts` passes unchanged; no number had to be adjusted. The towns are larger and steadier
than in `core-integration.md` (which still holds the old tables). Standard difficulty now:

```
year  people  workers  food days (least)  maat  homes by rank 1-5   flood  harvest  hunger days
   1     118       59                130    81         2 19 0 0 0    14.8      905            0
   2     224      112                102    87        5 19 10 0 0    15.1     2331            0
   3     285      142                112   100         3 2 29 0 0    14.6     2206            0
   4     285      142                118    91         3 2 29 0 0    12.2     1476            0
  12     285      142                193    97         3 2 29 0 0    14.9     2661            0
```

Years 5 to 11 are the same as year 4 in people and homes. Gentle ends at 277 people (was 242), hard at
254 (was 279). On hard, year 4 no longer falls from 251 to 180 people: homes keep their second food
through the lean flood. `stepDay` averages 0.54 ms over the run (worst 4.0 ms).

## 7. For the designer

1. **A flood-proof building still cannot be placed on covered ground.** Section 5.15 refuses any
   footprint tile under water, for every building. So a wharf, a dock or a brickyard ordered before the
   flood is now built during it, but none can be ordered on a low bank while the river stands over it
   (roughly days 35 to 90 of an ordinary year for a bank at 11 cubits). I left 5.15 as written. If that is a trap too, the change is
   small: let `checkPlacement` skip the test for buildings that stand in the flood.
2. **"Kinds of food" still has its threshold.** A food counts as a kind only above half a unit plus
   three days' food for everyone (5.9, unchanged). With eating in proportion a scarce food now lasts as
   long as the plentiful one, but a food that falls under that threshold stops counting while some of it
   is still in store. That happens only when all food is running low together.
3. **Sites first is read broadly.** Any unpaid, switched-on site whose cost includes a material of the
   improvement holds the homes back, whether or not that material is the one it is short of. A granary
   site short only of wood therefore also keeps homes from spending mud bricks, and the bricks pile up
   until the wood comes. The player can free the homes by switching the site off. A narrower rule (homes
   may take what is left after the waiting sites' needs are set aside) would avoid this; it is more than
   the design says, so I did not make it.
4. **A great work with a trickle of stone works every other day.** The labour step judges at dawn,
   before the day's production. With a quarry as the only source, the crew hauls everything on one day,
   finds the stores empty the next morning and stays at home, and is called again the day after. Rations
   are eaten only on the days worked.
5. **Trade obeys the shares of made food.** Because `addStock` applies them, a trader's fish or bread is
   bought only up to the quarter (and the three quarters in all), in whole units.
6. **The decline alert includes reed huts**, as the design says "any home". A hut that has gone without
   water for ten days raises it beside `noWater`, so two alerts can speak of the same homes.
7. **An ordinary site on the flood plain is swept away**, paid or not, after ten days under water (the
   existing rule of 5.1 for part-built buildings). "Sites under water wait" therefore holds only for
   short floods. Seen while testing ruling 9; not changed.
8. **The mastaba ruling added after the fact-check** (brick, wood and reeds, no stone) is a change to
   `src/content/monuments.ts`, which is not in this package. It is not made. The town test asserts a
   finished mastaba and should be run again when it is.

## 8. Requests for files I do not own

- **Interface:** show alerts with `alertLine(alert)` and `tr(line.key, line.args)`; a bare
  `tr('alert.decline', { n })` leaves `{need}` on the screen. On the end screen show
  `tr('log.lost.' + hud.lossReason)`. In the goals panel mark `GoalView.failed`.
- **`docs/design/02-technical-design.md`:** 5.4 still says the great works ask for "`maxWorkers` of
  each great work under way"; it should add "that has work today" (5.8 already says so). 5.13 could name
  the `decline` alert and `Alert.need`. 5.15: see point 1 above.
- **`docs/design/notes/core-integration.md`:** the yearly tables in section 4 and the two "known issues"
  about equal shares and homes falling back are out of date; section 6 above has the new figures.
- **`src/content/monuments.ts`:** the mastaba's stages, as the designer's later ruling asks.

## 24 December 2026: the last corrections to the rules

After the designer's ruling on the research ("After the synthesis of the research" in `designer-rulings.md`). The land itself is in `core-land.md`, under the same date. Sections 1 to 8 above are as they were; where this section says otherwise, this section holds.

### 1. Placing by the water

A building made for the water (whatever `standsInFlood` says: the fishing wharf and the reed cutter among them) may be placed on its bank or marsh while the flood stands over the spot. Every other building is still refused there with `underWater` (`commands.ts`, `footprintTileWhy`). Tested in `c1-commands`.

### 2. No soil fertility

Removed: the `fert` array of the map (state, `MAP_ARRAYS`, saving and loading), its starting value in map generation, the flood's silt (`K.siltPerDay`), the silt beside a canal, what a crop took (`K.cropFertilityUse`), fallow recovery (`K.fallowRecovery` and the daily pass over bare tiles), `fertility` in `TileView`, the two text lines that named it, the `'fertility'` lens (`Lens` is now `'none' | 'flood' | 'water' | 'reach'`), `fertilityBand`, `NOT_SOIL` and the lens's palette. Nothing named fertility or fert is left in `src/core`, `src/content` or `src/render`.

- **`SAVE_VERSION` is 2.** A save of format 1 is refused with the existing sentence ("This saved game was made by a different version of the game (save format 1; this game reads format 2). It cannot be loaded.").
- **Yield** is `round(10 * base * max(0.5, min(1, wet / 80)))`: moisture alone. Grain gives 6 a tile and flax 4 in soil of moisture 80 or more (the test farm's 4.2 was fertility 70).
- **Soaking (a departure from 5.1).** 5.1 says a covered tile has `wet = 100` at once. With that, land the water touched for a day bore a full crop, and the property I was asked to prove ("land covered only briefly bears less") was false. Now a covered tile gains `K.soakPerDay` (5) a day up to 100: sowable after 10 days under water, a full crop after 16. An ordinary flood stands on everything it covers for at least the 17 days the river holds its peak (tested on a generated valley), so the harvest of an ordinary year is unchanged. It bites where water comes late or leaves early: a breach mended, a dike closed, a canal dug in mid-flood. Drying (`K.wetDecay`), canal seepage (80 at once) and the shaduf (70) are as before.
- **The flood report** counts a field as watered if it is sown or damp enough to sow on the day of the report (it was: any day under water, or damp enough).
- **Text:** `line.tileSoil` is "Moisture {wet} of 100. A field can be sown at {need} or more."; `line.fieldUnderWater` is "A field of {crop}, under water. The soil is soaking up the water the crop will live on."
- **Soil tone:** `soilTone(wet)` in `src/art/ground-tones.ts` takes the moisture alone (it took fertility first). I changed it, its two callers and its test because the removal forced it.

The three proofs are in `c1-fields.test.ts`, "the water in the soil is all that counts": a field under a flood of 16 cubits is sown for 6.0 and brings in 6.0 in each of six years running; a field at 12 cubits under floods of 11.5 cannot be sown in any of three years and stays at moisture 0; of four fields under one flood, the one shut off after 4 days cannot be sown, the one shut off after 12 gives about three quarters, and the rim and the low field give the full crop. Two more: the crop does not depend on what grew there before, and bare ground left for 300 days is unchanged in every array of the map.

### 3. Homes

The five ranks hold **5, 7, 9, 12 and 16** people (`src/content/houses.ts`). The first homes of a new game are full, as before: five each, the last taking who is left. The development mission's 24 people now start in five homes with one place free.

### 4. Dikes and canals need no discovery

`basinIrrigation` is gone from `DiscoveryId`, the table and its order, the shaduf's needs (it needs nothing now but its 60 points), the check in `paintToolAllowed`, and the text (`disc.basinIrrigation` and its description). **Sixteen discoveries remain.** The dike and canal tools are refused only when a mission leaves them out. No icon table listed the name.

### 5. Words and water

- **No sentence in the core's text tables contains "deben".** Changed in `core-world.en.ts`, keys unchanged: `goal.exports` ("Sell goods worth {n} measures of grain to traders ({have} so far)"), `goal.before.exports`, `line.card.debenCost` ("Costs {n} measures of grain in trade credit"), `line.card.debenGain`, `log.trade`, `log.tradeSold`, `log.tradeBought`, `log.tradeNone` ("... Check your orders, your trade credit and your store room."). Internal names and numbers are unchanged. I added "in trade credit" to the two card lines: "Costs 70 measures of grain" alone reads as grain taken from the granary, which it is not.
- **A canal gives a home water only while it carries water.** It did not: a finished canal counted all year. `pathing.ts` now counts the river, flood water and any tile under water, and a canal in flow is under water. A home by a canal away from the river needs a well for the dry months. Tested in `c1-reach` (the reach, the tile's card and the home's own need, in the flood and after it; a canal still being dug gives none).
- **A home beside flood water has water** while the water stands there, and not after. This was already so; it now has its test.
- The rule for *placing* a building that must be near water (`isWaterSource` in `commands.ts`) still accepts a canal, flowing or not: I was asked about homes, and left it.

### 6. The whole-game town

It plays on the new land, with the new capacities and no fertility, and all its old thresholds stand unchanged (more than 200 people, rank 2, ten homes at the third rank, three foods, canal, dike, road, school, dock, festival, card, request, mastaba, no refused command). One test was added: the town stands where the land asks.

**Where things stand now** (`town-player.ts`): homes on the crest of the bank north and south of the middle, with a street behind them; wharves at the water's edge in the middle; gardens on the bank's inland slope; stores and workshops on the mound and at the desert's foot behind it; fields in the basin; and, once the bank is full, a second quarter of homes at the desert's foot round wells. Nothing is built across the river.

Every number of the player that changed, and why:

| What | Was | Is | Why |
|---|---|---|---|
| Driest ground asked for homes (`SAFE`) | 19 cubits | 18 | The crest stands at 17.5 to 18.25. At 19 only the mound and the desert qualified, and no home stood by the river. |
| The same for workshops (`FAIRLY_SAFE`) | 18 | 18, now one constant | No change in value. |
| The same for gardens (`GARDEN_SAFE`) | 17 | 16 | Gardens go on the slope (16.5 and 15.5) and leave the two-tile crest to homes and wharves. |
| Rows kept for wharves and workshops (`WORKS_ROWS`) | 7 each way | 14 | On a crest two tiles wide a wharf and a home cannot share a row; seven wharves, a dock and three other bank buildings need the rows. |
| The town's middle (`hub`) | 7 tiles inland of the centre | the centre | The dry ground is the bank now, not the desert's edge. |
| People a home is reckoned to hold | 6, then 7.5 | 7, then 8 | The new capacities (7 at the second rank, 9 at the third). |
| Highest flood level of a flax field | 14 | 15 | The basin behind the town is 4 to 5 tiles wide; too few tiles lie lower. Bare grain fields are also turned over to flax when no free tile is left. |
| When dikes and canals are dug | once basin irrigation was known | from the second year | The discovery is gone; the first year's hands are needed for homes and food. |
| Where the canal runs | cut through the bank, 3 tiles inland | from a flood channel, along the second tile of the basin | A channel already brings the water through the bank; the high fields at the bank's foot are the ones a lean flood misses. |
| Where the dike stands | 9 tiles in mid-field | 11 tiles at the foot of the slope behind the southern homes, with two ends turned in to the crest | It keeps a high flood in the basin off the street behind the homes. |
| Roads | one, along the desert's edge | a street behind the bank homes, and the desert road once homes stand there | The town is a row along the river. |
| Order of discoveries | basin irrigation first | record-keeping first | The discovery is gone. |

No rule and no test threshold was changed for the town.

The town at standard difficulty (people, workers, fewest days of food in store, ma'at, homes by rank, flood peak, grain harvest, days of hunger):

```
year  people  workers  food days (least)  maat  homes by rank 1-5   flood  harvest  hunger days
   1     185       92                104    82         2 25 0 0 0    14.8     1144            0
   2     310      155                 89    93         3 3 31 0 0    15.1     1578            0
   3     310      155                 64    91         3 3 31 0 0    14.6     1541            0
   4     310      155                 79    87         3 3 31 0 0    13.2     1428            0
   5     310      155                 82    90         3 3 31 0 0    14.9     1478            0
   6     310      155                 83    90         3 3 31 0 0    13.9     1498            0
   7     310      155                 78    89         3 3 31 0 0    16.2     1472            0
   8     310      155                 69    83         3 3 31 0 0    15.8     1475            0
   9     310      155                 69    87         3 3 31 0 0    15.1     1474            0
  10     310      155                 70    83         3 3 31 0 0    13.9     1499            0
  11     310      155                 69    83         3 3 31 0 0    14.0     1489            0
  12     310      155                 66    95         3 3 31 0 0    15.8     1474            0
```

It ends with 37 homes (17 on the bank, 20 by wells), 6 wharves, 3 gardens, 227 grain fields and 36 of flax, a canal of 57 tiles, a dike of 13, 117 road tiles, 8 discoveries, rank 2. Gentle ends at 325 people with 35 homes at the third rank. Hard ends at 255: after its lean flood of 12.6 in year 4 the homes move between the second and third rank from year to year (between 0 and 21 at the third), and no year has a day of hunger. `stepDay` averaged about 0.46 ms on this machine (worst about 4 ms).

What the table shows about the land: the town reaches its size in two years, faster than before (118 and 224 people then), because homes on the bank need no well and five to a hut fills quickly. The harvest is smaller (about 1,500, was 2,200 to 2,600): the player has 263 fields, all in the east basin, and no longer sows across the river. The town eats more fish than grain, and its food in store never falls below 64 days.

### 7. Existing tests whose expectations changed

None loosened; each follows a ruling.

- `c1-mapgen`: the band tests rewritten for the new bands (see `core-land.md`).
- `c1-fields`: yields without fertility (6.0 and 4.0 a tile for 4.2 and 2.8); the tests of fertility taken, renewed by silt and recovered in fallow are replaced by the five tests of moisture named above; the small village has ten people.
- `c1-flood`: "silt and moisture" is "moisture": soil soaks day by day, a damp field soaks no faster, a generated valley is wet through where an ordinary flood covers it; the canal moistens and silts nothing.
- `c1-save`: format 1 is refused with the sentence above.
- `c1-homes`, `c1-village`, `c2-events`, `c1-determinism`: the new capacities; five to a first home; one free place at the start.
- `c1-commands`, `c1-village`, `c2-views`: dikes and canals are offered from the first day; sixteen discoveries.
- `c1-reach`: "comes from a finished canal" is now three tests (a canal only while it carries water; not one still being dug; the flood itself).
- `c2-monuments`: three tests were failing before I began, since the mastaba's facade became mud brick, wood and reeds in `monuments.ts`; they now deliver what the table asks.
- `c3-text`: no sentence shows "deben"; the core's own tables name no fertility and no basin irrigation.
- `tests/unit/render/lens.test.ts`, `src/art/ground-layers.test.ts`: the lens and the soil tone without fertility.

### 8. For the designer

- **A second crop in one year.** A field sown by day 95 is cut by day 200 and may be sown again on its stubble if the soil is still at 50: design 5.5 allows stubble to be sown. It gives about 4 of grain against 6 (moisture 53). Before, the fertility a crop took made the second one poor; now only the drying does. History knows one crop a year on basin land. If that is wanted, stubble should not be sowable until the new year: one line in `isSowable`. (Done since: stubble is not sown again. It becomes bare ground 85 days after the cut or under the flood; with grain that takes five months there would be no time for a second crop either.)
- **The crest of the development map is two tiles wide**, and the town outgrows its bank in the second year. See `core-land.md`, "What a mission author must know".
- **5.1 should say** that the ground soaks at `K.soakPerDay`, if the soaking stays.

### 9. Requests for files I do not own

- **`src/bots/duties.ts` line 125 and `src/bots/steward.ts` line 635** still name `basinIrrigation` and no longer compile. The steward should dig without asking for the discovery.
- **`tests/unit/input/placement.test.ts` line 317** pushes `basinIrrigation` into what is known and no longer compiles: delete the line.
- **`tests/unit/app/session.test.ts`, "takes back a painting"**: see `core-land.md`.
- **`src/ui`**: `GroundCard.tsx` filters out a fertility line that the core no longer sends; the filter can go. The lens menu must offer flood, water and reach only (it compiles, so it may be done already).
- **Renderer and art, changed by me because the removal forced it** and so for their owners to look over: `src/render/chunks.ts` (one call), `src/art/ground.ts` (two calls), `src/art/ground-tones.ts` (`soilTone`), `src/art/ground-layers.test.ts`, `src/dev/ground-sheet.ts` (the soil sheet is now one row by moisture), `src/dev/render-page.ts` (the list of lenses), besides the files I was given (`src/render/types.ts`, `src/render/lens.ts`, `src/dev/fixture.ts`, `tests/unit/render/lens.test.ts`).
- **`docs/design/notes/core-play.md` line 46** still says dikes and canals need basin irrigation.

## 25 December 2026: the loose ends of the rules, first half

Where this section says otherwise than the sections above, this section holds.

1. **"No workers".** `Building.idleDays` counts the days a workplace has stood idle for want of hands. The alert waits for ten (`K.shortOfHandsDays`) and goes on the day the place is staffed.
2. **Granaries hold 900** of food (was 600).
3. **The yearly gap in physician and court has two causes.**
   - *Water.* Reeds under water cost twelve steps a tile and a flooded road three, so a home beyond a full channel loses its services (`c1-reach`, "a flood channel between a home and its physician"). The rule stays. `newGame` joins the first homes to the town centre by road, the steward joins every stretch of its streets, and the reach lens says how people cross water.
   - *The call-up.* A great work called up in Akhet is given half of what it asks in the first round, before the services have their second half. Services are staffed whole, oldest first, so the newest physicians and courts close. Measured in mission 8, year 5, day 60: 229 workers, 450 asked by the works, 109 given; the services got 68 of 137; six of seven physicians and courts were shut, and 39 of 52 homes had no physician. This follows from the ruling on sharing in two rounds and was **not** changed: see "For the designer" below.
   - *What water still does.* Homes on the bank whose physician or court stands at the desert's foot lose it while the basin between is flooded: in mission 7, year 4, 6 of 28 homes for the physician and 13 for the court. In mission 8, year 4, with no crews called up, 5 and 6 of 49. In missions 2 to 6 and the development valley 0 to 2 of 30 to 65 (standard, one or two years of each).
4. **First homes one tile back** from the river and from the reeds of a channel where the bank is wide enough (`AT_WATERS_EDGE` in `sim.ts`).
5. **Water for placing.** River only: fishery, dock, ferry, nilometer. Marsh: reed cutter and papyrus maker (the research has papyrus sedge from the marshes). River or marsh: brickyard (mud and water). Lasting water, that is a river or a finished well: garden and date grove. River, well or canal: shaduf, which lifts only while the canal carries water.
6. **Tutorial step `placed`** is complete when a site is placed. Used for the White Walls (m3), the Step Pyramid's site (m4), the temple and the obelisks (m8). Left as "read and continue": m2 "canal" (optional, dry season), m3 "office" (waits for a town), m5 "scale" (advises gathering bread first) and "boats".
7. **Map generator.** See `core-land.md`, same date.
8. **`MissionDef.maatNeverLoses`**: a valley of free building is not lost through ma'at.

### For the designer

- **Should a call-up close the physician?** In Akhet a town with a great work under way can lose half its services at once, for as long as the crews are called. If that is not wanted, the smallest change is to serve the works in the first round only after the services have all they ask; the works would then go more slowly in missions 4, 5 and 8, which would have to be played again. No change was made.

## 25 December 2026: the loose ends of the rules, second half

Where this section says otherwise than the sections above, this section holds. Games and tables: `missions.md` section 12 and `balance.md`, same date.

1. **An expedition can wait for a stage of a great work** (`ExpeditionDef.needsStage`: a great work and the key of a stage). The refusal is `needsStage`, its sentence `why.needsStage`. Used once, for the boats from Tura in mission 5.
2. **People without a home are hands too** (`workersToday`). A fault: once every home was gone nobody counted as a worker, no hut could be built, and the town left on the thirtieth day. A person is not stuck after a great flood: laying homes again, putting building first, closing workplaces and pulling them down each free a ruined town (`c5-after-disaster.test.ts`).
3. **Homes leave the cost of the dearest journey in store** (`goodsKeptForJourneys` in `trade.ts`, `neededToImprove` in `housing.ts`), while the king's office stands and for journeys that are known and not under way. The home's card names what it waits for, with this counted in.
4. **The sun temple's altar takes no gold.** The obelisks' last stage keeps its own. Only the free valleys offer the sun temple, and they have no win to lose.
5. **The card `copperTrader`** is a trader in a temple's service who gives 14 linen for 60 grain or 70 of credit. It asks for a scribes' office, so mission 1 cannot draw it. The key keeps its old name, because saved games hold it.
6. **Difficulty.** No setting works the wrong way round (`c5-difficulty.test.ts`); mission 6 is explained in `missions.md` 12.3. Nothing was changed.
7. **Contract tests** of the content tables: `tests/unit/content/campaign.test.ts` (62).

Existing tests whose expectations changed: `c2-trade` and `m5-6` (Tura waits for the casing), `c1-labour` and `c1-village` (the homeless count as hands), `c3-text` (one new sentence).

### Requests for files I do not own

- `src/content/text/missions-b.en.ts` and `missions-c.en.ts`: see `missions.md` 12.5.
- `docs/design/notes/history-check.md` and `history-check-things.md`: the rows on `copperTrader` and on the sun temple's gold are out of date.
- Interface: the trade panel could name the stage that a journey waits for; the home's card could say that wood is left for the king's journeys.

## Progress

The loose ends of the rules, first half (rules package, 24 December 2026). One line for each finished step.

- Step 1, the "no workers" alert: done. `Building.idleDays` is counted by the labour step, the alert waits for `K.shortOfHandsDays` (10) and goes the day the place is staffed; the steward reads the labour panel in its place (`Sight.shortOfHands`). Tests: `c1-labour` (five new), `c2-events` (one changed), `tests/unit/bots` (three new: 87 or 88 of the first 635 days, was about 306). Passing: `npx vitest run tests/unit/core/c1-labour.test.ts tests/unit/core/c2-events.test.ts tests/unit/bots`. Left: the mission tests after step 2.
- Step 2, granaries hold 900: done in `src/content/buildings.ts`; `c1-production` (six tests) and `c1-village` (one) follow. The steward reckons its granaries from the table (it had 600 written in) and builds a first potter or weaver that homes ask for without waiting for free hands. Passing: `npx vitest run tests/unit/core`. Left: the mission games are NOT all won yet after this step (hard games of missions 7 and 8 and the small valley: a high flood, then no recovery); to be settled after steps 3 to 7b, because every change moves the floods.
- Step 3, the yearly gap in services: cause confirmed by measurement (flood water between homes and their services; see the section of 25 December 2026 above). `newGame` already joins first homes across a channel by road (new guard test in `c1-determinism`); the reach lens already says it. Left: a core test of the cost of a flooded channel, the steward's cross roads, the notes.
- Step 4, homes one tile back: done in `newGame` (`AT_WATERS_EDGE`, also off the reeds of a channel) and in the steward (`Bearings.crest`, `roomForDike`, `Where.dikeRoom`, street one tile further in, wharves apart). Mission 3's flood of 18 cubits: 3 homes and 4 buildings under water (was 14 and 18). Tests: `c1-determinism` (two new). Left: one m6 case in that test; a steward test.
- Second sitting (25 December 2026) found more finished than the lines above say. In the code and tested: step 3's rule (`c1-reach`, "a flood channel between a home and its physician"), step 5 (`besideMarsh`, `canalCounts`, `hasWaterToLift`), step 6 (`placed`), step 7 (bound of the map test, two fixed valleys), step 7b (`maatNeverLoses`). `npx vitest run tests/unit/core tests/unit/content` passes. Not passing: two steward games on the development valley (hard; careless first year). Left: those two, the mission games, the steward's roads across channels, notes and marks.
- The two steward games that failed had one cause, found by a trace: the steward set out a first weaver "urgent", before its brickyard, and the unpaid site held the hamlet's one building place for a year. `Want.thoughFewHands` now lets a first workshop go without free hands but not out of turn (`src/bots/steward.ts`). Hard: 112 people in year 1 (was 29). Left: all bot and mission tests with this change.
- After that change `npx vitest run tests/unit/missions tests/unit/bots` passes whole (184 tests): each of the eight missions is won on gentle, standard and hard, with steps 1 to 7b in the code. Left: the steward's roads across channels (step 3) and its test, a steward test for step 4, a look at the other tutorials (step 6) and at every building's water rule (step 5), notes, design lines, marks, removal of `tests/unit/core/zz-games.test.ts`.
- Step 3, the steward's roads: done in `src/bots/groundwork.ts` (`joinedStreet`) and `survey.ts` (`stretchesOf`, `wayBetween`). Its streets already crossed the channels, but the first homes stood in the street's line and left it in pieces; now every stretch is joined to the town centre. Step 4, steward test: done. Tests: `tests/unit/bots`, "a town laid out for the flood" (seven). Left: all missions again with this change (running), steps 5 and 6 looked over, notes and marks.
- With the streets joined, mission 8 on gentle was lost to hunger in year 6: homes better served kept their rank and asked for as much bread, while a third of the hands were away at harvest and 5,300 of 8,700 measures were reaped. Now `orderWork` in `src/bots/duties.ts` puts food first in the order of work while the crop stands ripe (a lever every player has in the labour panel). All missions won but mission 2 on standard, which had not grown to a town by year 5. Left: mission 2; then as above. (Fifteen thousand fresh random valleys passed "give a playable map": step 7 holds.)
- Mission 2 on standard: 27 granaries in a town of 270 with food for a year and a half, and no hands left to bake. Two faults of the steward's sums, both mended in `src/bots/steward.ts`: at the end of every harvest it believed it could feed nobody and opened new land (`grainExpected`), and it never counted what the crews of a great work eat (`crewsEat`). It opens land only when the bread is needed (`moreLandNeeded`). All 21 campaign games (missions 2 to 8, three difficulties) are won in the scratch runner. Left: the real suites on this state.
- The steward began a great work in a hamlet of 56 workers, which emptied granaries and shrine for months. It now begins one only with twenty hands to spare (`FIRST_CREW`). `npx vitest run tests/unit/missions tests/unit/bots` passes whole (191 tests). "No workers" shows on 0, 30 and 46 of the first 635 days (gentle, standard, hard).
- Step 7 put right: the first answer to the two failing valleys had been to loosen the test's bound from 0.4 to 0.33. The bound is 0.4 again and the generator is mended (`marshShare` in `mapgen.ts`). 60,000 fresh valleys pass; the maps of all twelve missions are the same as before, tile for tile (three seeds each).
- Step 3 measured again on the finished code: a second cause found, the call-up of great works (section above, 3). Step 3 is done for flood channels in `newGame` and the steward; mission 1's guide says nothing of it yet (its words belong to others).
- Finished, 25 December 2026: `npx tsc --noEmit` and `npx biome check` on the package's files are clean; `npx vitest run tests/unit` passes whole (60 files, 1,350 tests). The scratch tests `zz-*` are gone.

### Second half (rules package, 25 December 2026)

- Began. Order of work: 2, 3, 5 (tables and rules), then 7, 1, 4, 6 (steward and mission 8), then 8, 9.
- Items 2, 3 and 8 done: the sun temple's altar takes no gold (only the free valleys offer it); the trader's card gives 14 linen for 60 grain or 70 of credit, in missions 3 to 8 (it asks for a scribes' office); new contract tests in `tests/unit/content/campaign.test.ts` (62, pass). Mission 6 on the steward of today is no longer easiest on hard (least food 32, 34, 0 days; to be written up). Left: 5, 7, 1, 4, 6, 9.
- Item 5 done: `ExpeditionDef.needsStage` (a great work and the key of a stage), refusal `needsStage` with its sentence `why.needsStage`; mission 5's boats from Tura wait for the casing as well as for plank boats. The steward wins mission 5 as before (year 6, day 325; 7, 79; 8, 308 on gentle, standard, hard). Two sentences of mission 5's texts should follow (see "Requests" at the end). Left: 7, 1, 4, 6, 9.
- Item 7, the rules: a fault found and mended. People whose every home was gone counted as no hands at all, so no hut could be built and the whole town left on the thirtieth day. `workersToday` now counts the homeless too (`tests/unit/core/c5-after-disaster.test.ts`, five tests: laying homes again, building first, closing and pulling down workplaces all free a ruined town). Left of 7: the steward (it still never rebuilds: 279 people become 20 after a flood of 18.6 forced in year 6 of the small valley on hard).
- Item 7, the steward: `src/bots/recovery.ts` (closes workplaces, builders first, shelters for the homeless on any dry ground); 279 people cut down by a forced flood are 350 to 410 within the year. Left: two stalls after recovery (small valley standard at 127, wide valley standard at 319), tests, then the campaign again.
- Item 7: ruins are now told by homes lost, not people (hunger is no reason to build homes); all eight forced floods are rebuilt. Working on: item 1 (wharves) and the steward's habit of counting only the people its homes hold today, not what they will hold a rank higher.
- Item 1: no further wharf (past the second) is begun on a day when the stores hold all the fish they may. The older note is only half right: past year 1 the stores are larger, the fish is no longer at its limit and all six wharves are at work; waiting longer than that cost missions 5 and 8 half a year (mean of 12 games each).
- Item 6, the granite: found why it waited. (a) The office sends only free hands, fifty for Abu, and a busy town has none free: the steward now closes workshops for a day (`src/bots/journeys.ts`). (b) Lesser journeys went first: no longer. (c) A fault of the rules: homes that improve took all wood as it was cut, so the 20 for the boats never gathered; homes now leave the cost of the dearest journey in store (`goodsKeptForJourneys`). (d) By design: 210 days, office from rank 2 on, one cargo in seven comes back half. Store room was never short. Mean wait over 12 games 794 to 584 days.
- The steward paves a way over the reeds for homes shut in beside a flood channel (`paveWaysOut`): the test of dry ways in mission 8 had failed once the town grew otherwise. A fault in the recovery (it never closed a workplace when all were short-handed) mended. All 24 campaign games won; the eight forced floods are rebuilt. New tests: c5-difficulty, steward-needs, two in c1-homes. Left: fifth rank test, m6 test, tables, notes, marks, full run.
- Item 7: recovery hardened over 37 forced floods in the three valleys (18.6 to 21 cubits, years 4 to 8, all difficulties): every town recovers, though after some floods of year 8 it is still a tenth to a fifth smaller four years on; it also begins again when a short-handed town stalls beside full stores, and opens the market a home misses.
- Item 6, the fifth rank: the goal stays; scripted games meet it on all three difficulties (on hard from one starting day of eight). Notes, tables and marks written. 
- Finished, 25 December 2026: `npx tsc --noEmit` and `npx biome check` on the package's files are clean; `npx vitest run tests/unit` passes whole (64 files, 1,450 tests).
