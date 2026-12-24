# History check: missions 5 to 8

24 December 2026. The accuracy pass, part two of three. Every statement of historical fact that a player reads in missions 5 and 6 was set beside the research in `docs/research/egypt/` and the designer's rulings. This file lists each statement, what supports it and what was done. Missions 7 and 8 and free building are added below by the engineer who checks them.

## Progress

(One line for each file as soon as it is checked and corrected. Whoever takes this work over begins where the lines end.)

- Started (missions 5 and 6): research read (documents 1, 2, 5, 6, 7, 8, the synthesis and the rulings). Baseline: the tests of missions 5 and 6 and of the content pass (95 of 95). Nothing corrected yet.
- Mission 5, text (`mission.m5.*`, `card.m5.*`, `req.m5.*`, `partner.m5.*`, `exp.m5.*` in `missions-b.en.ts`): checked and corrected in the text. Nothing left.
- Mission 6, text (`mission.m6.*`, `card.m6.*`, `req.m6.*`, `partner.m6.*`, `exp.m6.*` in `missions-b.en.ts`): checked and corrected in the text. Nothing left.
- `m5-giza.ts` and `m6-lean-years.ts` (what each allows, and the comments that state history): checked. Nothing removed from what either allows; comments corrected; the note on plank boats added to mission 5's history card. Nothing left.
- `sources.ts` (missions 5 and 6): checked against the research documents' own lists; mission 5 gained two works and mission 6 one. Nothing left.
- `tests/unit/missions/m5-6.test.ts`: the one expectation that quoted a corrected sentence (plank boats "older than Khufu") now expects the new wording; assertions added for the new caveats. No test that proves a mission can be won was touched. Nothing left.
- Tables below written; checks run (see "Checks"). **Missions 5 and 6 are complete.** Missions 7 and 8 and free building: not begun in this file.
- Started (missions 7 and 8 and free building): research read (document 3 sections 1, 2, 4.2, 5.1, 5.8, 6.5, 6.6, its gaps and verification log; documents 1, 5, 6, 7 and 8 where they touch these missions; the synthesis; the rulings). Baseline: the tests of missions 7 and 8, of free building and of the content pass (167 of 167). The texts already carried ruling 1 of the historians' reports (Amun's temple at Ipet-sut) in the briefing and the card, but not the `readAs` name, nor the electrum. Nothing corrected yet.
- Mission 7, text (`mission.m7.*`, `card.m7.*`, `req.m7.*`, `partner.m7.*`, `exp.m7.*` in `missions-c.en.ts`) and `m7-faiyum.ts` (what it allows; comments that state history): checked, 57 statements; 6 changed in the text (houses of the town, its population, the school, bronze, the rope card, the census card) and four comments. Left for mission 7: its table below, its test expectations, its sources.
- Mission 8, text (`mission.m8.*`, `card.m8.*`, `req.m8.*`, `partner.m8.*`, `exp.m8.*`) and `m8-waset.ts`: checked and corrected in the text (the widow, the barge, the ten years, the court in the north, the fleet's return, the 27 days of Opet, bronze); the electrum added to the card; the great temple shown as "Temple of Amun" through `readAs`, with its own description and note (`mission.m8.as.*`); comments corrected. Left for mission 8: its table below.
- Free building (`mission.free-*`, `partner.free.*`, `exp.free.*`, `free.ts`): checked; two sentences corrected (the card's "no new town ever", the afterword's "every town"); sources added (it had none). Nothing changed in `free.ts`. Left: its table below.
- `sources.ts` (missions 7 and 8, the three valleys): checked against the research documents' own lists; mission 7 gained two works, mission 8 two, each valley four. Source 41 of document 3 (the translation of the obelisk's inscription) is not in `src/content/sources.ts` and cannot be cited yet: see the requests.
- Tests: `m7-8.test.ts` and `free.test.ts` expect the corrected wording and the new caveats; `tests/unit/content/read-as.test.ts` allows mission 8's three texts and no others. No test that proves a mission can be won was touched.

