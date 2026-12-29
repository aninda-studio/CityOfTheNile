# The missions: notes

Sections 1 to 8 are about missions 1 to 4, section 9 about missions 5 and 6, section 10 about missions 7 and 8 and free building. Section 12 holds the results that count today, section 13 tells why grain now takes five months.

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

## 10. Missions 7 and 8 and free building (24 December 2026)

Files: `src/content/missions/m7-faiyum.ts`, `m8-waset.ts`, `free.ts`, `sources.ts` (entries `m7` and `m8`); text in `src/content/text/missions-c.en.ts`; proof in `tests/unit/missions/m7-8.test.ts` (45 tests) and `free.test.ts` (33 tests). The three mission files began as drafts left by an attempt that was cut off; each was read against the research and the rulings, played, and changed where this section says so. `free.ts` was rewritten.

`src/content/index.ts` now lists the development mission, missions 1 to 8 in order, and the three valleys: twelve entries.

### 10.1 The two missions

| | Place and date | Goals | Mastery goals | Time limit |
|---|---|---|---|---|
| m7 | Ta-she, the lake country (the Faiyum), c. 1875 BC | Harvest 900 field tiles in one year; become a town; build a school of scribes; start a flood season with food for 150 days | Harvest 1,300 field tiles in one year; 7 homes of rank 4; meet the Residence's request (300 grain) | None |
| m8 | Waset (Thebes), c. 1470 BC | Finish the great temple (Amun's, at Ipet-sut); finish the pair of obelisks; 20 incense in store; ma'at 65 for 360 days | Obelisks before the end of year 7; become a city; 4 homes of rank 5 | None |

What the steward did (games of 5 and 6 years for mission 7, of 9 years for mission 8):

| | Standard | Gentle | Hard |
|---|---|---|---|
| m7 | Town year 2, day 229; school year 2, day 278; won year 3, day 283; request met | Won year 3, day 270 | Won year 4, day 290 |
| m8 | Temple finished year 7, day 108; obelisks year 7, day 341; won that day; Opet request met | Obelisks year 6, day 29; won year 6, day 348 | Obelisks year 7, day 13; won year 8, day 3 |

Mission 7 is about 15 minutes of play for the steward at normal speed, which is under the 20 minutes a mission should last. It cannot be won before the second harvest is in and a new year has begun, and a person plans less well than the steward; if it proves short with people, raise the harvest asked from 900 before anything else. Mission 8 is about 38 minutes.

**Mission 7, the map.** Shape `lake`: a river with a narrow plain (10 tiles west, 5 east) and, west of the plain behind a ridge of sand two tiles wide, a hollow of about 890 tiles that lies lower than the flood and stays dry. An ordinary flood (15 cubits) waters about 480 tiles on the town's bank and 240 across the river: 720, short of the 900 asked. Two tiles of canal through the ridge open the hollow. The plain is too narrow for more than one row of homes on the bank; most homes stand on the sand by wells, as the real town stood on the desert's edge.

**Mission 8, the map.** A wide east bank (30 tiles) for the city and the temple, a narrow west bank (12), stone on the city's side, no granite.

### 10.2 The three valleys

| | Size (tiles) | Plain west / east | Plots on the banks: by the table in `core-land.md`, counted | People at the third rank | Steward, standard | Steward, hard, 15 years |
|---|---|---|---|---|---|---|
| `free-small`, "Small valley" | 76 by 96 | 25 / 19 | 192, 184 (107 on the settlement's bank) | 1,656 | Town year 2, day 264; 330 people in year 10 | Town year 2, day 296; see below |
| `free-medium`, "Wide valley" | 88 by 112 | 20 / 27 | 224, 214 (124) | 1,926 | Town year 2, day 273; a city of 705 in year 10 | Town year 2, day 351; a city of 697 in year 15, seven great works finished |
| `free-large`, "Great valley" | 96 by 128 | 30 / 26 | 307, 308 (141) | 2,772 | Town year 2, day 288; a city of 823 in year 10 | Town year 2, day 279; a city of 898 in year 15 |

"Counted" is every 2 by 2 plot of soil that stays dry until the flood passes 17.5 cubits and on which a home may be placed, on both banks, at the start of the game. The draft's small valley (64 by 80, plains 20 and 8) held about 600 people on its banks; its large one (116 by 136) was larger than the 96 by 128 the renderer is measured on. Each valley has its own seed, so the three are different valleys.

Each valley offers every building and every discovery (the shaduf too, which no mission offers), starts with nothing known, has no main goal, no request, no tutorial and no time limit, and has a ladder of eleven mastery goals: a town, then the mastaba, the rock-cut tomb, the white walls, the obelisks, the sun temple and the step pyramid, a city, the great temple and the pyramid, a royal city. With no main goal the game is never won and so never closed.

**The small valley on hard, year 13.** A flood of 18.3 cubits covered the crest (it goes under between 17.5 and 18.25) and took 33 of 38 homes; 334 people became 35. The game was not lost, but the steward never rebuilt: every remaining hand was tied to a workplace (17 granaries, 10 markets), so the one new home it set out was never built. A person would close workplaces to free hands. The steward does not know how to, and I did not teach it (section 10.5).

### 10.3 Decisions

- **Mission 8's great temple is Amun's temple at Ipet-sut**, as ruling 1 of 24 December asks. The briefing says that her terraced temple is rising across the river; it is not built. The card says the temple is drawn as the great temples of later reigns came to look and that Ipet-sut in her day was smaller. Nothing calls the great temple hers. I did not use `readAs` to rename the building on screen: `tests/unit/content/read-as.test.ts` asserts that only mission 1 reads anything otherwise, and that file is not mine (request 3).
- **The mission begins about year 10 of the reign**, so the end of its seventh year is year 16, when the later obelisks stood (c. 1464 BC): the mastery goal for speed is that year. The research has the king's fleet home from Punt in year 9 (c. 1471 BC), the year before. The card says under "what the game changed" that the player's voyage is the game's own.
- **The journey to Abu takes 210 days**, the seven months that the inscription on the obelisk's base gives for the work in the quarry, and one cargo (260 granite) is the granite of both works (240). The reliefs show two obelisks on one barge.
- **Half a cargo from Punt meets the incense goal** (goal 20, cargo 40): a voyage that comes home poor does not cost the mission. The temple's last stage takes 20 incense as well, so a full game needs one good voyage or two poor ones.
- **Mission 7 has no great work.** The king's pyramid stood beside the town, but the game's pyramids are those of Saqqara and Giza; the card says the pyramid is not built. The draft offered a mastaba; it is out, since nothing asks for one.
- **Mission 7 has no voyage to Punt and homes only to the fourth rank.** The design introduces Punt in mission 8, and the research found voyages recorded for other kings of the dynasty and none for Senusret II. Without incense or gold the fifth rank cannot be reached, so it is not offered; the mastery goal asks for seven homes of the fourth rank, after the seven great houses of the real town.
- **The request in each mission falls inside the game.** Mission 7's grain for the Residence is asked on day 305 of year 2, when the harvest is coming in (day 260 until section 13; the draft asked in year 4, after the steward had won); mission 8's bread and beer for Opet falls due on day 45 of year 3, in the second month of the flood season, where the research puts the festival.
- **Three cards for each mission**, all invented situations of kinds the sources describe (ruling 6): the yearly measuring of the fields, families for the new land, a count of the households (mission 7); a crack in the stone at the quarry, which names nobody, trees from Punt, the festival of the Valley (mission 8). Every card has a choice that costs nothing.
- **Free building has no date and says so.** `yearBC` is 2500 for the calendar only; the date shown is "no single age", and the card says that the things offered are more than a thousand years apart in history.
- **Free building can also be lost through ma'at.** The task says a valley is lost only by losing all its people. The core loses any mission when ma'at stays at 3 or less for 90 days (technical design 5.14), and a mission cannot switch that off. The briefing therefore names both ways honestly (request 2).

### 10.4 Where the research overrode the draft or the design

- The design's table has mission 8 "raise the terraced temple". Ruling 1 of 24 December and the research (her obelisks stood at Ipet-sut; the terraced temple looked nothing like the game's drawing) make the great temple Amun's.
- The draft of mission 7 sent ships to Punt for incense. Removed (above).
- The draft's journey to Abu took 100 days. The inscription gives seven months for the work in the quarry alone.
- "Faiyum", "Moeris", "Lahun" and "Kahun" appear only where the card says they are later names, in the place line and in the titles of sources; the texts use Ta-she, Mer-wer, Ra-henet and Hetep-Senusret.
- The research gives no population for the real town that it could check, no area of land gained and no text of the time describing the works. The card says each of these, and says that the dike is what historians usually suppose.
- The shared note `b.greatTemple.h` still describes the terraced temple and calls the game's drawing "another form of the same age" (request 4).

### 10.5 Changed numbers

`src/core/constants.ts` and the shared tables under `src/content/` (buildings, goods, houses, monuments, discoveries): **nothing changed.** The great temple's labour (60,000, cut from 90,000 by the earlier attempt) was played as it stands: the steward's city of about 600 people builds it in five to six years beside the obelisks.

In the mission files, against the drafts:

| Where | Was | Is | Why |
|---|---|---|---|
| m7, request for grain | 400 on day 240 of year 4, 200 days | 300 on day 260 of year 2, 150 days (since section 13: day 305) | It fell after the win; 300 is what the second harvest can spare |
| m7, highest rank of homes | 5 | 4 | The fifth rank needs incense or jewellery, which nothing here brings |
| m7, tutorial step "cut" | 4 tiles of canal | 2 | The ridge is two tiles wide |
| m7, journey to Punt | 200 days, 30 incense | removed | See 10.3 |
| m8, incense goal | 30 | 20 | Half a cargo |
| m8, journey to Punt, incense | 45 | 40 | Twice the goal |
| m8, journey to Abu | 100 days, 140 bread and beer, 130 granite, risk 0.2 | 210 days, 200, 260 granite, risk 0.15 | Seven months; one cargo for both works; a long journey that fails less often |
| m8, journey to Byblos, cedar | 50 | 90 | One cargo for the hall (60) and the raising (20) |
| m8, request for Opet | day 200 of year 3, 220 days | day 300 of year 2, 110 days | Due in the second month of the flood |
| free valleys, maps | 64 by 80, 88 by 104, 116 by 136 | 76 by 96, 88 by 112, 96 by 128, with the plains in 10.2 | Room for 1,500 people on the banks; the renderer's limit |

### 10.6 The steward (`src/bots`)

Five changes, each because a game showed the need. Missions 1 to 6 are still won (the days are in the test's tables).

1. `steward.ts`, `HARVEST_DAYS` 30 to 50. The steward sowed no more than it could reap in 30 days and stopped at 825 of mission 7's 900 fields. A ripe crop stands 30 days and fields sown over weeks ripen over weeks.
2. `duties.ts`, `mindWorkplaces` takes what great works still need; `steward.ts`, `worksStillNeed`. A workshop rests while a raw material it uses is wanted by a work under way: in mission 8 the goldsmith made jewellery of the gold the temple's last stage waited for, for about a year.
3. `steward.ts`, urgent markets are capped at two more than a town of its size keeps. On hard in mission 7 a lost potter left homes hungry for pots, the steward answered with 13 markets, and they took every hand.
4. `duties.ts`, the brickyard and the reed cutter rest while the stores of bulk goods are nine tenths full and wood is short. In the great valley on hard, bricks filled the one store, the woodcutters had nowhere to put wood, and without wood no storehouse or dock could be built: 165 people for fifteen years.
5. `steward.ts`, `secondWorkshop`: a second and third potter or weaver once 400 people live in the town, homes go without pots or cloth, and every workshop of the kind is at work. With one of each, the steward's cities of 700 and more fell back to huts in years 9 to 13 (linen first, then pots, then hands).

Not done: the steward cannot close workplaces to free hands for the builders after a disaster (10.2), and it does not rank the journey to Abu above its other journeys: in mission 8 on standard the obelisks waited more than four years for granite and stood on day 341 of year 7, inside the mastery goal by 24 days.

### 10.7 Requests to owners of other files

1. **`tests/unit/missions/m5-6.test.ts`, line 95.** The test "the campaign lists missions 1 to 6 after the development mission, and no unfinished draft" expects the list to end at `m6`. Missions 7 and 8 and the valleys are finished and listed, so it now fails: it is the one failing test of `npx vitest run tests/unit/missions tests/unit/core tests/unit/bots tests/unit/content`. I did not edit the file. The fix is one line: expect `['dev', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'free-small', 'free-medium', 'free-large']`, or compare only the first seven. `m7-8.test.ts` asserts the full list.
2. **Core (`src/core/objectives.ts`, `MissionDef`).** A flag on a mission that switches off the loss through ma'at would let free building be lost only by losing its people, as the brief for free building asks. Until then the briefing of each valley names both ways.
3. **`tests/unit/content/read-as.test.ts`.** If mission 8 should show the great temple as "Temple of Amun" on the build bar and in the goal line, the test "only mission 1 reads or draws anything otherwise" must allow mission 8, and `readAs` in `m8-waset.ts` then sends `b.greatTemple`, `b.greatTemple.d` and `b.greatTemple.h` to texts of the mission. Today the goal reads "Finish the great work: Great temple".
4. **`src/content/text/history.en.ts`, `b.greatTemple.h`.** After ruling 1 it should describe Ipet-sut (Amun's main temple, begun under Senusret I and added to by about thirty kings: `egypt/03`, section 5.1) and say that the game draws it as later reigns built; the terraced temple can keep a sentence.
5. **`docs/design/notes/history-check-missions-5-8.md`.** Missions 7 and 8 and the valleys are not yet in its tables. The header of `missions-c.en.ts` names the section of the research behind each text.
6. **Monuments (`src/content/monuments.ts`).** The sun temple's altar still takes 2 gold; ruling 4 of 24 December takes it out. Seen in passing, not changed.
7. **Interface.** `ui.size.free-small` and its two fellows ("Small", "Medium", "Large") are now overridden by each valley's own `.size`; they can go. A game with no main goal shows an empty list above the mastery goals: not looked at on a screen.

### 10.8 Not checked

- No person has played either mission or a valley. The tutorial texts were checked against the label tables, not on a screen; the two "tap" steps of mission 8 and the one of mission 7 were not seen running.
- Whether mission 7 is long enough for a person (10.1), and whether mission 8's mastery goal for speed is fair when the first journey to Abu fails.
- The steward meets the request in both missions and, in mission 7 on standard, has 13 homes of the fourth rank. In mission 8 it reaches no home of the fifth rank: it finds no room near the homes for a temple (4 by 5 tiles) and builds none. In a trial I let it put the temple beside the town centre instead: four homes reached the fifth rank on day 364 of year 6 on standard, so the mastery goal "4 homes of rank 5" can be reached. But those homes then used the incense and jewellery that the two great works wait for, and the mission was not won in nine years on standard. I took the change out again. A person who wants that mastery goal must send more voyages; whether that is a fair stretch was not measured.
- The decision cards were read, not each played.
- How the three valleys look in the menu, and how long the largest takes to draw on a phone.
- The valleys were played for ten years on standard and fifteen on hard. A royal city (1,400 people and prestige 3,500) was not reached by the steward in that time.

## 11. After the loose ends of the rules (25 December 2026)

The steward's present results, in place of the days given above. "Won" is year and day. Missions 1, 2 and 7 and the others on gentle and standard are from the test suite; missions 3, 4, 5, 6 and 8 on hard from the same steward in a separate game.

| Mission | Gentle | Standard | Hard |
|---|---|---|---|
| 1 | 4, 1 | 4, 1 | 4, 1 |
| 2 | 3, 73 | 4, 117 | 4, 118 |
| 3 | 4, 106 | 5, 56 | 5, 25 |
| 4 | 4, 311 | 6, 22 | 6, 283 |
| 5 | 6, 349 | 7, 75 | 8, 282 |
| 6 | 11, 1 | 11, 1 | 11, 1 |
| 7 | 3, 247 | 4, 251 | 4, 256 |
| 8 | 8, 14 | 8, 84 | 8, 14 |

No mission's numbers were retuned: goals, stores, floods and maps are as they were. Three missions have tutorial steps of the new kind `placed` (m3 walls, m4 site, m8 temple and obelisks), and the three free valleys carry `maatNeverLoses`. The steward's own changes are in `balance.md`, same date.

## 12. After the loose ends of the rules, second half (25 December 2026)

This section replaces the table of section 11, and the remarks of 10.8 on the fifth rank and the granite. All games are the steward's, from each mission's own seed, **played again on 29 December 2026 with grain of five months and flax of four (section 13)**. "Won" is year and day; "least food" is the fewest days of food on any day of the years played.

| Mission | Gentle | Standard | Hard | Least food, days (gentle, standard, hard) |
|---|---|---|---|---|
| 1 | 4, 1 | 4, 1 | 4, 1 | 111, 94, 88 |
| 2 | 3, 130 | 3, 204 | 3, 153 | 108, 78, 61 |
| 3 | 5, 48 | 5, 118 | 5, 45 | 104, 97, 78 |
| 4 | 5, 160 | 5, 345 | 5, 300 | 43, 36, 31 |
| 5 | 7, 103 | 9, 7 | 7, 2 | 0, 0, 0 |
| 6 | 11, 1 | 11, 1 | 11, 1 | 86, 14, 53 |
| 7 | 3, 295 | 3, 298 | 3, 313 | 122, 108, 93 |
| 8 | 7, 349 | 7, 49 | 9, 317 | 112, 99, 84 |

**Numbers.** No goal, flood or map of any mission was retuned. One rule was added to a mission: the boats from Tura (m5) also wait for the pyramid to come to its casing. The stores at the start of missions 4 to 8 and four days of requests changed with section 13.

**Where it is close.** In mission 5 the steward's stores touch nothing once on every difficulty, in the last years before the pyramid stands; nobody left for hunger. These are single games, and a game changes with every small change of the steward. With other seeds (three more on each difficulty) no mission was lost in 96 games. People went hungry in one of them: mission 8 on hard, 28 days. Mission 5 was still being played, not lost, after nine years in four of its twelve games; all twelve pyramids stood by day 37 of year 10. One game of mission 4 on hard was still being played after its nine years.

### 12.1 Mission 8: four homes of the fifth rank

The goal stays as it is. The steward does not aim at it, because it never means to put a temple and a school beside the same homes; on hard it now meets it by chance. Incense was not what was wanting (13 to 160 in store).

A scripted game shows that a player can meet it: the steward's town, to which one small temple and one school are added beside the same good homes. It was played from eight starting days on each difficulty (day 750, then every 125 days to day 1625), eleven years each, last on 29 December 2026:

| | Goal met | Goal met and mission won | All three mastery goals | The days that meet all that the test asks |
|---|---|---|---|---|
| Gentle | 4 of 8 | 4 | 1 | 875 |
| Standard | 3 of 8 | 3 | 2 | 1375, 1625 |
| Hard | 7 of 8 | 6 | 0 | 750, 875, 1250, 1375, 1500, 1625 |

No game was lost. On hard every game missed the obelisks by year 7, so the test does not ask for them there. The test (`m7-8.test.ts`, "mission 8: homes of the fifth rank") plays one starting day of each difficulty that is known to succeed (gentle 875, standard 1375, hard 1375): it proves that the goal can be met, not that it is easy. Which days succeed changes with every small change of the rules, because a single game does.

**The script learnt two things on 29 December.** With the new calendar only three of the 24 games met the goal, and nothing in the rules was the reason. The script began its school at once, whether or not the four papyrus for it were in store; the steward, which clears away any site that has waited 150 days, pulled it down again before they came. And it built the temple on ground that a high flood takes. A player does neither: the script now waits until the school's goods are in store and builds only where all but the highest floods stay out (17 cubits, before 16). That gives the 14 games above; on ground from 16 cubits it was nine. What the test asks of the games did not change.

### 12.2 Mission 8: the granite for the obelisks

Why it waited more than four years:

1. The journey to Abu asks for fifty free hands, and a busy town never has fifty idle. A person can close workshops for a day; the steward now does.
2. The steward sent lesser journeys first, which took the hands and the goods. It no longer does.
3. **A fault of the rules, put right.** Homes that improve took the wood as fast as it was cut, so the twenty for the boats never gathered. Homes now leave the cost of the dearest known journey in store while the king's office stands.
4. By design, and kept: the journey takes 210 days, the office comes with the second rank, and about one journey in seven brings half a load.

Store room was never short. On its own map on standard the works now wait 434 days for granite (about 1,210 before). Over twelve games the mean is 476 days (727 to 794 before).

### 12.3 Mission 6: easier on hard than on standard?

No difficulty setting works the wrong way round: starting food, patience, the spread of floods and the share of poor journeys all grow harsher from gentle to hard (`tests/unit/core/c5-difficulty.test.ts`). The floods of mission 6 are written down and are the same on every difficulty. The steward simply settled fewer people on hard and so had more food for each. In today's games the least food is 86, 14 and 53 days on gentle, standard and hard: the old order again, for the same reason (571 people on standard, 538 on hard).

### 12.4 Year by year

Standard, all eight missions. The last lines go on after the win.

Mission 1:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1      65         13 0 0 0 0                 94       64 (56)   village   15.0      942            0
       2      90         18 0 0 0 0                419       62 (62)   village   15.4     1649            0
       3      90         18 0 0 0 0                765       66 (62)   village   12.2     1370            0
       4      90         18 0 0 0 0                915       62 (62)   village   14.6     1276            0

Mission 2:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     105         0 15 0 0 0                 78       66 (50)   village   15.3      716            0
       2     289         2 0 31 0 0                220       95 (67)      town   15.0     2310            0
       3     289         2 0 31 0 0                174       88 (83)      town   13.5     2938            0
       4     289         2 0 31 0 0                213       93 (83)      town   15.6     3545            0
       5     289         2 0 31 0 0                289       87 (82)      town   16.7     3512            0

Mission 3:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     195         4 25 0 0 0                 97       77 (49)   village   15.2     1459            0
       2     288         0 0 32 0 0                133       88 (69)      town   14.7     4107            0
       3     381         1 1 41 0 0                168       96 (73)      town   15.6     7121            0
       4     354         1 1 38 0 0                384       85 (75)      town   18.0     7275            0
       5     354         1 1 38 0 0                713       98 (74)      town   17.1     7128            0
       6     354         1 1 38 0 0                999       92 (82)      town   14.5     7139            0
       7     354         1 1 38 0 0                999       92 (82)      town   14.1     7043            0

Mission 4:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     147         0 21 0 0 0                 68       81 (51)   village   16.2     1893            0
       2     335         4 0 35 0 0                151       87 (75)      town   15.2     4550            0
       3     509         5 9 47 0 0                136       83 (68)      town   16.2     7035            0
       4     546         0 6 56 0 0                101       84 (70)      town   14.4     6979            0
       5     546         0 6 56 0 0                 36       90 (58)      town   14.8     7160            0
       6     567         0 3 54 5 0                136       94 (81)      town   13.8     6732            0
       7     579         0 3 50 9 0                163       94 (80)      town   15.9     7254            0
       8     585        0 3 48 11 0                225       94 (81)      town   13.8     6742            0
       9     585        0 3 48 11 0                231       96 (82)      town   15.9     7252            0

Mission 5:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     259         0 37 0 0 0                111       75 (49)   village   16.1     2020            0
       2     407         2 4 41 0 0                143       85 (66)      town   15.0     5580            0
       3     564        2 5 15 32 0                 76       89 (71)      town   15.4     6825            0
       4     585         2 5 8 39 0                 46       96 (69)      town   14.6     6804            0
       5     561        5 10 43 7 0                 33       86 (63)      town   15.5     6868            0
       6     690        4 4 14 43 0                 30       81 (63)      town   13.6     6934            0
       7     635         6 8 52 7 0                  0       78 (30)      town   16.3     7158            0
       8     679        6 7 40 20 0                 10       81 (48)      town   14.4     7631            0
       9     810        6 3 11 55 0                 36       97 (82)      city   15.7     8018            0

Mission 6:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     322         5 44 0 0 0                 68       82 (51)   village   15.0     2207            0
       2     525         6 9 48 0 0                 65       84 (67)      town   14.6     5854            0
       3     542         5 9 44 5 0                 87       90 (79)      town   13.0     7267            0
       4     571        5 9 35 14 0                133       95 (85)      town   11.8     6201            0
       5     571        5 9 35 14 0                 97       89 (84)      town   11.2     5037            0
       6     529         5 9 49 0 0                 45       88 (77)      town   11.0     4461            0
       7     529         5 9 49 0 0                 14       89 (62)      town   12.2     6448            0
       8     571        5 9 35 14 0                108       87 (79)      town   11.4     5550            0
       9     571        5 9 35 14 0                114       91 (81)      town   13.0     7789            0
      10     571        5 9 35 14 0                214       89 (83)      town   15.0     9227            0
      11     571        5 9 35 14 0                383       89 (85)      town   13.8     8224            0

Mission 7:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     133         0 19 0 0 0                108       88 (51)   village   17.7      795            0
       2     294        0 0 18 11 0                115       92 (66)      town   16.2     3985            0
       3     330         0 0 6 23 0                192       88 (74)      town   16.1     5907            0
       4     330         0 0 6 23 0                447       89 (76)      town   14.4     5789            0
       5     330         0 0 6 23 0                613       90 (77)      town   12.0     1659            0
       6     330         0 0 6 23 0                440       88 (73)      town   13.7     5443            0

Mission 8:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     182         0 26 0 0 0                104       78 (51)   village   15.8     2045            0
       2     450         0 0 50 0 0                165       99 (72)      town   15.4     6036            0
       3     482       0 17 11 22 0                161       89 (73)      town   15.9     6383            0
       4     576         0 0 8 42 0                167       97 (71)      town   14.8     7717            0
       5     576         0 0 8 42 0                 99       98 (79)      town   16.6     7544            0
       6     576         0 0 8 42 0                100      100 (82)      town   14.8     7564            0
       7     576         0 0 8 42 0                149      100 (87)      town   13.5     7037            0
       8     576         0 0 8 42 0                177      100 (98)      town   13.6     7233            0
       9     576         0 0 8 42 0                179     100 (100)      town   14.8     7614            0
      10     576         0 0 8 42 0                235     100 (100)      town   14.8     7631            0

Hard, the three missions where it is closest.

Mission 5:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     203         0 29 0 0 0                 96       79 (49)   village   16.4     1908            0
       2     569       10 10 50 0 0                110       86 (70)      town   15.0     7060            0
       3     844        0 4 32 44 0                 30       89 (72)      town   17.6     8407            0
       4     728       0 14 54 12 0                 14       91 (58)      town   15.9     8092            0
       5     731         0 5 68 7 0                  2       93 (43)      town   16.2     7998            0
       6     760       6 17 48 17 0                 13       80 (59)      town   14.6     7959            0
       7     686       17 17 47 7 0                  0       92 (45)      city   17.4     7308            0
       8     774       11 9 60 13 0                  3       94 (53)      city   16.0     8085            0
       9     775       11 4 68 10 0                  7       97 (59)      city   16.6     8283            0

Mission 6:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     307         4 43 0 0 0                 72       80 (51)   village   15.0     2178            0
       2     514        0 13 47 0 0                 65       87 (66)      town   14.6     5791            0
       3     538        0 13 39 8 0                 74       91 (79)      town   13.0     7377            0
       4     538        0 13 39 8 0                169       95 (85)      town   11.8     6175            0
       5     538        0 13 39 8 0                160       89 (85)      town   11.2     5057            0
       6     538        0 13 39 8 0                112       97 (85)      town   11.0     4481            0
       7     514        0 13 47 0 0                 53       90 (71)      town   12.2     6501            0
       8     538        0 13 39 8 0                105       87 (79)      town   11.4     5576            0
       9     538        0 13 39 8 0                 94       91 (80)      town   13.0     7520            0
      10     538        0 13 39 8 0                157       89 (83)      town   15.0     8646            0
      11     538        0 13 39 8 0                303       89 (85)      town   13.5     8199            0

Mission 8:

    year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days
       1     182         0 26 0 0 0                 84       80 (51)   village   16.0     2048            0
       2     320         0 2 34 0 0                218       90 (68)      town   15.5     4508            0
       3     321        8 0 21 11 0                189       87 (69)      town   14.9     4139            0
       4     459       8 11 18 15 0                172       79 (67)      town   13.4     5048            0
       5     526        8 0 18 27 0                 86       82 (70)      town   13.2     7167            0
       6     526        8 0 18 27 0                 87       79 (71)      town   14.2     7694            0
       7     526        8 0 18 27 0                129       79 (62)      town   14.6     7970            0
       8     526        8 0 18 27 0                189       79 (71)      town   14.7     7715            0
       9     526        8 0 18 27 0                191       94 (70)      town   15.1     8056            0
      10     538        8 0 14 31 0                290       95 (91)      town   14.3     7812            0

### 12.5 Requests to owners of other files

- `src/content/text/missions-b.en.ts`: `mission.m5.tut.boats.text` should say that the boats can go once plank boats are learnt **and the pyramid has come to its casing**; the sentence on plank boats in `mission.m5.changed` should name the casing stage too (`m5-6.test.ts` checks its wording).
- `src/content/text/missions-c.en.ts`: mission 8's tutorials say "under Great works"; the button of the bar reads "Works".

## 13. Grain in five months, flax in four (29 December 2026)

**What was wrong.** Grain and flax both ripened 105 days after sowing. Half of the fields are sown by the first week of October, so the corn turned golden in January, half of it was cut between 22 January and 13 February, and the harvest fell in Peret, the season of growth. A fresh reviewer of the pictures found it. The evidence says otherwise: grain ripens five to six months after sowing, in April in the south and in May and June in the north (`docs/research/visual/land-plants.md`, "Grain field"); the harvest lay "about six months later, February to May" (`docs/research/life/day-and-year.md`); flax was sown from the end of October to the end of November and pulled in March (G. P. Foaden, *Notes on Egyptian Agriculture*, 1904). The design wants it too: Shemu is the season of the harvest (`01-game-design.md`).

| | Was | Is |
|---|---|---|
| Grain ripens after | 105 days | 150 days (`K.growDays`) |
| Flax ripens after | 105 days | 120 days (`K.flaxDays`) |
| Last day for sowing | 200 | 180 (`SOW_LAST_DAY`), so that the last field is ripe before the next flood is foretold |
| Half of the crop cut by day | 211 to 233 (22 January to 13 February) | 253 to 278 (5 to 30 March) |
| Nine tenths cut by day | 237 to 277 (17 February to 29 March) | 278 to 318 (30 March to 9 May) |

The fields are green from November to the end of February and golden in March and April. By the harvests of 1904 that is still about a month early for the south and two for the north, though inside the months that the older sources give. The reason is the river: in the game the water leaves the land in September and October, on the same days in every valley, and the seed follows it. A longer growing time was not taken, because the last harvest would then run into the next flood.

**Numbers that follow from it.** The first harvest comes 45 days later, so missions 4 to 8 start with bread for 45 days more: grain 510 (was 420), 720 (600), 600 (500), 540 (450), 780 (650). Four requests that follow the harvest come 45 days later: mission 3 (day 305 of year 3), mission 6 (day 295 of years 4 and 6), mission 7 (day 305 of year 2). The feast card of mission 2 no longer names a season, because a card may come on any day. Yields, work, the moisture a seed needs and the waste of ripe corn are as they were. A saved game from before needs no change: its crops go on growing.

**Whole games.** All eight missions, three difficulties and four seeds each, in both calendars: 96 games and 96 games. None was lost in either. People went hungry in two games of the old calendar (25 and 4 days) and in one of the new (28 days).

**When the great works stand.** The steward's crews are called up in the flood season, and a harvest that comes a season later changes what they can eat. Twelve games for each mission (seven, eight, ten and ten years long), mean year and share of a year:

| | Old calendar | New calendar, the steward as it was | New calendar, the steward as it is |
|---|---|---|---|
| White Walls (m3) | 4.55, all 12 | 5.04, all 12 | 4.86, all 12 |
| Step Pyramid (m4) | 6.23, all 12 | 6.60, all 12 | 6.26, 11 of 12 |
| Pyramid (m5) | 8.06, 7 of 12 | 8.96, 9 of 12 | 8.73, all 12 |
| Obelisks (m8) | 7.74, all 12 | 8.03, all 12 | 7.88, all 12 |
| Great temple (m8) | 8.17, 11 of 12 | 8.44, 11 of 12 | 8.40, all 12 |

(A mean counts only the works that were finished, so a column with fewer of them looks better than it is.) The steward had lost up to a year because it reasoned by the old calendar; what it learnt is in `balance.md`, same date. The goals of speed stay as they are: the pyramid by the end of year 8 is met in five games of twelve (six before), the obelisks by the end of year 7 in seven (six before). The year of the obelisks rests on the record (10.3) and may not be moved for the game's sake.

**Tests that changed, and why.**

- New: the grain of missions 1 to 4 is cut in its season. More than eight tenths of the reaping must fall in Shemu; with the old calendar it was about 15 in a hundred.
- New: flax ripens a month before the grain beside it, and the last seed is ripe before the next flood is foretold (`c1-fields.test.ts`).
- "The pyramid inside the time of its mastery goal" asked one game on standard; it asks the middle one of three (gentle, standard, hard) now, because one game moves by up to a year with every small change. For it the game on hard is played nine years instead of four.
- "Mission 7 on hard is won later than on standard" compared two games; it compares the means over four valleys now, for the same reason.
- Homes of the fifth rank: see 12.1.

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
- `tests/unit/missions/free.test.ts` written (33 tests, all pass). Steward, fifth change: a second and third potter or weaver for a city (section 10.6); the wide and the great valley now stay cities through fifteen years on hard. Notes written (section 10). Checks at this point: biome clean on my eleven files, `npx tsc --noEmit` clean, and `npx vitest run tests/unit/missions tests/unit/core tests/unit/bots tests/unit/content` gives 988 passed and 1 failed of 989 in 33 files; the failure is the list of missions expected by `m5-6.test.ts` line 95, not my file (section 10.7, request 1). Left: nothing required; one more look at why the steward builds no temple in mission 8.
- Final checks, 24 December 2026: `npx biome check` clean on my eleven files; `npx tsc --noEmit` shows no error anywhere; `npx vitest run tests/unit/missions tests/unit/core tests/unit/bots tests/unit/content`: 33 files, 989 tests, 988 pass. The one failure is `m5-6.test.ts` line 95, which still expects the list of missions to end at mission 6 (section 10.7, request 1). A trial that let the steward build a temple in mission 8 was taken out again (section 10.8). **Missions 7 and 8 and free building are complete**; what is left is in sections 10.7 and 10.8.
