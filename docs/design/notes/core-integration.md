# Core integration: notes

Package: making the five parts of the simulation core work as one, proving it with whole games, and
making the game playable at standard difficulty. Written for the people who own the design documents,
the missions, the interface and the content tables.

All figures below come from the tests in `tests/unit/core/c3-town.test.ts` on 24 December 2026
(development mission, its own seed). Run them with:

```
npx vitest run tests/unit/core/c3-town.test.ts --disable-console-intercept
```

## 1. What was added

| File | What it is |
| --- | --- |
| `src/content/index.ts` | `CONTENT.cards` now holds `COMMON_CARDS` |
| `src/content/text/index.ts` | `TEXT_TABLES_EN`, `TEXT_EN` (the tables merged and frozen) and `tr(key, args?)` |
| `src/content/text/core-play.en.ts` | A third text table: the flood bands, the words of the plain valley (`mission.free.*`), the test request |
| `tests/unit/core/town-player.ts` | The scripted town player, a careless player, and the bench that plays them and keeps the yearly table |
| `tests/unit/core/text-keys.ts` | Gathers every text key on show on a day (all panels, all building cards, tile cards, alerts, log, card, requests) |
| `tests/unit/core/c3-town.test.ts` | The whole-game tests (section 4) |
| `tests/unit/core/c3-text.test.ts` | The text table, `tr`, and English for every name in the game |

`tr` returns the key itself when there is no sentence, so a gap shows on the screen. A parameter that
is itself a key (`good.grain`, `b.dock`, `req.<id>.title`, `card.<id>.title`) is put into words; a
placeholder with no value is left as it stands.

## 2. Rules changed in the core, and why

Each of these was forced by a whole game that could not be played. Each has its own unit test.

### 2.1 Buildings whose place is the bank are not harmed by the flood

`map.standsInFlood(def)`: true for a building marked `floodProof`, and for any building whose
placement rule is `besideWater` or `besideWaterOrMarsh`. Used wherever `def.floodProof` was read
(flood damage, production under water, hands asked, placement warning, advice).

Why: the brickyard and the reed cutter must stand at the water, were not marked `floodProof`, and were
destroyed by every flood. A village lost its only source of bricks each year.

### 2.2 Flood water counts as water for homes

`pathing.seedOpenWater`: a tile under flood water gives water, as the river and a canal do.

Why: in the flood the river came closer and homes lost their water, because the flooded bank cannot
be walked and the river tiles lay behind it. Side effect to know: a home placed in the flood may have
water only until the flood falls. Its card then says "No water within reach. Build a well nearby."

### 2.3 Workers are shared out in two rounds (technical design 5.4)

Before: strict order, each kind of work taking `min(demand, remaining)`.

Now (`labour.shareOut`): the first round gives every kind of work, in the order of work, up to
**half** of what it asks; the second round gives what is left, in the same order, until each has all
it asked. Half is the staff a workplace needs to work at all (`active` needs `staff >= jobs / 2`).
Great works that are not called up wait for the second round. A strike still serves food only.

Why: with a strict order a town that lost people fell into a spiral it could not leave, whichever
kind came first. Food first: at harvest the fields and wharves took every hand, markets and granaries
stood empty, no home could draw the food in store, people left (seen at 744 people falling to 70 in
the speed test, and at 168 falling to 44 in the town). Services first: markets and shrines took every
hand, nobody fished or harvested, the town starved to nobody (seen at 171 people in year 1, 0 in
year 3). With half crews first, the same towns ran at half strength and recovered.

Two smaller rules go with it:

- **Services are staffed whole, oldest first.** Inside `services` the hands are not spread thin:
  a market with a third of its staff serves nobody. Other kinds still share in proportion.
- **The fields call on at most half the workers** (`K.fieldsShareMax = 0.5`, new). Field demand at
  sowing and harvest is many times the work force and would starve every wharf and garden of its
  share inside `food`.

### 2.4 The default order of work

`services, food, building, crafts, works` (was `food, services, crafts, building, works`).

Why: services are few and bounded, and without them no home can draw food already in store.
Builders come before crafts so that a new settlement that staffs a reed cutter and a brickyard can
still build. The player can change the order as before.

### 2.5 Made food may fill only a quarter of the food stores (technical design 5.3)