## Totals for missions 5 and 6

| Mission | Statements checked | Kept | Softened | Corrected | Removed | Added (a caveat the card lacked) |
|---|---|---|---|---|---|---|
| 5 | 61 | 45 | 3 | 6 | 0 | 7 |
| 6 | 53 | 43 | 2 | 1 | 0 | 7 |
| Both | 114 | 88 | 5 | 7 | 0 | 14 |

Of 114 statements, 26 were changed: five softened, seven corrected, and 14 caveats added where a card was silent. Nothing had to be removed. Of the 88 kept, a few gained a word from the same line of the research; the row says so. The text of both missions had been written with care, and the rulings on the known traps were already kept: no Sphinx and no later pyramid at Giza, no claim that poor floods ended the Old Kingdom, no year for the reunion, no name for the town. The most serious, by name:

1. **Mission 5, "what the game changed":** "Boats built of planks were older than Khufu." The research found no first date for plank boats, and the rulings forbid giving one. The card now says only what an opened source records (a ship of 100 cubits in the annals of Sneferu, the king before Khufu) and that learning plank boats first is the game's device.
2. **Mission 5, "what we know":** Khufu's builders "were housed and fed", stated as known. The evidence is the town of the builders of the two later pyramids; where Khufu's own builders lived is not found. The sentence now speaks of that town.
3. **Mission 6, the rock-cut tomb:** the mission offers it as a mastery goal, and the only note on it in the game (`b.rockTomb.h`, not in this package) describes the kings' hidden tombs opposite Waset, some six centuries later. The mission's card now says that the tomb is a governor's own, in his district, and not a king's. A request below asks for the note itself to be corrected.
4. **Mission 5, afterword:** "three built in the next three centuries each hold 2 to 4 per cent of the stone of Khufu's", after "Later pyramids were far smaller". The third of them, Pepi II's, was built nearly four centuries after Khufu; the figures are volumes; and Khafre's pyramid, which is "later", is nearly as large as Khufu's.
5. **Mission 5, "what the game changed":** the builders "were counted in thousands". Nobody counted them: every figure is a modern estimate. Also the boats "brought the fine casing stone", where the research says "probably casing".
6. **Mission 6, "what we are unsure of":** nothing said that the research could not find what daily life was like in a provincial town of this age (its texts are governors' boasts), nor that Ankhtifi's dates are not found, nor that some scientists doubt the dry phase was one event.
7. **Mission 5, "what we are unsure of":** nothing said that the length of Khufu's reign is itself uncertain (23 years on the game's dates, yet the logbook is dated to year 26 or 27, and the card speaks of "about 26 years" of building), nor that the builders' rations are a reckoning.
8. **Both missions:** the physician's house and the local court were offered without a word, although the research has physicians of this age only from a work not re-read and the local court from New Kingdom evidence. Mission 4's card already says this of the physician.

## How to read the tables

"Support" names the research document and section; a number in square brackets is that document's own source number, an opened work. "[R n]" and "[S n]" are standard works the researchers relied on from memory: the research itself calls such statements "likely but unchecked", so the game may not state them as plain fact. "Done" begins with one of: kept, softened, corrected, added. "(missing)" marks a caveat the card did not carry.

## Mission 5: Giza under Khufu, c. 2570 BC

