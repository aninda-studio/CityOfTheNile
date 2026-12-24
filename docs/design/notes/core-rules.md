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
