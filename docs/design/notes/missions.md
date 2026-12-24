# Missions 1 to 6: notes

Sections 1 to 8 are about missions 1 to 4; section 9 is about missions 5 and 6.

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

## 9. Missions 5 and 6 (24 December 2026)

Files: `src/content/missions/m5-giza.ts`, `m6-lean-years.ts`, `sources.ts` (entries `m5` and `m6`); text in `src/content/text/missions-b.en.ts`; proof in `tests/unit/missions/m5-6.test.ts` (39 tests). Both missions began as drafts left by an attempt that was cut off; each was read against the research and the rulings, played, and changed where this section says so.

`src/content/index.ts` lists the development mission and missions 1 to 6. The drafts of missions 7 and 8 and of the free valleys (`m7-faiyum.ts`, `m8-waset.ts`, `free.ts`) are out of the list and untouched: whoever finishes them adds them back.

### 9.1 The two missions

| | Place and date | Goals | Mastery goals | Time limit |
|---|---|---|---|---|
| m5 | Giza, c. 2570 BC | Build the pyramid; 40 homes of rank 3 or better; ma'at 60 for 360 days; 80 granite in store | Pyramid before the end of year 8; meet the harbour's request (150 bread and beer); become a city | None |
| m6 | A town in Upper Egypt, c. 2150 BC | Keep going for 10 years; 6 years in a row without a day of hunger; ma'at 60 for 1,460 days; become a town | Meet the second request for grain (600); 10 years without a day of hunger; build a rock-cut tomb | None |

What the steward did (games of 9 years for mission 5 and 11 for mission 6):