| Key | Statement | Support | Done |
|---|---|---|---|
| `mission.m5.title` | "The Horizon of Khufu" | 07 §3.2 [3]: Merer's log calls the pyramid Akhet-Khufu; 08 A1 entry 10 | kept |
| `mission.m5.place` | Giza | 08 A1 entry 10; a modern name | kept; "as the place is now called" added to `known` |
| `mission.m5.date`, `yearBC` | c. 2570 BC | 02 §1: inside Khufu's reign on the Oxford dates; rulings, Missions | kept |
| `mission.m5.line` | Stone from the quarry, stone by boat, granite from Abu | 07 §1 table [1]; rulings §6 | kept |
| `mission.m5.brief` | Khufu's tomb at Giza is a pyramid | 07 §1 | kept |
| `mission.m5.brief` | "greater than any built before it" | 07 §1 [4]: 2.6 million m³ against 1.69 million for the largest before it (our comparison of the table's figures) | kept |
| `mission.m5.brief` | Core stone from quarries beside it; granite for the king's chamber from the far south | 07 §1 table [1] | kept |
| `mission.m5.brief` | Boat crews bring stone later in the work | 02 Verification log [25]: probably casing, in the last years of the reign | kept (an instruction; the card carries the "probably") |
| `mission.m5.brief` | Crews housed and paid in bread and beer every day | 05 §2.1 [10][12]: bakeries, breweries, tombs stocked with bread and beer, all of the later town | kept as an instruction; the card now says the ration is ours |
| `mission.m5.known` | 146.6 m high when new, base about 230 m, about 2.3 million blocks | 07 §1 table [1][4] | kept |
| `mission.m5.known` | The core was cut just south of the pyramid | 07 §1 table [1] | kept |
| `mission.m5.known` | White casing stone from Tura, about 10 km away | 07 §1 table [1] | kept |
| `mission.m5.known` | Granite of the king's chamber from Aswan, more than 900 km upriver | 07 §1 table [1]; §3.2 [7]: about 930 km by barge | kept |
| `mission.m5.known` | Logbooks found in 2013 at Wadi al-Jarf; the oldest inscribed papyri known | 07 §3.2 [3]; 02 Verification log, confirmed | kept |
| `mission.m5.known` | The inspector Merer; about 40 boatmen; stone from Tura to Akhet-Khufu | 07 §3.2 [3], confirmed | kept |
| `mission.m5.known` | "The builders were Egyptians who owed the king their labour: not slaves" | 07 §3.5 [8]: "people of every rank owed obligatory labour"; 05 §2.2 [9][10]: "everyone owed service to someone above" | softened: "owed their labour as a duty" (the research does not say it was owed to the king in person) |
| `mission.m5.known` | Named gangs, one called "Friends of Khufu" | 07 §3.5 [2][8]; 05 §2.1 [10] | kept |
| `mission.m5.known` | "and were housed and fed", said of Khufu's builders | 07 §3.5 [20]: the evidence is the town of the two later reigns; 02 "Not found": where Khufu's builders lived | corrected: "A town of the builders of the next two pyramids has been dug at Giza: they were housed and fed" |
| `mission.m5.unsure` | Two schemes of dates: c. 2589 to 2566 BC, or c. 2509 to 2483 BC | 02 §1 [26] | kept (the other scheme is named as another scheme, as the ruling asks) |
| `mission.m5.unsure` | (missing) the length of the reign is itself uncertain | 02 §1 [25]; 07 Gaps: 23 years on these dates, logbook dated to year 26 or 27 | added |
| `mission.m5.unsure` | Nobody knows how many built it; estimates from about 10,000 at a time to 40,000 at the peak | 07 §1 table [1][9][11] | kept |
| `mission.m5.unsure` | (missing) the builders' food is a reckoning | 07 §3.5: the two published supplies of animals do not agree [9][11]; rulings: no figures for the supply | added, without a figure: "How much food each builder was given is a modern reckoning too" |
| `mission.m5.unsure` | How the highest courses were raised is not known; ramps of some kind; no layout proven | 07 §3.3 [2] | kept |
| `mission.m5.unsure` | Where Khufu's own builders lived has not been found | 02 "Not found"; 07 §3.5 | kept |
| `mission.m5.unsure` | The workers' town is best dated to Khafre and Menkaure | 07 §3.5 [20] | kept; "its excavators think it was probably Khufu's base as well" added, from the same source |
| `mission.m5.unsure` | The Sphinx is attributed to Khafre or to Khufu | 07 §1 [5] | kept |
| `mission.m5.changed` | The real pyramid "is said to have taken about 26 years" | 07 §1 table [1] | kept |
| `mission.m5.changed` | Its builders "were counted in thousands" | 07 §1 table: estimates only | corrected: "are reckoned at ten thousand or more" |
| `mission.m5.changed` | The town is modelled on the later workers' town | rulings, Missions; 07 §3.5 | kept |
| `mission.m5.changed` | (missing) what the later town shows of food, and that the ration is the game's | 05 §2.1 [10][12]; 07 §3.5 [8] | added: "which had bakeries and breweries. How much bread and beer a builder was given is not recorded: the ration in the game is ours" |
| `mission.m5.changed` | The game takes the Sphinx to be Khafre's and shows none | rulings, Missions; 02 §11.3 | kept |
| `mission.m5.changed` | The other pyramids of Giza were not yet built | 02 §8, §11.3 | kept |
| `mission.m5.changed` | The boats from Tura "brought the fine casing stone, late in the reign" | 02 Verification log [25]: "probably casing, in the last years of the reign" | softened: "fine white stone, probably for the casing" |
| `mission.m5.changed` | "Boats built of planks were older than Khufu" | unsupported as worded: 02 §10 and rulings §7: no first date found for plank boats | corrected: "Large ships were not new: the annals of Sneferu, the king before Khufu, record one 100 cubits (about 52 m) long" (02 §8 [14]); learning plank boats first is named as the game's device |
| `mission.m5.changed` | Abu is Elephantine, the island in the river beside modern Aswan | rulings §6; 08 A3 entry 23 | kept |
| `mission.m5.changed` | (missing) how long a journey for granite took | 07 "Not found" | added: "the months it takes in the game are ours" |
| `mission.m5.changed` | The Sinai expedition for copper is the game's own | 05 §4.3 [1]: copper from the Eastern Desert and Sinai; 02 §8 [14]: Sneferu's annals have turquoise from Sinai | kept; "Copper did come from Sinai" added |
| `mission.m5.changed` | The harbour's request and the decisions are the game's own | rulings, historians' reports 6 | kept |
| `mission.m5.changed` | (missing) the physician's house and the local court at c. 2570 BC | 06 §6.4: Old Kingdom physicians from [S15] only; 06 §3: the local court from [S4], with evidence from the New Kingdom village | added: "our guesses for this date" |
| `mission.m5.changed` | (missing) the star calendar offered as a discovery | 01 §12 gives no date for the calendar's beginning; rulings §7 All | added |
| `mission.m5.after` | Khufu's pyramid still stands | 07 §1 table: 138.5 m today | kept |
| `mission.m5.after` | Khafre and Menkaure, later kings of his dynasty, built beside it | 07 §1 [4][5]; 02 §8 | kept |
| `mission.m5.after` | Menkaure's "has a tenth of its volume and was unfinished when he died" | 07 §1 [4][5]; §3.6: "numerous signs of unfinished work", completed by his successor | softened: "about a tenth", "the work was unfinished" |
| `mission.m5.after` | "Later pyramids were far smaller: three built in the next three centuries each hold 2 to 4 per cent of the stone" | 07 §1 [4]: Sahure, Unas and Pepi II, 2 to 4% by volume; Pepi II's reign ends c. 2184 BC, nearly four centuries on; Khafre's has 2.21 million m³ | corrected: "After those three ... three built in the centuries that followed each have 2 to 4 per cent of the volume" |
| `mission.m5.after` | By c. 2150 BC the kingdom had come apart | 02 §9; rulings §7 | kept |
| `mission.m5.tut.scale.*` | A greater work than a step pyramid; gather bread and beer first | the game's rules; no statement of history | kept |
| `mission.m5.tut.granite.*` | The king's chamber is of granite; none at Giza; the journey takes months | 07 §1 table [1]; the months are the game's (said on the card now) | kept |
| `mission.m5.tut.boats.*` | A boat crew to Tura after learning plank boats | the game's device (said on the card) | kept |
| `partner.m5.delta`, `partner.m5.south` | "The Delta", "The towns of the south"; everyday goods only | rulings §6; 05 §1.5: Old Kingdom tomb scenes of markets | kept |
| `exp.m5.tura` | "The quarries of Tura" | 07 §3.1 [1][3]; a modern name, and the research gives no ancient one | kept |
| `exp.m5.abu` | "Abu (Elephantine)" | rulings §6 | kept |
| `exp.m5.sinai` | "Sinai" | 05 §7 | kept |
| `req.m5.harbour.*` | A harbour below the pyramid where the stone boats unload | 07 §3.2 [3]: the log names a harbour at Giza | kept; the request itself is the game's |
| `card.m5.tombPlot.*` | An overseer asks leave to build his tomb near the pyramid, in brick | 07 §3.5 [11]: builders' mud-brick tombs beside the pyramids; overseers' larger tombs from pages not opened [12] | kept as an invented situation; the comment in `m5-giza.ts` now says which part is from an opened source |
| `card.m5.hurt.*` | Men hurt when a sledge slips on the ramp | 07 §3.5 [8][11]: "hazardous business", arthritis and worn backs | kept as an invented situation; the comment's "healed injuries" is from pages not opened, and now says so |
| `card.m5.gangs.*` | Two gangs race; one is the Friends of Khufu | 07 §3.5 [2][8] | kept as an invented situation |
| `m5-giza.ts`, header | "No Sphinx ... stood on the plateau yet", as a fact | 07 §1 [5]: attributed to Khafre or Khufu | corrected (a comment, not shown): the game takes it to be Khafre's |
| `m5-giza.ts`, `m5.tura` | Comment: "boats of planks were in fact older than Khufu" | as above | corrected (a comment, not shown) |
| `m5-giza.ts`, `m5.tura` | A crew of 40 for the stone boats | 07 §3.2 [3] | kept |
| `m5-giza.ts`, `start.known` | Copper tools are old by now | rulings §7; 05 §4.3 [19] | kept |
| `m5-giza.ts`, `historyCards` | (missing) the note on plank boats, which tells of the ship buried beside this pyramid | 05 §4.1 [15]; 07 §2 [5] | added: `disc.plankBoats.h` |

## Mission 6: a town in Upper Egypt in the lean years, c. 2150 BC

| Key | Statement | Support | Done |
|---|---|---|---|
| `mission.m6.title` | "The lean years" | 08 Part B; 02 §9 | kept |
| `mission.m6.place` | "A town in Upper Egypt", with no name | rulings; 02 "Not found": no such town is described | kept |
| `mission.m6.date`, `yearBC` | c. 2150 BC | 02 §1; rulings | kept |
| `mission.m6.line` | "No king will help" | 02 §9 [22]: kings at Nen-nesu, their power slight | kept as the game's premise; the card names those kings |
| `mission.m6.brief` | The kingdom has come apart; governors rule their own districts | rulings §7; 02 §9 | kept |
| `mission.m6.brief` | Scholars argue over why; the game sets a run of poor floods as the test | rulings §7; 02 "Where sources disagree" | kept |
| `mission.m6.brief` | Canals lead low water to the fields | 01 §11 [1]: feeder canals gave more land watered in a poor flood | kept |
| `mission.m6.brief` | Whether neighbours may share your grain | 02 §9 [21]: governors' claims | kept (the game's choice) |
| `mission.m6.known` | "By c. 2150 BC the line of kings at Memphis had ended" | 02 §1: Dynasties 7 and 8 at Memphis to c. 2160 BC [R1], or 2181 BC [22] | kept; the city is now "White Walls (Memphis)", as in missions 3 and 4 (08 A1 entry 9; C4: Egyptian form first) |
| `mission.m6.known` | A new line ruled from Nen-nesu (later Herakleopolis) from c. 2160 BC | 02 §9 [22]; 08 A2 entry 14 | kept |
| `mission.m6.known` | Nen-nesu lay far downriver | 08 A2 entry 14: by the entrance to the Faiyum | kept |
| `mission.m6.known` | Governors ran their districts with their own troops and grain | 02 table 10a [21] | kept |
| `mission.m6.known` | Their power had been growing for generations; posts passed from father to son | 02 §8 [20] | kept |
| `mission.m6.known` | "royal decrees had freed temples from tax" | 02 §8 [20]: "temples win tax exemptions, as in Pepi II's decree for the temple of Min" | softened: "some temples" |
| `mission.m6.known` | Governors were buried in decorated tombs cut into the rock of their own districts | 02 tables 10a and 10b [18][21]; 06 §5 | kept |
| `mission.m6.known` | Ankhtifi of Hefat, south of Waset (Thebes) | 02 §9 [21] | kept |
| `mission.m6.known` | He says "the whole of Upper Egypt died of hunger" while he sent grain to other towns | 02 §9 [21]; 01 §8 [12] | kept |
| `mission.m6.known` | Many records of climate show a dry phase from about 2200 BC | 01 §8 [13] | kept; the doubt is now under "unsure" |
| `mission.m6.unsure` | Why the kingdom came apart is argued over; the causes most often given are political | 02 §9 [20][22] | kept |
| `mission.m6.unsure` | Low floods were at most one strain on a state already weakened | 02 §9, the researchers' own judgement; 01 §8, Butzer [1] | kept ("the cautious reading") |
| `mission.m6.unsure` | One study reports failing flow; evidence from Abu once seemed to show floods above the average | 01 §8 [13][12] | kept; "Abu (Elephantine)" at its first mention in this mission |
| `mission.m6.unsure` | (missing) the dry phase itself is doubted | 01 §8 [13]: some hold it was not global and has no clear timeline | added |
| `mission.m6.unsure` | Ankhtifi's words are of his time but self-praise; such claims are common | 01 §8 [12]; 02 §9 | kept |
| `mission.m6.unsure` | How bad the hunger was is not known | 08 Part B; 02 §11.1 | kept |
| `mission.m6.unsure` | (missing) Ankhtifi's dates | 02 §9 and "Not found" | added: "nor are the years in which he lived" |
| `mission.m6.unsure` | (missing) daily life in a provincial town of this age | 02 "Not found": "the texts are governors' boasts" | added |
| `mission.m6.unsure` | (missing) how far the kings at Nen-nesu were obeyed | 02 §9: "held the north and Middle Egypt (unverified) [R1]"; their power "looks slight" [22] | added (the messenger's card rests on it) |
| `mission.m6.changed` | The town has no name: it stands for many | rulings | kept |
| `mission.m6.changed` | (missing) the town's homes, food and daily life | 02 "Not found" | added: "follow evidence from other places and times" |
| `mission.m6.changed` | The run of poor floods is the game's own test; the heights are ours | rulings §7 | kept |
| `mission.m6.changed` | The requests, the messenger and the decisions are the game's own; no real governor appears | rulings, historians' reports 6 | kept |
| `mission.m6.changed` | "found no record of expeditions abroad in these years" | 02 table 10b: "Royal expeditions abroad: not found" | softened: "royal expeditions" |
| `mission.m6.changed` | The party sent into the desert for copper is the game's own | 05 §4.3 [1]: copper from the Eastern Desert | kept |
| `mission.m6.changed` | No fighting is shown, though governors fought their neighbours | 02 §9 [21][22] | kept |
| `mission.m6.changed` | (missing) whose the rock-cut tomb is | 02 tables 10a and 10b; 06 §5: rock-cut tombs in the provinces; 07 §1: the kings' rock tombs from c. 1539 BC | added: "a governor's own tomb in his district ... not a king's tomb: the hidden royal tombs opposite Waset (Thebes) were first cut about six centuries later" |
| `mission.m6.changed` | (missing) the physician's house and the local court at c. 2150 BC | 06 §6.4 [S15]; 06 §3 [S4] | added: "our guesses for this date" |
| `mission.m6.after` | The country stayed divided for a century or more | 02 §9: from c. 2160 BC to shortly before year 39 of Mentuhotep II | kept |
| `mission.m6.after` | Rulers at Waset, dated from c. 2125 BC, pushed north | 02 §1 [R1], the chronology used throughout; §9 [22] | kept |
| `mission.m6.after` | Mentuhotep II became king c. 2055 BC and later defeated Nen-nesu; the year is not known | 02 §9 [23]; rulings | kept |
| `mission.m6.after` | The age that began with him is called the Middle Kingdom | 02 §9 [R1]; 08 Conventions | kept |
| `mission.m6.tut.stores.*` | Granaries carry a town through lean years | 01 §8, Butzer [1] | kept |
| `mission.m6.tut.lowGround.*` | The lowest ground lies far from the river, at the desert's foot | 01 §3 [1] | kept |
| `mission.m6.tut.canal.*` | A canal carries a low flood further; dig in the dry months | 01 §11 [1]; rulings §4 | kept |
| `partner.m6.north`, `partner.m6.south` | "The towns downriver", "The towns upriver"; grain to be had at a high price | 02 table 10b: "Grain moved between provinces" [21] | kept |
| `exp.m6.desert` | "The Eastern Desert" | 05 §4.3 [1] | kept |
| `req.m6.aid1.*` | The governor of the next district asks for grain | 02 §9 [21]: of the kind Ankhtifi claims | kept as an invented situation |
| `req.m6.aid2.*` | The towns to the south have nothing left | as above | kept as an invented situation |
| `card.m6.envoy.*` | A messenger from the kings at Nen-nesu asks for grain and offers copper | 02 §9 [22] | kept as an invented situation; the card's caveat is under "unsure" now |
| `card.m6.hoard.*` | A household keeps grain back | none needed | kept as an invented situation |
| `card.m6.boats.*` | Armed boats from another district | 02 §9: fighting [21]; fleets only "(unverified) [R1]" | kept as an invented situation |
| `m6-lean-years.ts`, `m6.boats` | Comment: "Towns of this age fought one another on the river" | 02 §9: the river fleets are "(unverified)" | corrected (a comment, not shown) |
| `m6-lean-years.ts`, `flood.script` | Ten scripted floods | the game's own, and the card says so | kept |
| `m6-lean-years.ts`, `allowed` | No pyramid and no mastaba; a rock-cut tomb | 02 table 10b: "Rock tombs of governors" | kept |

## What each mission allows

Nothing was removed or deferred: nothing either mission offers is out of its time. Where the support is later evidence or a work the researchers could not check, the mission's card now says so. No number changed, and the steward still wins both missions on standard and on gentle (`npx vitest run tests/unit/missions`).

| Mission | Attested in the research for the place and time | Early, inferred or guessed, and said so on the card | Research silent, nothing against it (kept) |
|---|---|---|---|
| 5 | the pyramid; quarries beside it; stone by boat from Tura with a crew of 40; a harbour (dock); granite from the far south; copper tools and the coppersmith; papyrus and scribes (Merer's logbooks are of this reign); the market (tomb scenes of the Old Kingdom); mud-brick tombs beside the pyramid (mastaba, cemetery); expeditions of the king (Sneferu's annals); dikes and canals | the workers' town with its bakeries (from the town of the two later reigns); the daily ration; learning plank boats (the game's device); the journey to Abu and its length; the party to Sinai for copper; the physician's house and medicine; the local court; the star calendar | temple, shrine, guard post, well, garden, date grove, pasture, ferry, storehouse, weaver, potter, the nilometer (flood heights were recorded from the First Dynasty on) |
| 6 | governors' rock-cut tombs; granaries and grain moved between districts; governors with troops; canals that help in a poor flood; copper from the Eastern Desert; papyrus and scribes; no pyramid | the whole of daily life (homes, food, burial: not found for a provincial town of this age); the desert party (no royal expeditions found for these years); the messenger from Nen-nesu; the physician's house; the local court | temple (governors ran the local temple, 06 §2), market, dock and ferry, quarry, and the rest of the town |

