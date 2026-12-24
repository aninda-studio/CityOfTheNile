# Missions 1 to 4: notes

Files: `src/content/missions/m1-village.ts`, `m2-nekhen.ts`, `m3-white-walls.ts`, `m4-saqqara.ts`, `sources.ts`; text in `src/content/text/missions-a.en.ts`; proof in `tests/unit/missions/m1-4.test.ts`.

Run `npx vitest run tests/unit/missions --reporter=verbose` to see the yearly table of every game.

## 1. The four missions

| | Place and date | Goals | Mastery goals | Time limit |
|---|---|---|---|---|
| m1 | A village in northern Egypt, c. 4500 BC | Survive 3 years; become a village; harvest 40 field tiles in one year; 120 days of food at a new year | No famine for 3 years; 400 grain in store; 100 people | None |
| m2 | Nekhen, c. 3500 BC | Become a town; have a shrine; 80 rations (bread and beer) in store; export goods worth 300 | Ma'at 75 for 180 days; 30 homes of rank 3; no famine for 4 years | None |
| m3 | White Walls (Inebu-hedj), c. 3100 BC | Build the White Walls; become a town; have a nilometer; 6 copper tools in store | Build a mastaba; walls finished before year 7; ma'at 75 for 200 days | None |
| m4 | Saqqara, c. 2650 BC | Build the Step Pyramid; become a town; ma'at 65 for 240 days; no famine for 3 years | Pyramid before year 8; deliver the wall stone; 10 homes of rank 4 | None |

No mission has a time limit: the research found no building time for any of these works, so none is claimed. The "before year N" mastery goals give speed a reward without a loss.

### What the steward did (standard, gentle, hard)

| | Standard | Gentle | Hard |
|---|---|---|---|
| m1 | Won year 4, day 1 | Won year 4, day 1 | Won year 4, day 1 |
| m2 | Won year 3, day 94 | Won year 3, day 95 | Sound; a village of 254 after 4 years (not yet a town) |
| m3 | Won year 4, day 86 | Won year 4, day 186 | Sound; won in year 5 in a longer scratch game |
| m4 | Won year 6, day 164 | Won year 5, day 347 | Sound; won in year 6 in a longer scratch game |

A year is about five and a half minutes at normal speed, so the steward's wins are 16 to 36 minutes of play. A person is slower than the steward and uses the faster speeds, so 20 to 50 minutes is a fair expectation. This was not measured with a person.

The test asks for a win within 4, 5, 7 and 9 years (m1 to m4) on standard and gentle, a sound game on hard, and no win before year 3.

## 2. Decisions

- **Ids.** Missions are `m1` to `m4`. Cards, requests, partners and expeditions carry the mission id (`m2.feast`, `partner.m3.delta`, `exp.m4.sinai`), so no text key can clash with another table.
- **Mission 1 has no shrine, cemetery, market, dock, brickyard or well**, and nothing to learn (ruling 15 and 22; research document 2, section 3). Homes stay reed huts.
- **Mission 1 starts with 130 "mud bricks" and cannot make more.** A granary costs 30 mud bricks, and the age had no brick. The history card says: read the granary as a store pit and the bricks as slabs of dried mud. Four granaries are enough.
- **Mission 1 scripts its floods** (15, 15.4, 12.2, 14.6 cubits): the poor year is the third. There is no gauge, so a card on day 40 of year 3 gives the warning.
- **Mission 1 switches off two common cards** ("A boat of families", "A town downriver"): they speak of boats and towns. A mission card with the same id and no chance takes their place.
- **Mission 2's "great shrine" is the ordinary shrine.** The temple needs stone masonry and limestone, which this age did not have. The history card says the shrine stands for the ceremonial centre with its oval court.
- **Mission 2 offers the court of elders** so that a town's standing (200 prestige) can be reached without stone.
- **Mission 3's high flood is in year 4 at 18 cubits.** It tops the lowest part of the bank's crest. At 18.5 the steward lost 39 buildings and spent a year and a half recovering; at 18 it loses about 22 and recovers within the year.
- **Mission 3 gets its white stone by an expedition** ("The white cliffs", 80 limestone a journey), not a quarry: stone masonry is not offered before mission 4.
- **Mission 4's wall-stone request is a mastery goal**, not a main goal: a missed request under a main goal loses the mission.
- **Partners sell only everyday goods** in every mission (grain, wood, flax, reeds, pottery, linen). Stone and copper come only by expedition. A test checks this.
- **`MISSION_SOURCES`** holds the citations; `mission.<id>.sources` in the text table is built from it, one citation to a line, so the existing history card shows it without change.

