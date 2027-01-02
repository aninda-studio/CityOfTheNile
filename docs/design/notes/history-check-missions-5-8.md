# History check: missions 5 to 8

24 December 2026. The accuracy pass, part two of three. Every statement of historical fact that a player reads in missions 5 and 6 was set beside the research in `docs/research/egypt/` and the designer's rulings. This file lists each statement, what supports it and what was done. Missions 7 and 8 and free building follow in the second half of the file, checked the same day by a second engineer: their totals begin at "Totals for missions 7 and 8 and free building".

**Read a second time on 27 and 28 December 2026.** Where a row below disagrees with `history-check-second-reading.md`, that file holds: 113 sentences have changed since.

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
- Mission 7, text (`mission.m7.*`, `card.m7.*`, `req.m7.*`, `partner.m7.*`, `exp.m7.*` in `missions-c.en.ts`) and `m7-faiyum.ts` (what it allows; comments that state history): checked, 58 statements; corrected in the text (the houses of the town, its population, the school, bronze, the rope card, the census card, the local court) and in four comments. Nothing left.
- Mission 8, text (`mission.m8.*`, `card.m8.*`, `req.m8.*`, `partner.m8.*`, `exp.m8.*`) and `m8-waset.ts`: checked and corrected in the text (the widow, the barge, the ten years, the court in the north, the fleet's return, the 27 days of Opet, bronze); the electrum added to the card; the great temple shown as "Temple of Amun" through `readAs`, with its own description and note (`mission.m8.as.*`); comments corrected; 68 statements. Nothing left.
- Free building (`mission.free-*`, `partner.free.*`, `exp.free.*`, `free.ts`): checked; two sentences corrected (the card's "no new town ever", the afterword's "every town"); sources added (it had none); 13 statements. Nothing changed in `free.ts`. Nothing left.
- `sources.ts` (missions 7 and 8, the three valleys): checked against the research documents' own lists; mission 7 gained two works, mission 8 two, each valley four. Source 41 of document 3 (the translation of the obelisk's inscription) is not in `src/content/sources.ts` and cannot be cited yet: see the requests.
- Tests: `m7-8.test.ts` and `free.test.ts` expect the corrected wording and the new caveats; `tests/unit/content/read-as.test.ts` allows mission 8's three texts and no others. No test that proves a mission can be won was touched.
- Tables for missions 7 and 8 and free building written (second half of this file); checks run (see the last section). **Missions 7 and 8 and free building are complete**: 139 statements checked, 33 changed. Open: seven requests for files outside the package.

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

## Totals for missions 7 and 8 and free building

| Mission | Statements checked | Kept | Softened | Corrected | Removed | Added (a caveat or a text that was missing) |
|---|---|---|---|---|---|---|
| 7 | 58 | 46 | 1 | 7 | 1 | 3 |
| 8 | 68 | 50 | 4 | 7 | 0 | 7 |
| Free building | 13 | 10 | 1 | 1 | 0 | 1 |
| All three | 139 | 106 | 6 | 15 | 1 | 11 |