Partners sell only everyday goods, and stone, granite and copper come only by expedition, as the rulings ask (a test checks it). Requests and decision cards are invented situations of kinds the sources describe (rulings, historians' reports 6); the only real names in them are "Friends of Khufu" and Nen-nesu.

## Sources of missions 5 and 6

Each list in `src/content/missions/sources.ts` holds only works that a research document lists as opened, in the wording of `src/content/sources.ts` (a test checks this).

| Mission | Sources | Change |
|---|---|---|
| 5 | Wikipedia, "Great Pyramid of Giza" (07 [1]); "Construction of the Egyptian pyramids" (07 [2]); "Diary of Merer" (07 [3], 02 [25]); "Khufu" (02 [26]); AERA, "The Lost City of the Pyramid Builders" (07 [20], 08 [2]); Associated Press 2010 (07 [11]); "Great Sphinx of Giza" (07 [5], 08 [16]); "List of Egyptian pyramids" (07 [4]); "Pyramid of Menkaure" (07 [5]) | added J. Shaw, "Who Built the Pyramids?", Harvard Magazine 2003 (07 [8], 05 [10]: "they were not slaves", the duty of labour, the bakeries of the town); added "Sneferu" (02 [14]: the ship of 100 cubits) |
| 6 | Wikipedia, "First Intermediate Period of Egypt" (02 [22]); "Ankhtifi" (02 [21], 01 [12]); "Pepi II Neferkare" (02 [20]); "4.2-kiloyear event" (01 [13]); Butzer 1976 (01 [1]); "Mentuhotep II" (02 [23]) | added "Valley of the Kings" (07 [5]: the kings' rock tombs, which the card now sets apart from the governor's) |

## Requests for files this package does not own

1. **`b.rockTomb.h` in `src/content/text/history.en.ts`.** It describes only the kings' hidden tombs of the New Kingdom, yet mission 6 (c. 2150 BC) offers the rock-cut tomb as a governor's. Corrected note (02 tables 10a and 10b; 06 §5; 07 §1): "Governors of the late Old Kingdom and of the divided age after it were buried in decorated tombs cut into the cliffs of their own districts. Some six centuries later the kings gave up pyramids for hidden tombs cut into the rock of a desert valley opposite Waset (Thebes), and used it for nearly 500 years. The men who cut and painted the royal tombs lived with their families in a village of their own. Tomb robbery was a real danger, recorded in the papers of the courts." Once it reads so, `b.rockTomb.h` can join mission 6's history notes.
2. **A governor's tomb under its own name (ruling 5 of the historians' reports, `readAs`).** The mechanism is not in `src/core/types.ts` yet. When it is, mission 6 should show `b.rockTomb` as "Governor's tomb" with the description "The governor's own tomb, cut into the cliff of his district. Build it on rock." Until then the mission's card carries the sentence.
3. **`b.court` in `src/content/text/core-land.en.ts`** still reads "Court of elders". Ruling 2 of the historians' reports makes it "Local court"; the cards of missions 5 and 6 already say "the local court".
4. **`b.physician.h` in `history.en.ts`**: "Physicians served the palace, the great estates and the work gangs" is from a work the researchers did not re-read (06 §6.4 [S15]); only the workman let off to make remedies is from an opened source. Suggested first sentence: "Standard works say that physicians served the palace, the great estates and the work gangs; we could not check them."

## Checks

- `npx biome check` on the five source files of this package: clean.
- `npx tsc --noEmit`: no error in a file of this package.
- `npx vitest run tests/unit/missions tests/unit/content`: all pass (three files), the steward's wins of missions 5 and 6 on standard and on gentle among them.
- Not checked: how the longer cards look on a phone. Mission 5's "what the game changed" now has five paragraphs, the most the tests allow.