## 3. Where the research overrode the design

- **Granite.** The step pyramid's "burial shaft" stage asked for 20 granite. The designer's ruling 13 brings granite in with Giza, and the research on Djoser's pyramid does not record granite. The stage is now limestone only (see changed numbers).
- **Mission 2's goal is "a shrine", not the shrine of a named god.** That Horus was worshipped at Nekhen this early is inferred from later evidence; the card says so.
- **Mission 3 does not say who founded the city.** The briefing speaks of "the king"; the card gives Menes as tradition, with Narmer and Aha as the candidates.
- **Mission 3's expedition office, papyrus maker and scribes' office are early.** Expeditions are recorded from the Third Dynasty, and the oldest written papyri are from Khufu's reign. The card says so under "what the game changed".
- **Mission 4's Sinai expedition brings copper**; the record for this dynasty speaks of turquoise. The card says so.
- **Mission 1's valley map** is a simplification: the real sites lay by a lake and at the Delta's edge. The card says so.
- **Nekhen is "one of the largest settlements"**, not "the largest": the superlative was not re-checked in the research.
- **The storage pits of the Faiyum** (basket-lined, over 150) are marked unverified in the research, so they are under "what we are not sure of".

## 4. Changed numbers

| Where | Was | Now | Why |
|---|---|---|---|
| `src/content/monuments.ts`, step pyramid, stage `shaft` | limestone 300, granite 20 | limestone 320 | Granite enters the game with mission 5 (ruling 13); mission 4 has no way to fetch it, so the pyramid could not be finished. |

No value in `src/core/constants.ts` was changed.

## 5. A fault in the rules, fixed

`src/core/maat.ts`: from village standing ma'at lost 6 for having no shrine and 5 for having no cemetery, even when the mission lets the player build neither. In mission 1 that is 11 points lost for good with nothing the player can do.

Fix: the two penalties apply only if the mission's allowed buildings include one that gives that reach (`missionOffers`). Nothing changes for a mission that offers a shrine or a cemetery.

Test: "ma'at where a mission offers no shrine and no cemetery" in `tests/unit/missions/m1-4.test.ts`. `npx vitest run tests/unit/core` still passes.

## 6. Changes to the steward (`src/bots`)

All were faults of the steward, not of a mission.

- **Villages without a market** (`steward.ts`, `survey.ts`): homes are placed only within reach of a granary or the town centre, with some reach in hand for the flood season, and on the river bank when no well is offered. When no fed plot is left, a granary is placed among the next home plots.
- **Services are capped** (`steward.ts`): two of a kind and one more for every forty people. Before, a home cut off by water made the steward build shrine after shrine (33 in one game of mission 2).
- **Expeditions** (`duties.ts`, `steward.ts`, `sight.ts`): a new duty sends an expedition for what a great work lacks or a standing workshop is short of; the expedition office is built once the settlement is a town.
- **Great works** (`steward.ts`): if no rock or dry ground behind the town is wide enough, the work goes on the nearest open ground that is.
- **Quarries** (`steward.ts`): the town's own bank comes first; a second quarry is opened while a work lacks stone; a quarry far from every store gets a storehouse.
- **Granaries** (`steward.ts`): two more places are tried before good land is given up as out of reach.
- **Grain is bought** (`duties.ts`) when fewer than 45 days of food are in store.