`economy.madeFoodRoom`, `K.madeFoodShareMax = 0.25` (new): fish, vegetables, meat, dates and
bread-and-beer may each fill at most a quarter of the food capacity. Grain is never held back.

Why: wharves work all year and the harvest comes at once. The granaries stood full of fish, the
harvest found no room (`log.harvestLost`), and then the grain ran out before the next one.

### 2.6 A workplace with nowhere to put its work asks for no hands

`labour.handsAsked`: a workplace asks only for the hands that today's room in the stores can use
(whole hands; none when there is no room). Its card says why before any word about workers:
`line.adviceNoRoom.*`, or the new `line.adviceEnoughFood` ("The stores hold enough {good} for now;
room is kept for the harvest. More granaries hold more.").

Why: seven wharves with full stores held 28 workers idle while crafts and building went without, and
their cards wrongly said "Too few workers".

### 2.7 The normal draw

`rng.randNormal` multiplies by `Math.SQRT2` in place of `1.4142` (the linter's one warning). The
spread is now exactly 1. The yearly tables below did not change by a single figure.

## 3. Numbers changed

| Where | Field | Was | Now | Reason |
| --- | --- | --- | --- | --- |
| `src/content/missions/dev.ts` | `flood.mean` | 16 | 15 | Designer's ruling (mean 15) |
| `src/content/missions/dev.ts` | `flood.spread` | 1.6 | 1.4 | Designer's ruling (deviation 1.4) |
| `src/core/constants.ts` | `rankPrestige[2]` | 300 | 200 | See below |
| `src/core/constants.ts` | `fieldsShareMax` | (new) | 0.5 | Section 2.3 |
| `src/core/constants.ts` | `madeFoodShareMax` | (new) | 0.25 | Section 2.5 |
| `src/core/state.ts` | default `labour.priority` | food 1, services 2, crafts 3, building 4, works 5 | services 1, food 2, building 3, crafts 4, works 5 | Section 2.4 |
| `src/core/rng.ts` | factor in `randNormal` | 1.4142 | `Math.SQRT2` | Section 2.7 |

**Prestige of a town.** At 300 a town could not be reached without a second great work, and the
school needs a town. The scripted town scores 185 at the end of years 3 and 4 (250 people, 24 of 32
homes at rank 3, shrines, markets, a court, a cemetery, a dock, a scribes' office). The finished
mastaba adds 60, and with the school and the nilometer the town ends at 267: still under 300. At
200 it becomes a town early in year 5, when the mastaba is finished, and the school follows at
once.

No field was renamed or removed.

## 4. The whole-game tests

All on the development mission with its own seed. The test adds one request to the mission
(`TOWN_REQUEST`: 40 grain for the Residence in year 3), because the mission has none.

### 4.1 The scripted town, standard difficulty

The player builds homes in step with the food it can count on, three wharves and more, gardens round
a well, fields that lead the town by a year, granaries for the harvest, a storehouse, wells, a
potter, a weaver and flax, a bakery, shrines and markets where homes lack them, a road along the
desert edge, a canal and a dike after basin irrigation, a cemetery, a court, a dock with two export
orders and two import orders, a papyrus maker, a scribes' office, a mastaba, a quarry, a
coppersmith, a nilometer and a school. It holds a festival each year, answers every card, and meets
the request.

```
year  people  workers  food days (least)  maat  homes by rank 1-5   flood  harvest  hunger days
   1     124       62                146    84         2 20 0 0 0    14.8      916            0
   2     220      110                107    90        3 15 14 0 0    15.1     2522            0
   3     250      125                151    99         3 5 24 0 0    14.6     2662            0
   4     250      125                120    87         3 5 24 0 0    13.2     2063            0
   5     250      125                137    92         3 5 24 0 0    13.9     2440            0
   6     250      125                180    92         3 5 24 0 0    13.8     2477            0
   7     250      125                205    93         3 5 24 0 0    14.6     2724            0
   8     250      125                295    92         3 5 24 0 0    13.1     2081            0
   9     250      125                273    92         3 5 24 0 0    12.5     1628            0
  10     250      125                213    92         3 5 24 0 0    14.3     2613            0
  11     250      125                285    92         3 5 24 0 0    14.4     2326            0
  12     250      125                266    92         3 5 24 0 0    14.9     2280            0
```

Asserted: no error; no number that is not finite and no stock below zero on any day; ma'at within
0 to 100; more than 200 people and the rank of a town; no year over 20 hunger days (there are none);
at least 10 homes at rank 3; three kinds of food, granary and storehouse; canal and dike finished,
not only marked; school and discoveries (all nine of the player's list); a sale and a purchase at
the dock; a festival, a card and the request; the mastaba finished; not one command refused.

At the end: 32 homes, 7 wharves, 6 gardens, 5 granaries, 2 storehouses, 13 wells, 6 markets,
5 shrines, 2 bakeries, 62 canal tiles, 9 dike tiles, 87 road tiles, 21 cards answered, 12 festivals,
prestige 267, a town from year 5.

### 4.2 The same town at the other difficulties

Asserted: twelve years, nothing broken, ma'at in range.

Gentle:

```
year  people  workers  food days (least)  maat  homes by rank 1-5   flood  harvest  hunger days
   1     126       62                146    82         3 20 0 0 0    14.9      936            0
   2     218      109                 84    91         4 8 18 0 0    15.0     2599            0
   3     242      121                159   100         4 0 26 0 0    14.7     2674            0
   4     227      113                135    89         4 5 21 0 0    13.9     2493            0
   5     242      121                151    93         4 0 26 0 0    14.3     2686            0
   6     242      121                204    93         4 0 26 0 0    14.3     2663            0
   7     242      121                251    94         4 0 26 0 0    14.8     2461            0
   8     242      121                294    93         4 0 26 0 0    13.9     2449            0
   9     242      121                304    93         4 0 26 0 0    13.5     2255            0
  10     242      121                273    93         4 0 26 0 0    14.6     2392            0
  11     242      121                282    93         4 0 26 0 0    14.6     2359            0
  12     242      121                267    93         4 0 26 0 0    14.9     2351            0
```

Hard:

```
year  people  workers  food days (least)  maat  homes by rank 1-5   flood  harvest  hunger days
   1     124       62                122    84         1 20 0 0 0    14.7      840            0
   2     198       99                 89    87         9 27 0 0 0    15.1     2299            0
   3     251      124                160    98         6 5 25 0 0    14.4     2316            0
   4     180       90                107    69         6 30 0 0 0    12.6     1795            0
   5     279      139                119    91         6 5 25 0 0    13.5     2214            0
   6     279      139                142    91         6 5 25 0 0    13.5     2264            0
   7     279      139                150    92         6 5 25 0 0    14.5     2640            0
   8     279      139                178    91         6 5 25 0 0    12.6     1825            0
   9     255      127                176    82         6 5 25 0 0    11.8     1406            0
  10     279      139                188    91         6 5 25 0 0    14.1     2669            0
  11     279      139                191    91         6 5 25 0 0    14.2     2630            0
  12     279      139                196    91         6 5 25 0 0    14.9     2761            0
```

The three towns differ in size by where the player found room for homes, not by difficulty: the
game is sensitive to small changes early on. On hard, year 4 shows the homes falling back to rank 2
for a time (a lean flood while the tomb crews eat the bread) and recovering.

### 4.3 A careless player

Homes and nothing else: the village grows to 46 people on the starting stores, people begin to leave
for hunger on day 151, and the empty village is a lost game on day 165. Nothing breaks in the five
years played. With a tomb ordered and the call-up set to all year, ma'at falls below 15 and the
workers stop work for 12 days and take it up again (`log.strike`, `log.strikeOver`), twice, on days
158 and 179; during a stoppage only food is served.

### 4.4 Determinism, saving, speed

- Two twelve-year standard games end in the same serialised state, byte for byte.
- A game saved at the end of year 4 and loaded, and the game it was saved from, agree byte for byte
  after two more years. Both are played on by a new player: what the first player kept in mind (the
  last harvest, which wells it dug for gardens) is in no save file.
- `stepDay` over the standard town: **average 0.49 to 0.55 ms, worst 3.8 ms** alone, up to 11 ms for
  one day when the whole test suite runs beside it (4,284 days). The test asserts an average under
  4 ms.

### 4.5 Text

`c3-text.test.ts`: no key with two different sentences across the tables; English for every good,
building (name and `.d`), discovery, need, reason (`why.*`), alert, part of ma'at, kind of work,
kind of building, kind of goal, stage of every great work, season, month, rank, terrain, feature,
crop and crop stage, flood band, common card, and for every mission its six texts, partners,
expeditions, requests and cards. The lists of reasons, alerts, parts of ma'at, kinds of building and
kinds of goal are written so that the compiler refuses a list with a member missing.

`c3-town.test.ts`: every key on show during the three towns and the two careless games (sampled once
a week, more than 250 different keys, with parameters that are keys) has English.

## 5. Existing tests changed

All in `tests/unit/core`, each because a rule above changed, none loosened:

- `c1-labour.test.ts`: test towns have stores with room (section 2.6); the default order (2.4); the
  sharing tests rewritten for two rounds, with new tests for half crews, a town that has lost half
  its people, the share of the fields, and hands asked by room in the stores.
- `c1-reach.test.ts`: the reference model counts flood water as water (2.2).
- `c1-flood.test.ts`: bank buildings are spared (2.1).
- `c1-production.test.ts`: the share of made food (2.5).
- `c1-save.test.ts`: clears `s.fx` before counting effects.
- `c2-objectives.test.ts`: the two tests of the town threshold use the new figure.
- `helpers.ts`: the village player marks 140 fields, not 100 (its village now reaches 90 people).

## 6. Requests for files I do not own

1. `src/content/buildings.ts`: mark `brickyard` and `reedCutter` (and any other bank building)
   `floodProof: true`, so the table says what the rule in 2.1 now does.
2. `docs/design/02-technical-design.md`: section 5.4 (sharing in two rounds, services whole, the
   share of the fields, hands asked by room, the default order); section 5.3 (the share of made
   food); section 5.1 or 5.2 (bank buildings, flood water as a source of water); the constants
   list (`fieldsShareMax`, `madeFoodShareMax`, `rankPrestige[2] = 200`).
3. Interface (`src/render`): show text through `tr` from `src/content/text`; the labour panel's
   help should say that every kind of work first gets half a crew; the new advice line
   `line.adviceEnoughFood` is a plain note, not a warning.
4. Mission authors:
   - The development mission has no request and no card of its own. The test adds a request.
   - On its map the dry ground of the east bank is a strip about six tiles wide. A town of 250
     fills it from one end of the map to the other and the player ends with "no spot for a home".
     The mission's goal of 300 people was not reached by the scripted player; a wider strip, or the
     west bank and a ferry, would be needed.
   - A mastaba needs 20 limestone, and limestone needs a quarry, which needs stone masonry, which
     needs copper tools. Without a school the player reached stone masonry four years into the
     game, and the mastaba, begun in year 1, was finished only then. A mission that asks for a
     mastaba early must grant the discovery or stock the stone.
   - The harvest is bound by labour: 4 labour-days a tile. 460 fields need about 46 days of 40 hands,
     and a ripe crop starts to waste after 30. A little grain was lost in four of the twelve years
     (`log.harvestLost`, 2 to 25 measures).

## 7. Known issues

- The scripted town stops growing at 242 to 279 people from year 3 to 5: no more room for homes on
  the strip (section 6, point 4). The goal of the development mission (300) is not met.
- Three to six homes at the ends of the town stay huts, out of reach of a market or a granary; the
  player does not pull them down.
- People eat equal shares of each food in store, so the scarcest food runs out first and "kinds of
  food" can fall by one while the stores are full. Kept as designed; it is the usual reason homes
  fall back a rank.
- When homes fall back a rank a third of their people are turned out at once, and the town is then
  short of hands. The two-round sharing keeps this from becoming a collapse, but the swing is large:
  on hard, year 4 ends with 180 people after 251; at standard the year-end figures hide two such
  dips (54 people left in year 5 and 68 in year 10, and came back within the year).
- A careless player loses the game in the first year. The alerts and the home cards say why, but a
  new player gets about 150 days.
- The whole-game runs are exact for one seed. A change to any number in the core or the tables can
  move them; the assertions leave room (250 people against 200 asked, 24 homes at rank 3 against
  10), but the tables above will need copying again.