Of 139 statements, 33 were changed. Seven of the 15 corrections are to comments in the mission files, which no player reads but the next engineer does. The texts had been written with care and the known traps were already kept: Senusret II is "credited with" the works, the names are Egyptian, the metal is copper, the dike and the land gained are called unknown and the canal the game's own; at Waset nobody says "pharaoh", there is no shaduf, none of the later temples, and the seven months are the inscription's. The briefing and the card of mission 8 already followed ruling 1 (Amun's temple at Ipet-sut). The most serious, by name:

1. **Mission 8, the gold of the obelisks (ruling 3).** The last stage of the pair takes gold and no text said why. The card now says: "by the inscription on its base, in the one translation we found, the upper parts of the standing obelisk and its twin were of electrum, a natural mix of gold and silver. How far down the shafts the metal went is not known." Nothing says a shaft was gilded, and a test forbids the word.
2. **Mission 8, the great temple on screen (ruling 1).** The button, the goal and the tutorial still said "Great temple", and its note described Hatshepsut's terraced temple as the game's temple "in another form of the same age". The mission now shows it as "Temple of Amun" through `readAs`, with a description and a note of its own (Ipet-sut, begun under Senusret I, enlarged by about thirty kings, its great hall of columns nearly two centuries after her).
3. **Mission 7, the houses and the people of Hetep-Senusret.** "Seven great houses of about 2,700 square metres each and many small ones of 50 square metres or less" stood under "what we know"; document 6 has a second account (ten great houses of 2,520 m², some 220 small ones of about 120 m²) and lists the point under "Sources disagree". The population was given as "3,000 to 5,000 or more", a figure the research marks as recalled from memory, although an opened source gives 3,000 to 9,000. Both accounts now stand under "what we are unsure of".
4. **Mission 8, "two obelisks carried on one barge".** The opened source has only "the shipping of two obelisks from Elephantine"; document 7 marks everything about the barge unverified. Now "being shipped from Abu".
5. **Mission 8, "the king's ships came home from Punt in c. 1471 BC".** The research dates the expedition to year 9 and says the fleet sailed then; when it came home is not given. Now "sailed to Punt".
6. **Mission 8, Opet lasting "as many as 27" days under Ramesses III.** Only the 24 days were confirmed; the 27 were not re-checked and the sources disagree. Now "24 days or more".
7. **Statements that rest on standard works nobody re-read, given as plain fact:** that scribes' schools are known from mission 7's age; that Hatshepsut was the widow of Thutmose II; that the court of her age sat in the north; and, on one unconfirmed account, that her terraced temple was more than ten years in building. Each now says on what it rests.
8. **Mission 7, the card on measuring the fields:** "before the sowing" (the research has the scribes assess the standing crop, and gives no season) is removed, and the card now says that the rope is pictured in a tomb of c. 1400 BC, long after the mission. The card on the count of households no longer says that the lists recorded "what each can do".
9. **Free building:** "no new town ever raised a step pyramid and a pair of obelisks side by side" claimed something about all of Egypt that the research does not hold; the card now says that the game mixes the things of many ages and gives the distance between the two missions. The valleys cited no source at all and now cite four.
10. **Both missions offered the local court (and mission 8 the physician's house) without a word,** although the research has both from standard works not re-read and from evidence of a later age. Missions 5 and 6 already said so.

## Mission 7: the lake country under Senusret II, c. 1875 BC

Checked on 24 December 2026 by the engineer of the second half. The same conventions as above. Document 3 numbers its sources in square brackets; "(Shaw 2000)" and the like are standard works the researchers relied on from memory, which the research itself calls unchecked.

| Key | Statement | Support | Done |
|---|---|---|---|
| `mission.m7.title` | "The lake country" | 08 A2 entry 12: *Ta-she*, "Lake Land" | kept |
| `mission.m7.place` | "Ta-she (the Faiyum)" | 08 A2 entry 12 (the name is from standard works, not re-read); 08 C4: the familiar name once in brackets | kept |
| `mission.m7.date`, `yearBC` | c. 1875 BC | 03 §6.5, note after the ruling; 08 Part B: inside Senusret II's reign on the Oxford dates | kept |
| `mission.m7.line` | A canal through to a dry basin, new fields, the town of Hetep-Senusret | 03 §2.3 for the town; the canal and basin are the game's | kept (an instruction; the card says what is the game's) |
| `mission.m7.brief` | "King Senusret II has sent you" | 03 §2.2: he is "usually credited", not proven | kept as the mission's fiction; the card carries "credited with" |
| `mission.m7.brief` | A side channel of the river turns west through a gap in the desert | 03 §2.2; 01 §4 [1] | kept |
| `mission.m7.brief` | A low basin behind a ridge of sand that no flood reaches; a canal waters it | none: the game's own | kept; the card says so in its first sentence |
| `mission.m7.brief` | The new town of Hetep-Senusret, with a school of scribes and granaries | 03 §2.3 [1][35]: the town and its granaries; the school is the game's | kept; the card says no school is recorded there |
| `mission.m7.known` | A basin west of the valley, fed by a side channel through a gap in the desert | 03 §2.2; 01 §4 [1] | kept |
| `mission.m7.known` | Ta-she, "Lake Land"; the lake Mer-wer; Ra-henet, "Mouth of the Canal" | 08 A2 entry 12; 03 §2.3 [1] for Ra-henet. *Mer-wer* is glossed "Great Canal" in one source and "Great Lake" in another (03 §2.2) | kept; the text rightly gives Mer-wer no translation |
| `mission.m7.known` | "Moeris" is a later, Greek name for the lake | 03 §2.2 [23] | kept |
| `mission.m7.known` | Senusret II built his pyramid and the town Hetep-Senusret, "Senusret is satisfied" | 03 §2.1, §2.3 [1][35]; verification log: confirmed | kept |
| `mission.m7.known` | "The town was excavated in 1889 and 1890" | 03 §2.3 [1]: Petrie in 1889–90, and three later campaigns | kept; "first excavated" |
| `mission.m7.known` | A walled rectangle of about 384 by 335 metres, on a grid | 03 §2.3 [35], confirmed. 06 §6.1 [9]: another estimate, about 9.5 ha against 12.9 | kept; the other estimate added under `unsure` |
| `mission.m7.known` | "seven great houses of about 2,700 square metres each and many small ones of 50 square metres or less" | 03 §2.3 [1]. But 06 §6.1 [8][9] has ten great houses of 2,520 m² and about 220 small ones of c. 120 m², and lists the point under "Sources disagree" | corrected: `known` now says "a few great houses of 2,500 square metres or more and many small ones"; both accounts stand under `unsure` |
| `mission.m7.known` | An inner wall set a quarter of small houses apart | 03 §2.3 [1]; 06 verification log: confirmed | kept |
| `mission.m7.known` | The granaries of the great houses could hold grain for the whole town | 03 §2.3 [1] | kept |
| `mission.m7.known` | About 1,000 pieces of papyrus: a temple's business papers, lists of households, texts of law, sums and medicine | 03 §2.3 [1][32] | kept |
| `mission.m7.known` | Most are of c. 1825 BC, about fifty years after this mission | 03 §2.3 [32] | kept |
| `mission.m7.known` | Copper tools and flint tools were found in the town | 03 §2.3 [1] | kept |
| `mission.m7.known` | "Copper, not bronze, was still the everyday metal" | 05 §3 [19], confirmed: bronze became the main working metal only in the New Kingdom. That copper hardened with arsenic was still the everyday metal now "rests on the standard references" (05 verification log) | kept as the ruling asks, with the confirmed half added: "bronze was known, but became the main working metal only centuries later" |
| `mission.m7.unsure` | Senusret II is usually credited with beginning the works; not proven; other accounts begin them under earlier kings; no text of his time | 03 §2.2 [23][36] | kept |
| `mission.m7.unsure` | A dike at the mouth of the channel is what historians usually suppose; no text and no excavated remains found | 03 §2.2 (Shaw 2000; [36]) | kept |
| `mission.m7.unsure` | How much land was gained is not known | 03 §2.2: no figure found | kept |
| `mission.m7.unsure` | One study reckons the farmland of this age at 275 to 450 km² | 01 §4 [1] | kept |
| `mission.m7.unsure` | Senusret II c. 1877 to 1870 BC on the game's dates, c. 1897 to 1878 BC on another scheme | 03 §1 [36] | kept |
| `mission.m7.unsure` | Population: "modern estimates, which we could not check, run from about 3,000 to 5,000 or more" | 03 §2.3: that range is "(unverified; Kemp 2006 from memory)". 06 §6.1 has 3,000–9,000 from an opened source [9] | corrected: "modern estimates run from about 3,000 to 9,000" |
| `mission.m7.unsure` | (missing) The accounts of the town's size and houses differ | 06 §6.1 and "Sources disagree" [8][9][20] | added: seven great houses of about 2,700 m² or ten of about 2,520; small houses of 50 m² or less or of about 120; one account a quarter smaller |
| `mission.m7.unsure` | A second name, Sekhem-Senusret; scholars do not agree on how the two were used | 03 §2.3 [35] | kept |
| `mission.m7.changed` | The basin, the canal and the number of fields are the game's own; nobody knows how long the real works took | 03 §2.2, §6.5 "Thin evidence" | kept |
| `mission.m7.changed` | The river stands for the side channel; the real town was laid out on a plan; the pyramid is not built | 03 §2.3 | kept |
| `mission.m7.changed` | "such schools are known from this age" | research marks it uncertain: 03 §2.5 (Parkinson 1997) and 06 §6.7 [S3][S4] are standard works not re-read | softened: "standard histories, which we could not re-read, place such schools in this age" |
| `mission.m7.changed` | That the town had a school is not recorded; its papers were the work of scribes | research silent on a school there | kept |
| `mission.m7.changed` | (missing) The measuring of fields with ropes, which a card of this mission shows | 06 §4 [25]: the picture cited is in a tomb of c. 1400 BC | added: "shown in a tomb of c. 1400 BC, long after this mission" |
| `mission.m7.changed` | (missing) The local court, which the mission offers | 06 §3 [S4]: a standard work not re-read, and its evidence is of the New Kingdom | added: "the local court is our guess for this date: what our sources say of such courts is later too" |
| `mission.m7.changed` | The party to Sinai is the game's own; by accounts we could not check, the mines were worked in this age | 03 §2.6: "(unverified)"; 08 A5: "not re-checked" | kept |
| `mission.m7.changed` | Voyages to Punt are recorded for other kings of the line, such as Senusret I, and none for Senusret II | 03 §2.6 [5][24] | kept |
| `mission.m7.changed` | The works of later kings in the lake country are not shown | 03 §6.5 | kept |
| `mission.m7.after` | The town was lived in for generations, into the time of the next line of kings | 03 §2.3 [1]: until late Dynasty 13 | kept |
| `mission.m7.after` | Amenemhat III reigned about 45 years and had the channel dug out; the Greeks knew him as King Moeris | 03 §2.1 [2][23] | kept |
| `mission.m7.after` | Herodotus took the whole lake to be the work of men | 03 §2.2 [23] | kept |
| `mission.m7.after` | The far larger winning of land came under Ptolemy II, in the third century BC | 03 §2.2 [23]; 01 §4 [1] | kept |
| `mission.m7.tut.basin.*` | A basin lower than the flood that no water reaches | the game's own | kept |
| `mission.m7.tut.cut.*` | Dig in the dry months, before the river rises | rulings §4; 01 §11 | kept |
| `partner.m7.itjtawy` | "The Residence at Itjtawy" | 03 §2.1 [2]; 08 A2 entry 13: the Residence of this dynasty, not located | kept (a name only) |
| `partner.m7.shedet` | "Shedet" | 08 A2 entry 12; 03 §6.5 "Names to use" | kept |
| `exp.m7.sinai` | "Sinai": copper | 05 §4 [1]: copper from Sinai; for this dynasty 03 §2.6 is unverified | kept; the card says so |
| `req.m7.residence.*` | The Residence asks for grain and sends copper in thanks | none needed | kept as an invented situation |
| `card.m7.ropes.text` | The flood washes out the marks between the fields every year; scribes stretch their ropes | 06 §4 [25] | kept |
| `card.m7.ropes.text` | "before the sowing" | unsupported: 06 §4 has the scribes assess "the standing crop"; no season is given for the measuring | removed |
| `card.m7.settlers.*` | Families from the valley ask for land in the basin | none needed | kept as an invented situation |
| `card.m7.census.text` | Scribes write down every household: "who lives in each house, and what each can do" | 03 §2.3 [1]; 06 §4 [8]: the lists record each household's members. What each could do: unsupported | corrected: "every household of the town, and who lives in each house" |
| `m7-faiyum.ts`, header | Comment: "a walled grid with seven great houses" | as the row on the houses | corrected (a comment, not shown) |
| `m7-faiyum.ts`, `mastery` | Comment: "The real town had seven great houses" (the goal asks for seven homes of the best rank) | 03 §2.3 [1]; 06 §6.1: seven or ten | corrected (comment); the goal keeps its number, which is one account's |
| `m7-faiyum.ts`, `m7.ropes` | Comment: the yearly measuring "is well attested" | 06 §4 [25]: one picture, of c. 1400 BC | corrected (comment) |
| `m7-faiyum.ts`, `m7.sinai` | Comment: "The mines of Sinai were worked under this dynasty" | 03 §2.6: unverified | corrected (comment) |
| `m7-faiyum.ts`, `goals` | Comment: granaries for five months, "as the great houses of the real town held grain for all of it" | 03 §2.3 [1] | kept |
| `m7-faiyum.ts`, `m7.census` | Comment: household lists are among the papers; most are fifty years later, so the count is the game's event | 03 §2.3 [1][32] | kept |

## Mission 8: Waset under Hatshepsut, c. 1470 BC

| Key | Statement | Support | Done |
|---|---|---|---|
| `mission.m8.title` | "Obelisks for Amun" | 03 §4.2 [10][34] | kept |
| `mission.m8.place` | "Waset (Thebes)" | 03 §5.1; 08 C4 | kept |
| `mission.m8.date`, `yearBC` | c. 1470 BC | 03 §6.6: about year 10 of the joint reign | kept |
| `mission.m8.line` | Enlarge the temple of Amun, ships to Punt, a pair of granite obelisks | ruling 1 of the historians' reports; 03 §4.2 | kept |
| `mission.m8.brief` | "Hatshepsut rules as king" | 03 §4.2 [10] | kept |
| `mission.m8.brief` | Across the river her terraced temple is rising | 03 §4.2 [25], §6.6; ruling 1 | kept |
| `mission.m8.brief` | On the east bank you enlarge Amun's own temple at Ipet-sut | 08 Part B, mission 11: "Karnak grows under Hatshepsut"; 03 §5.1 [30]; ruling 1 | kept |
| `mission.m8.brief` | Obelisks each cut in one piece from the granite of Abu, far to the south | 03 "Terms used"; §4.2 [25]: shipped from Elephantine; rulings (Abu) | kept |
| `mission.m8.brief` | Cedar from Byblos, gold from Nubia | 05 §4; 03 §5.5 [21] | kept |
| `mission.m8.known` | Daughter of King Thutmose I | 03 §4.2 [25] | kept |
| `mission.m8.known` | "the widow of Thutmose II" | research marks it unchecked: 03 §4.2 "(Shaw 2000)", a standard work not re-read | softened: "by the standard histories, the widow of Thutmose II" |
| `mission.m8.known` | She ruled first for the child Thutmose III, then took the full titles of a king beside him | 03 §4.2 [10] | kept |
| `mission.m8.known` | King c. 1473 to 1458 BC on the game's dates | 03 §1 | kept |
| `mission.m8.known` | Reliefs in Djeser-djeseru ("Holy of Holies") show a voyage to Punt in year 9 | 03 §4.2 [10][24][25]; verification log: year 9 confirmed | kept; "dated to year 9" |
| `mission.m8.known` | Five ships; gold, ivory, ebony, incense, skins, live animals and living myrrh trees | 03 §4.2 [24][10][40] | kept (no count of the trees: the 31 was not confirmed) |
| `mission.m8.known` | Three terraces joined by ramps, nearly all of limestone | 03 §4.2 [25] | kept |
| `mission.m8.known` | At Ipet-sut (Karnak), Amun's main temple, two pairs of obelisks and a shrine for the god's boat | 03 §4.2 [10][30][18], §5.1 | kept |
| `mission.m8.known` | One obelisk of the later pair still stands, about 30 metres tall | 03 §4.2 [34][29]: 29.56 m, 30 m or 29 m | kept |
| `mission.m8.known` | Inscribed for her jubilee in year 16, c. 1464 BC | 03 §4.2 [10][30][34] | kept |
| `mission.m8.known` | "the inscription on its base says that the work in the quarry took seven months" | 03 §4.2 [38]; verification log: confirmed; rulings | kept |
| `mission.m8.known` | The reliefs "show two obelisks carried on one barge from Abu" | 03 §4.2 [25]: "the shipping of two obelisks from Elephantine". One barge: 07 §4.3 "(not verified)", and 07 "Gaps": "everything about Hatshepsut's barge" | corrected: "show two obelisks being shipped from Abu" |
| `mission.m8.known` | The oldest evidence for the festival of Opet, in the second month of the flood season, is on her shrine at Ipet-sut | 03 §5.1 [18]; 06 verification log: confirmed | kept |
| `mission.m8.unsure` | Where Punt lay is still argued; most scholars place it in Africa, south-east of Egypt | 03 §4.2 [24] | kept |
| `mission.m8.unsure` | Size of the ships, their crews and their harbour: not found | 03 §4.2, §6.6 | kept |
| `mission.m8.unsure` | Who designed the terraced temple is not known; Senenmut and Hapuseneb may have directed the work | 03 §4.2 [10][25] | kept |
| `mission.m8.unsure` | "It was more than ten years in building" | research marks it uncertain: years 7 to 20 rest on [25] alone (verification log) | softened: "By the one account we found, it was more than ten years in building" |
| `mission.m8.unsure` | Where the earlier pair stood, and how tall, is not settled | 03 §4.2, §6.6 | kept |
| `mission.m8.unsure` | An obelisk that cracked in the quarry lies near Abu; linked with her, not proven | 03 §4.2; 07 §3.1 | kept |
| `mission.m8.unsure` | What the living city looked like, and its numbers: not found | 03 §6.6 | kept |
| `mission.m8.unsure` | "In this age the court usually sat far to the north, and Waset was the city of the god and of the royal tombs" | research marks it unchecked: 03 §5.1 "(Shaw 2000)" | softened: "Standard histories, which we could not re-read, say that ..." |
| `mission.m8.unsure` | (missing) The local court and the physician's house, which the mission offers | 06 §3 [S4], §6.4 [S15]: standard works not re-read; 03 §5.2 "A warning on dates": the village's evidence is two to three centuries after Hatshepsut | added: "What our sources say of local courts and of physicians rests on evidence two to three centuries later than her, or on works we could not check." |
| `mission.m8.changed` | The great temple is Amun's at Ipet-sut, not the terraced temple; drawn as the great temples of later reigns came to look; Ipet-sut in her day was smaller | ruling 1; 03 §6.6 "Not yet built" [30] | kept |
| `mission.m8.changed` | "the king's ships came home from Punt in c. 1471 BC" | 03 §4.2, §6.6: the expedition is of year 9, "the Punt fleet sailed in year 9". When it came home is not given | corrected: "sailed to Punt in c. 1471 BC" |
| `mission.m8.changed` | The voyage you send, its half year and its cargo are the game's own | 03 §4.2: the length of the voyage is not in the research | kept |
| `mission.m8.changed` | Journeys to Byblos, Nubia and Sinai are the game's own; she is recorded as sending expeditions to Byblos and to Sinai | 03 §4.2 [10] | kept |
| `mission.m8.changed` | The journey to Abu takes seven months, the time the inscription gives for the quarry; one journey for both works is a simplification | 03 §4.2 [38] | kept |
| `mission.m8.changed` | The mission begins about year 10; its seventh year is year 16 | 03 §6.6 | kept |
| `mission.m8.changed` | (missing) Why the obelisks' last stage takes gold | 03 §4.2 [41] and verification log; ruling 3 of the historians' reports | added: "by the inscription on its base, in the one translation we found, the upper parts of the standing obelisk and its twin were of electrum, a natural mix of gold and silver. How far down the shafts the metal went is not known." |
| `mission.m8.changed` | "By this age bronze had become the main working metal" | 05 §3 [19]: "only in the New Kingdom"; no closer date | softened to the source's words: "In the New Kingdom, the age of this mission, bronze became the main working metal" |
| `mission.m8.changed` | The shaduf is left out, in the ruling's words | 01 §11 [1][19]; 03 §5.8; rulings | kept |
| `mission.m8.changed` | None of the later temples and great statues is shown | 03 §6.6 "Not yet built" | kept |
| `mission.m8.after` | One obelisk still stands; the top of its fallen twin lies by the sacred lake | 03 §4.2 [34] | kept |
| `mission.m8.after` | Thutmose III had the evidence of her kingship erased late in his reign | 03 §4.1, §4.2 [10][25] | kept |
| `mission.m8.after` | Excavated between 1893 and 1906; a Polish mission restoring it since 1961 | 03 §4.2 [25] | kept |
| `mission.m8.after` | Opet lasted 11 days under Thutmose III "and as many as 27" under Ramesses III | 03 §5.1 [18]: 24, later 27. 06 verification log: 24 confirmed, "the 27 days were not re-checked"; listed under "Sources disagree" | corrected: "24 days or more" |
| `mission.m8.tut.temple.text` | "The Great temple is under Great works" | ruling 1 and ruling 5 (`readAs`) | corrected: "The Temple of Amun is under Great works" |
| `mission.m8.tut.temple.text` | Five stages; mud brick, limestone, granite, cedar, then gold, incense and linen | the game's own (checked against `src/content/monuments.ts`) | kept |
| `mission.m8.tut.obelisks.text` | "cedar is needed to raise them" | the game's own: no Egyptian record explains how an obelisk was raised (07 §4.3) | kept as an instruction; the note `b.obelisks.h` says no record explains it |
| `mission.m8.as.b.greatTemple`, `.d` | (new) "Temple of Amun": Amun's temple at Ipet-sut, enlarged in stages | ruling 1; 07 §4.1: kings enlarged a temple by adding to it | added |
| `mission.m8.as.b.greatTemple.h` | (new) Ipet-sut, "the most select of places", now called Karnak, Amun's main temple at Waset | 03 §5.1 [30] | added |
| `mission.m8.as.b.greatTemple.h` | (new) Begun under Senusret I, about five centuries before Hatshepsut; about thirty kings added to it | 03 §2.1, §5.1 [30]; the five centuries are our subtraction (c. 1956–1911 BC to c. 1470 BC) | added |
| `mission.m8.as.b.greatTemple.h` | (new) She set up two pairs of obelisks there and a shrine for the god's boat | 03 §4.2 [10][30][18] | added |
| `mission.m8.as.b.greatTemple.h` | (new) The great hall of columns was built nearly two centuries after her; the game draws the temple as it later came to look | 03 §6.6 [30]; 07 §4.2: Seti I and Ramesses II, from c. 1290 BC (our subtraction); ruling 1 | added |
| `partner.m8.north`, `partner.m8.south` | "The towns downriver", "The towns upriver" | none needed | kept |
| `exp.m8.abu` | "Abu (Elephantine)" | rulings; 03 §4.2 [25] | kept |
| `exp.m8.byblos`, `exp.m8.punt`, `exp.m8.nubia`, `exp.m8.sinai` | Cedar, incense, gold, copper | 03 §4.2 [10][24], §5.5 [21]; 05 §4 | kept; the card says which journeys are the game's own |
| `req.m8.opet.text` | In the second month of the flood season Amun, Mut and Khonsu go out in procession; the city watches from the bank | 03 §5.1 [18] | kept |
| `req.m8.opet.text` | The temple asks for bread and beer for the feast | 06 "Not found": quantities of food issued at Opet | kept as an invented situation |
| `card.m8.crack.*` | A crack opens in a shaft almost freed from the rock, near Abu | 03 §4.2 [10]; 07 §3.1 | kept as an invented situation; it names no king |
| `card.m8.trees.*` | Living myrrh trees from the king's ships are shown to the people | 03 §4.2 [10][24] for the trees; the showing is invented | kept as an invented situation |
| `card.m8.valley.*` | At the new moon the gods' boats cross to the temples of the west bank; families go to the tombs with flowers, food and drink | 03 §5.1 [31][25]. The research gives no date for the families' custom | kept as an invented situation |
| `m8-waset.ts`, header | Comment: the fleet "had come home from Punt the year before the mission begins" | as the row above | corrected (a comment, not shown) |
| `m8-waset.ts`, `m8.abu` | Comment: two obelisks "on one barge" | 07 §4.3: unverified | corrected (comment) |
| `m8-waset.ts`, `m8.trees` | Comment: "The reliefs show living myrrh trees carried home" | 03 §4.2: the trees are in the cargo [10]; the research does not say the reliefs show their carrying | corrected (comment) |
| `m8-waset.ts`, `m8.valley` | Comment: families crossed to the tombs | 03 §5.1 [31] | kept; the comment now says the custom is undated |
| `m8-waset.ts`, `m8.opet` | Comment: the bread and beer fall due on day 45 of year 3, in the second month of the flood season | 03 §5.1 [18]; 06 §5.3: the festival began on day 15 of that month | kept |
| `m8-waset.ts`, `mastery` | Comment: the obelisks by the end of the seventh year, "as in the record" | 03 §6.6 | kept |
| `m8-waset.ts`, `m8.nubia` | Comment: gold came from Nubia | 03 §5.5 [21] | kept |

## Free building: three valleys, no date

| Key | Statement | Support | Done |
|---|---|---|---|
| `mission.free-*.place` | "A stretch of the Nile valley" | no real place | kept |
| `mission.free-*.date` | "no single age" | the task: free building has no date | kept |
| `mission.free-*.line`, `.brief` (first sentence) | A wide bank on one side, a narrower one across the river, stone in the desert behind | the game's maps; the shape of the plain is 01 §3 [1] | kept |
| `mission.free-*.brief` | Every building and every discovery is open; the goals are a ladder | the game's own | kept |
| `mission.free-*.changed` | "no real place and belongs to no single age" | the task | kept |
| `mission.free-*.changed` | "in history these things are more than a thousand years apart: no new town ever raised a step pyramid and a pair of obelisks side by side" | the gap is supported (02 §1: Djoser, mission 4, c. 2650 BC; 03 §4.2: the obelisks of year 16, c. 1464 BC). "No new town ever" is a claim about all of Egypt that the research does not make | corrected: "the game mixes the things of many ages: in history the step pyramid of mission 4 is about twelve centuries older than the obelisks of mission 8" (our subtraction) |
| `mission.free-*.changed` | The shaduf is offered here and in no mission; in the ruling's words | 01 §11 [1][19]; 03 §5.8 [37]; rulings | kept |
| `mission.free-*.changed` | Stone, metal, cedar and incense come by expedition; river traders deal in everyday goods | rulings §6 | kept |
| `mission.free-*.after` | "Every town on the river lived by its granaries and by the peace among its people" | unsupported as a statement about every town | softened: "In this game a town lives by its granaries and by the peace among its people" |
| `mission.free-*.sources` | (missing) The valleys cited nothing | the task: at least two sources for every mission | added: Butzer 1976; Wikipedia, "Shadoof", "Pyramid of Djoser" and "Hatshepsut" |
| `partner.free.*`, `exp.free.*` | "The towns downriver", "The towns upriver"; Sinai, Abu (Elephantine), Nubia, Byblos, Punt | as in the missions; rulings (Abu) | kept |
| `free.ts`, `yearBC` | 2500, "a year for the calendar only" | not shown to the player: the interface reads `.date`, and nothing outside the mission definitions reads `yearBC` | kept |
| `free.ts`, header | "Because every age is open at once, the valley has no date of its own, and its card says so" | as above | kept |

## What missions 7 and 8 and free building allow

Nothing was removed or deferred: nothing either mission offers is out of its time, and the tests already hold both to that (no bronze, goldsmith, shaduf or great work in mission 7; no shaduf in mission 8). Where the support is later evidence or a work nobody re-read, the card now says so. No number changed in any of the three files.

| Mission | Attested in the research for the place and time | Early, inferred or the game's own, and said so on the card | Research silent, nothing against it (kept) |
|---|---|---|---|
| 7 | the planned town with great and small houses (homes to the fourth rank); granaries in the great houses; the temple (the business papers of Senusret II's temple); papyrus and scribes (about 1,000 pieces); medicine and the physician (medical texts among the town's papers); copper tools beside flint, and the coppersmith; no bronze; the Residence at Itjtawy and Shedet as partners; copper from Sinai | the basin, the canal and the fields asked for (the game's own); the dike (a modern reconstruction); the school of scribes (standard histories, not re-read; none recorded in this town); the party to Sinai (worked in this age only by accounts not checked); the rope card (pictured c. 1400 BC); the count of households (the lists are some fifty years later: a comment); the local court (a guess for this date) | market, dock, ferry, storehouse, quarry, potter, weaver, bakery, garden, date grove, pasture, well, shrine, cemetery, guard post, nilometer; the four things left to learn (granary design, weights, medicine, the star calendar) |
| 8 | Amun's temple at Ipet-sut enlarged in this reign (two pairs of obelisks, a shrine); the pair of obelisks and their granite from Abu; expeditions to Punt (year 9), Byblos and Sinai; incense, cedar, gold and jewellery; the festivals of Opet and of the Valley; rock-cut tombs (the tomb-builders' village is first datable under her father); the school; bronze | the form of the great temple (later reigns: the card and the note `mission.m8.as.b.greatTemple.h`); bronze left to learn (the card); the gold of the obelisks' last stage (electrum, by one translation of the inscription); the player's own voyage to Punt, its half year, and the journey to Nubia; the local court and the physician's house (evidence two to three centuries later, or unchecked) | market, dock, ferry, goldsmith, and the rest of the town |
| Free | nothing is claimed: the card says the valley is no real place, belongs to no single age and mixes the things of many ages | the shaduf, offered here alone, in the ruling's words | n/a |

Mission 8 now lists the note `b.rockTomb.h` on its history card, because it offers the tomb and said nothing of it; the note describes the hidden tombs opposite Waset, which are of this age. Partners sell only everyday goods, and stone, granite, cedar, incense, gold and copper come only by expedition (a test checks it). Requests and decision cards are invented situations of kinds the sources describe; the only names of record in them are Itjtawy, Punt, Abu, Opet and the festival of the Valley.

## Sources of missions 7 and 8 and of the valleys

Each list holds only works that a research document lists as opened, in the wording of `src/content/sources.ts` (a test checks this, now for the valleys too, and that each mission has at least two).

| Mission | Sources | Change |
|---|---|---|
| 7 | UCL Digital Egypt, "Lahun" (03 [33]); Hartwig 2022 (06 [9], 03 [35]); Butzer 1976 (01 [1]); Wikipedia, "Lake Moeris" (03 [23]), "Senusret II" (08 [25], 03 [36]), "El Lahun" (03 [1], 06 [20]), "Kahun Papyri" (03 [32]), "Middle Kingdom of Egypt" (03 [2]), "Mersa Gawasis" (03 [5]), "Rope stretcher" (06 [25]) | added "A Planned Town of the Middle Kingdom: Kahun" (06 [8]: the other account of the houses); added Wikipedia, "Ancient Egyptian technology" (05 [19]: when bronze became the main working metal) |
| 8 | Wikipedia, "Hatshepsut" (03 [10]), "Land of Punt" (03 [24]); Digital Karnak, "Obelisks of Wadjet Hall" (03 [34]); Wikipedia, "Mortuary Temple of Hatshepsut" (03 [25]), "Karnak" (03 [30]); Darnell 2010 (06 [2]); Wikipedia, "Opet Festival" (03 [18]), "Beautiful Festival of the Valley" (03 [31]), "List of Egyptian obelisks" (03 [29]), "Unfinished obelisk" (07 [19]), "New Kingdom of Egypt" (03 [9]) | added Wikipedia, "Ancient Egyptian technology" (05 [19]: bronze) and "Shadoof" (01 [19], 05 [18]: the shaduf). **Missing:** the translation of the inscription on the obelisk's base (03 [41]), from which the card takes the electrum. It is not in `src/content/sources.ts`, so the test would refuse it: see request 1 |
| Free (each valley) | none before | added Butzer 1976 (01 [1]: the shaduf's first pictures), Wikipedia, "Shadoof" (01 [19]), "Pyramid of Djoser" (02) and "Hatshepsut" (03 [10]): the two ends of the twelve centuries |

A caution the research itself gives: document 3 read its sources [35] to [40] "only as the extracts the search returned, not in full". Hartwig is also source [9] of document 6 and "Senusret II" source [25] of document 8, which list them as read; nothing in the missions rests on a work that only document 3's searches met.

## Requests for files this package does not own (missions 7 and 8, free building)

1. **`src/content/sources.ts`, group `note.sources.later`:** add the work that ruling 3 rests on, as document 3 cites it (source 41): `'Time Trips, "The Inscription on Hatshepsut\'s Obelisk" (an English translation, based on that of Amir Hussein)'`. Then add the same line to `MISSION_SOURCES.m8` in `src/content/missions/sources.ts` (a comment there marks the place). Until then mission 8's card states the electrum with no work of its own to cite.
2. **`b.greatTemple.h` in `src/content/text/history.en.ts`** still describes Hatshepsut's terraced temple and ends "The game draws its great temple in another form of the same age". That is wrong twice over since ruling 1: the game's great temple is not hers, and its form (gateway towers, hall of columns) is of later reigns, not of the same age. Mission 8 no longer shows this note (it reads `mission.m8.as.b.greatTemple.h`), but it remains the note of the great temple wherever else that is offered, which is free building. Corrected note (03 §5.1 [30], §6.6; 07 §4.1, §4.2): "The great temples of the New Kingdom grew by stages: a sanctuary, a hall of columns in front of it, and gateway towers before that, each king adding to the work of the last. The largest, the temple of Amun at Ipet-sut (Karnak) in Waset (Thebes), was begun under Senusret I and added to by about thirty kings. Its great hall of columns is of the reigns of Seti I and Ramesses II, nearly two centuries after Hatshepsut."
3. **`b.obelisks.h` in `history.en.ts`** is shown on mission 8's card and does not yet carry ruling 3's sentence: "by the inscription on the base, their upper parts were of electrum, a natural mix of gold and silver; the game uses gold". It also says "the temple of Karnak" where mission 8 says "Ipet-sut (Karnak)".
4. **`b.school.h` in `history.en.ts`:** "Such schools are known from the Middle Kingdom" and the trade-mocking text both rest on standard works the researchers did not re-read (06 §6.7 [S3][S4]; 03 §2.5, Parkinson 1997 and Lichtheim 1973). Suggested last sentence: "Standard histories place such schools in the Middle Kingdom, some centuries after the great pyramids; we could not re-read them." Mission 7's card already says so.
5. **`b.rockTomb.h` in `history.en.ts`** (now also on mission 8's card): "In the New Kingdom the kings gave up pyramids for hidden tombs" is from Shaw 2000, not re-read (03 §5.2); only the village of the tomb-builders, first datable under Thutmose I, is from an opened source [16]. If the first historian's wording (request 1 of missions 5 and 6) is adopted, add "by the standard histories" to its sentence on the kings.
6. **`b.court` in `src/content/text/core-land.en.ts`** still reads "Court of elders" (ruling 2 of the historians' reports: "Local court"). The cards of missions 7 and 8 say "the local court".
7. **For the researchers, not the game:** documents 3 and 6 describe the houses and the population of Hetep-Senusret differently and do not point to one another (03 §2.3: seven great houses, population "not found in the sources opened"; 06 §6.1: ten great houses, 3,000 to 9,000 people from an opened source). The game now shows both; the two documents should too.

## Checks (missions 7 and 8, free building)

- `npx biome check` on the eight files of this package (five sources, three tests): clean.
- `npx tsc --noEmit`: no error in a file of this package (and none elsewhere at the last run).
- `npx vitest run tests/unit/missions tests/unit/content`, on a copy of the last snapshot with this package's eight files laid over it: all 258 tests pass (six files), the steward's wins of missions 7 and 8 on standard, gentle and hard among them.
- The same command in the shared checkout, at 17:23 on 24 December 2026: 254 pass and 4 fail, all four in the steward's long plays (the small valley on standard and on hard; mission 8 on hard, one placing refused; mission 7 on hard, not won in six years). Which plays fail changes from run to run as `src/bots/steward.ts`, `src/bots/sight.ts`, `src/core/labour.ts`, `src/core/events.ts` and `src/content/buildings.ts` are edited by others; before those edits began the same tests passed (167 of 167 at 17:04). This package changed no rule and no number: in the three mission files the only lines that are not comments are mission 8's `readAs` and one more note on its history card.
- Not checked: how the longer cards look on a phone (mission 7's "what we are unsure of" and mission 8's "what the game changed" each have four paragraphs, the most the tests allow, and the fourth is long); the temple's new name on the button and in the goal list was checked through the text lookup in a test, not on a screen.