`npx vitest run tests/unit/bots` still passes.

## 7. Requests to owners of other files

- **History card (`src/ui/menus/HistoryCard.tsx`).** It shows `mission.<id>.sources` as paragraphs. If a list is wanted, `MISSION_SOURCES[id]` in `src/content/missions/sources.ts` is the data.
- **Self-test (`src/app/selftest.ts`).** It plays the first mission by order, which is now mission 1. It places only homes, fishing wharves and granaries, all of which mission 1 offers, and its test passes. Mission 1 has no well and only 130 mud bricks (four granaries): keep that in mind if the script grows.
- **Tutorial pointers.** Steps point at `cat.*`, `tools`, `more`, `lens` and the `chip.*` names. The texts use the bottom bar's short labels (Homes, Food, Water, Materials, Crafts, Stores, Town, Gods, Works, Tools, More). If a label changes, the tutorial texts in `missions-a.en.ts` need the same change.
- **A tutorial step cannot wait for a building site**, only for a finished building. The steps for the White Walls and the Step Pyramid are therefore "read and continue". A `sited` kind of step would let them wait for the player to place the work.
- **High floods and buildings at the water's edge.** A home in the first row beside the water cannot be ringed with a dike (a dike cannot stand in water or reeds). In mission 3's high flood this is where the steward loses its homes. A line of advice on the placement ghost ("this ground floods at N cubits") would help a player see it.
- **`tests/unit/app/session.test.ts`** had one failing test ("takes back a painting") while I worked. Another engineer was editing that file at the time; it does not involve the missions.

## 8. Not checked

- No person has played these missions; the times are from the steward.
- The tutorial texts were checked against the label tables, not on a screen.
- Mastery goals are not all within the steward's reach: it holds 95 people in mission 1 (the goal is 100) and rarely keeps ten homes of rank 4 in mission 4. They are meant as a stretch for a person.
- On hard, mission 2 is not won by the steward within 7 years (standing reaches 93% of a town). The task asks only that hard does not crash.

## Progress

Missions 5 and 6 (second attempt, 24 December 2026). One line for each finished step.

- Read the drafts of `m5-giza.ts` and `m6-lean-years.ts` against the research and the rulings, and played both with the steward. Mission 5's draft is won in year 7 on standard; mission 6's draft is won but its lean years do not bite. Left: texts, sources, test, tuning of mission 6.
- Found mission 2 no longer won on standard (the cut-off attempt had halved the steward's markets and shrines). Fixed in `src/bots/steward.ts`: markets and shrines one for every 40 people again, other services one for every 70. Mission 2 is won in year 3, day 94, as before. Left: run all of `tests/unit/missions` again at the end.
- `src/content/index.ts` lists the development mission and missions 1 to 6; the drafts of missions 7 and 8 and of the free valleys are out of the list (their files are untouched).
- `m5-giza.ts` reviewed and finished: granite goal set to 80 (one journey to Abu even when it returns half empty), speed goal set to year 8, a third card (the gangs). The steward wins it on standard in year 7, day 69, on gentle in year 7, day 104, and on hard in year 6. Left: texts, sources, test.
- `m6-lean-years.ts` reviewed and finished: a harsher river (15.0, 14.6, 13.0, 11.8, 11.2, 11.0, 12.2, 11.4, 13.0, 15.0), goals of ten years, six years without hunger, ma'at 60 for 1,460 days and a town; larger requests for grain (400 and 600) after the lean harvests; no mastaba. The steward wins it on all three difficulties on year 11, day 1, with no day of hunger; its stores fall to 29 days of food on standard and 13 on gentle. Left: texts, sources, test.
- `src/content/text/missions-b.en.ts` written (briefings, history cards, afterwords, tutorial, cards, requests, partners and expeditions of missions 5 and 6) and added to `src/content/text/index.ts`; `MISSION_SOURCES` has `m5` and `m6`. Left: the test `tests/unit/missions/m5-6.test.ts`, then the notes.