| | Standard | Gentle | Hard |
|---|---|---|---|
| m5 | Pyramid finished year 6, day 312; won year 7, day 184 (when ma'at had held for 360 days) | Won year 7, day 13 | Won year 7, day 261 |
| m6 | Won year 11, day 1 (the first day after ten years); no day of hunger; both requests met | The same | The same |

Mission 5 is about 36 minutes of play for the steward at normal speed, and mission 6 cannot be shorter than ten years, which is 55 minutes at normal speed. A person will use the faster speeds in the quiet years of mission 6; if it proves too long, shorten the script and the goal together to eight years. Not measured with a person.

Mission 6, standard, year by year (flood, harvest, fewest days of food in store): 15.0, 2,379, 124; 14.6, 4,768, 113; 13.0, 6,942, 63; 11.8, 5,785, 113; 11.2, 4,723, 98; 11.0, 4,189, 60; 12.2, 6,381, 29; 11.4, 5,211, 105; 13.0, 7,284, 109; 15.0, 8,709, 189. On gentle the steward's town is larger (661 people against 601) and its stores fall to 13 days in year 7. On hard its town is smaller and never has less than 109 days of food: the steward, not the rules, makes hard the easiest of the three here.

### 9.2 Decisions

- **Mission 5 has no time limit.** The design asks for a mastery goal for speed. The research gives a king's death as what cut a pyramid short, but not for Khufu's.
- **The granite goal is 80, not the draft's 150.** A journey to Abu brings 160, or 80 when it returns half empty. With 150, a run of poor returns hauled straight to the site could leave the goal unmet although the pyramid was finished. It is a signpost for the new thing in the mission, as the nilometer and the copper tools are in mission 3.
- **The boats from Tura wait for the discovery of plank boats**, because an expedition can only be held back by a discovery. That is how the boat crews come "late in the work" (ruling 5). Plank boats were older than Khufu, and the card says so under "what the game changed". The steward begins the pyramid in year 1 and has every discovery by year 3, day 9, so "late" is weaker in play than in history.
- **The boat crew is 40 people** (Merer's crew). A journey takes 20 days and brings 450 limestone; the real crew made two or three round trips every ten days, and the card does not give the game's figures as history.
- **Mission 5 keeps the mastaba** (officials' tombs beside the king's) and has a card about it.
- **A third card for mission 5, "The gangs race".** It names the gang "Friends of Khufu", which the research records from the builders' own marks.
- **Mission 6's river** is scripted for ten years: 15.0, 14.6, 13.0, 11.8, 11.2, 11.0, 12.2, 11.4, 13.0, 15.0. The draft's river (14.8, 15.4, 13.6, 12.4, 11.8, 12.8, 11.6, 12.6, 13.8, 15.2) was too easy for the steward. With this one the worst harvest (4,189) is under half of the tenth year's (8,709).
- **Mission 6's goals.** "Six years without hunger" cannot be reached before the lean years begin; a hungry year starts the count again and the mission goes on, so a mistake costs time and not the game. Ma'at must hold for four years in a row. A town is asked for so that the ten years cannot be sat out with a hamlet.
- **Mission 6's requests** are 400 grain (year 4, day 250) and 600 grain (year 6, day 250, after the worst harvest). They were 150 and 250, which a town of 600 does not notice. Neither is a main goal: refusing costs 3 ma'at and nothing else.
- **Mission 6 has no mastaba.** Governors of this age were buried in tombs cut into the rock, and the rock-cut tomb is a mastery goal. Its history note (`b.rockTomb.h`) speaks of the kings' tombs of the New Kingdom, so it is not on this mission's history card; the card's own text covers the governors' tombs.
- **Mission 6 is not named.** The gazetteer suggests Nen-nesu c. 2100 BC; the design says Upper Egypt c. 2150 BC, and Nen-nesu lies near the Faiyum, far downriver. The design is kept.
- **History cards are shorter than those of missions 1 to 4**: three or four short paragraphs to a part. The test checks it.

### 9.3 Where the research overrode the draft or the design

- **"The next two reigns".** The draft dated the excavated workers' town to the two reigns after Khufu. Khafre did not follow Khufu directly on the dates the research uses, so the text names the two kings instead.
- **The Sphinx.** Document 7 says it is attributed to Khafre or to Khufu; document 2 gives Khafre as the usual view and marks the sentence unverified. The card gives both attributions and says the game takes it to be Khafre's and shows none.
- **Khufu's reign.** The card gives the dates of both schemes (c. 2589 to 2566 BC and c. 2509 to 2483 BC). The mission date holds only on the first.
- **Left out:** a rate of blocks a day and the meat figures for the Giza town (the fact-check ruled them out); the statement that no inscription names the Sphinx's maker (unverified in the research); and, to keep the card short, Herodotus's 100,000 men.
- **Sinai.** The research names Sinai as a source of copper and records royal inscriptions at its mines. That a party went from Giza for copper is the game's, and the card says so.
- **Mission 6's copper.** The research found no expeditions abroad for these years. The town's small party to the Eastern Desert is the game's own, and the card says so.
- **The messenger from Nen-nesu.** A line of kings ruled there from c. 2160 BC; how far south its word ran is marked unverified, so the card claims a messenger and no more.
- **Mission 6's afterword** gives no year for the reunion: Mentuhotep II "became king c. 2055 BC, and later in his reign he defeated Nen-nesu and ruled the whole country; the year is not known".

### 9.4 Changed numbers

| Where | Was | Now | Why |
|---|---|---|---|
| `src/content/monuments.ts`, pyramid | Stone 19,800 limestone, 300 granite, 5 gold; labour 218,000 | Stone 12,000 limestone, 300 granite, no gold; labour 120,000 | Changed by the cut-off attempt and kept after play: about twice the step pyramid in stone and labour, which makes a mission of about seven years. The old numbers were not played here. The research records no gold for Khufu's pyramid. |
| `src/content/monuments.ts`, great temple | Labour 90,000 | Labour 60,000 | Changed by the cut-off attempt for mission 8. Not tested here: for whoever finishes mission 8 to confirm or take back. |

No value in `src/core/constants.ts` was changed, and no rule in `src/core`.

### 9.5 The steward (`src/bots`)

The cut-off attempt changed the steward for missions 5 to 8: journeys ranked by how much they are wanted and limited to three tenths of the workers; goods kept back for a journey's cost; more bakeries, quarries, woodcutters and granaries where a great work or a city needs them; a dock set out early; a canal cut through to a hollow the flood does not reach (for the lake country); services capped at one for every 70 people in place of 40. `npx vitest run tests/unit/bots` passes with these.

One of them broke mission 2 on standard: with a market for every 70 people, the homes at the desert's foot never saw one, stayed huts, and the settlement stopped at 94% of a town. Fix (`steward.ts`, `PEOPLE_PER_MARKET`): markets are capped at one for every 40 people again; the other services stay at one for every 70.

With the present steward missions 1 to 4 are won on standard in year 4, day 1; year 3, day 94; year 4, day 79; and year 5, day 338 (section 1 gives the days of the earlier steward for missions 3 and 4).

### 9.6 Requests to owners of other files

- **Interface (menus).** With missions 7 and 8 and the free valleys out of the list, the campaign has six missions and "free building" has no valley until the next engineer adds them. `src/app/missions.ts` allows for content with no valley (`freeChoice` returns null), and all 1,256 unit tests pass like this. What the title screen shows for "free building" with no valley was not looked at, and the end-to-end tests were not run here (they put in sample missions of their own).
- **History notes (`src/content/text/history.en.ts`).** `b.rockTomb.h` speaks only of the kings' tombs of the New Kingdom. A sentence on the governors' rock tombs of the provinces (research document 2, table 10b; document 6) would let mission 6 show the note.
- **Common cards (`src/content/cards.ts`).** "Copper for grain" offers copper from a trader; the ruling on trade says copper comes by expedition. It can turn up in missions 5 and 6.
- **Core.** An expedition can be held back only by a discovery (`needsDiscovery`). A `fromYear` or a "needs this stage of the great work" would let the boats from Tura come with the casing, as in history.

### 9.7 Not checked

- No person has played either mission. The tutorial texts were checked against the label tables, not on a screen.
- The steward meets every mastery goal of both missions in the games above. They are meant as a stretch for a person, who plans less well than the steward; whether they are one was not measured.
- Why the steward's stores are fullest on hard in mission 6 was not traced.
- The decision cards were read, not each played: the steward answers them by worth, and no game showed a choice that could not be paid for or that ended a game.

## Progress

Missions 5 and 6 (second attempt, 24 December 2026). One line for each finished step.

- Read the drafts of `m5-giza.ts` and `m6-lean-years.ts` against the research and the rulings, and played both with the steward. Mission 5's draft is won in year 7 on standard; mission 6's draft is won but its lean years do not bite. Left: texts, sources, test, tuning of mission 6.
- Found mission 2 no longer won on standard (the cut-off attempt had halved the steward's markets and shrines). Fixed in `src/bots/steward.ts`: markets one for every 40 people again, other services one for every 70 (a first fix that also gave shrines one for every 40 made mission 5's steward build 20 shrines, and was taken back). Mission 2 is won in year 3, day 94, as before. Left: run all of `tests/unit/missions` again at the end.
- `src/content/index.ts` lists the development mission and missions 1 to 6; the drafts of missions 7 and 8 and of the free valleys are out of the list (their files are untouched).
- `m5-giza.ts` reviewed and finished: granite goal set to 80 (one journey to Abu even when it returns half empty), speed goal set to year 8, a third card (the gangs). The steward wins it on standard in year 7, day 69, on gentle in year 7, day 104, and on hard in year 6. Left: texts, sources, test.
- `m6-lean-years.ts` reviewed and finished: a harsher river (15.0, 14.6, 13.0, 11.8, 11.2, 11.0, 12.2, 11.4, 13.0, 15.0), goals of ten years, six years without hunger, ma'at 60 for 1,460 days and a town; larger requests for grain (400 and 600) after the lean harvests; no mastaba. The steward wins it on all three difficulties on year 11, day 1, with no day of hunger; its stores fall to 29 days of food on standard and 13 on gentle. Left: texts, sources, test.
- `src/content/text/missions-b.en.ts` written (briefings, history cards, afterwords, tutorial, cards, requests, partners and expeditions of missions 5 and 6) and added to `src/content/text/index.ts`; `MISSION_SOURCES` has `m5` and `m6`. Left: the test `tests/unit/missions/m5-6.test.ts`, then the notes.
- `tests/unit/missions/m5-6.test.ts` written: 39 tests pass (what each mission offers, its texts and the rulings on wording, the valleys, and the steward's games on standard, gentle and hard). Left: the full check of the four test folders, the type check, and the notes above this log.
- Notes on missions 5 and 6 written (section 9 above); the steward's results there are the final ones and replace the days given in the lines above, which were played before the last changes.
- Final checks, 24 December 2026: `npx biome check` clean on the eight files; `npx tsc --noEmit` shows no error anywhere; `npx vitest run tests/unit/missions tests/unit/core tests/unit/bots tests/unit/content` passes (30 files, 878 tests); the whole unit suite passes (56 files, 1,256 tests). Done.

Missions 7 and 8 and free building (24 December 2026). One line for each finished step.

- Read the drafts of `m7-faiyum.ts`, `m8-waset.ts` and `free.ts` against the research and the rulings, and played each with the steward (scratch games, nothing listed yet). Draft m7: the steward stops at 825 of 900 fields; draft m8: won in year 8, day 361; the three free valleys reach a town in years 2 to 3. Left: everything below.
- Steward (`src/bots/steward.ts`, `duties.ts`), three changes: a harvest a goal asks for is reckoned over 50 days, not 30 (m7 is then won in year 3 on standard and gentle); a workshop rests while a great work still needs its raw material (the goldsmith no longer eats the temple's gold: m8 a year sooner); urgent markets are capped at twice a town's usual number (m7 on hard no longer sticks at 135 people with 13 markets, and is won in year 6). Left: confirm that `tests/unit/missions` (missions 1 to 6) and `tests/unit/bots` still pass.
- `npx vitest run tests/unit/missions tests/unit/bots` passed (3 files, 100 tests) with the first three steward changes. A fourth followed (the brickyard and the reed cutter rest while a full store shuts wood out: the large free valley on hard had stuck at 165 people with 28 docks begun and none paid for), and the cap on urgent markets was tightened to two more than a town's usual number. Left: run those tests again at the end.
- `m7-faiyum.ts` reviewed and finished: no voyage to Punt and no mastaba, homes to the fourth rank, a third card (the count of households), the request moved to year 2. Goals: 900 fields in one year, a town, a school, 150 days of food at a new year. The steward wins on standard in year 3, day 283, on gentle in year 3, day 270, on hard in year 4, day 290. Left: texts, sources, test.
- `m8-waset.ts` reviewed and finished: the journey to Abu takes seven months (210 days) and brings the granite of both works, one cargo of cedar is enough, incense goal 20 (half a cargo), the Opet request due in the second month of the flood, a third card (the festival of the Valley). Goals: the great temple, the obelisks, 20 incense, ma'at 65 for 360 days. The steward wins on standard in year 7, day 89 (obelisks year 7, day 4), on gentle in year 6, day 348, on hard in year 8, day 2. Left: texts, sources, test.
- `free.ts` rewritten: three valleys of 76 by 96, 88 by 112 and 96 by 128 tiles, each with its own text root, a plain of 25 or more on the settlement's side and 19 or more on the other; plots on the banks for 1,656, 1,926 and 2,772 people at the third rank; a ladder of eleven mastery goals. The steward reaches a town in year 2 in each on standard and plays fifteen years on hard without a loss. Left: texts, test.
- Texts written (`src/content/text/missions-c.en.ts`, joined to the text index by two lines), sources of missions 7 and 8 added to `sources.ts`, and `src/content/index.ts` now lists the development mission, missions 1 to 8 and the three valleys. Mission 8's great temple is Amun's at Ipet-sut, as ruling 1 of 24 December asks. Left: the two test files, the notes (section 10), the final checks. Known: `tests/unit/missions/m5-6.test.ts` line 95 still expects the list to end at mission 6 (not my file; see requests).
- Test of missions 7 and 8 written (`tests/unit/missions/m7-8.test.ts`, 45 tests, all pass: offers, texts, rulings, valleys, and the steward's games on standard, gentle and hard with their tables). Left: `free.test.ts`, the notes (section 10), the final checks.
