# History check: missions 1 to 4

24 December 2026. The accuracy pass, part one of three. Every statement of historical fact that a player reads in missions 1 to 4 was set beside the research in `docs/research/egypt/` (document 2 above all) and the designer's rulings. This file lists each statement, what supports it and what was done.

**Read a second time on 27 and 28 December 2026.** Where a row below disagrees with `history-check-second-reading.md`, that file holds: 113 sentences have changed since.

## Progress

(One line for each file as soon as it is checked and corrected. Whoever takes this work over begins where the lines end.)

- Started: research read (documents 1, 2, 5, 6, 7, 8, the synthesis and the rulings).
- Mission 1 (`m1-village.ts` and the `mission.m1.*` and `card.m1.*` keys of `missions-a.en.ts`): checked and corrected. Nothing left.
- Mission 2 (`m2-nekhen.ts`, `mission.m2.*`, `card.m2.*`, `req.m2.*`, `partner.m2.*`): checked and corrected. Nothing left.
- Mission 3 (`m3-white-walls.ts`, `mission.m3.*` and its cards, request, partners and expeditions): checked and corrected. Nothing left.
- Mission 4 (`m4-saqqara.ts`, `mission.m4.*` and its cards, request, partners and expedition): checked and corrected. Nothing left.
- `sources.ts`: the four lists checked against the research documents' own lists; missions 2, 3 and 4 gained the works their new sentences rest on. Nothing left.
- `tests/unit/missions/m1-4.test.ts`: no correction changed what a test expects; not edited.
- Tables below written; checks run (see "Checks"). **The package is complete.**

## Totals

| Mission | Statements checked | Kept | Softened | Corrected | Removed | Added (a caveat the card lacked) |
|---|---|---|---|---|---|---|
| 1 | 37 | 20 | 7 | 5 | 1 | 4 |
| 2 | 42 | 34 | 3 | 1 | 0 | 4 |
| 3 | 37 | 23 | 6 | 3 | 0 | 5 |
| 4 | 34 | 21 | 4 | 7 | 0 | 2 |
| All | 150 | 98 | 20 | 16 | 1 | 15 |

Fifty-two statements were changed: 20 softened, 16 corrected, one removed, and 15 caveats added where a card was silent. Of the 98 kept, some gained a detail from the same line of the research or the "c." a date lacked; the row says so. The most serious, by name:

1. **Mission 4, "what the game changed":** "The six stages follow the real order". Only three of the game's six stages follow the excavators' order (first stone tomb, four steps, six steps); levelling, the shaft and the casing as separate stages are the game's.
2. **Mission 4, afterword:** "The kings who followed ... a pyramid at Meidum, the Bent Pyramid at Dahshur". The research gives all three of those pyramids to one king, Sneferu. Also "Nothing so large had been built in stone before", which the research does not say (a nearby stone enclosure may be older).
3. **Mission 3, "what we know":** "Copper tools were in use in quantity" and "Writing at this time meant labels, seals and the names given to years", both stated as known; the research marks both "(unverified)", from a standard work not re-read. The city's name and the "west bank" were stated as known on the same footing.
4. **Mission 3, briefing:** "The king has chosen this place": the founding, for which there is no record of its own time, told as a fact.
5. **Mission 1, "what we know":** the Faiyum farmers' crops and animals listed by name, and the origin of six crops and animals, both from a standard work not re-read; the date of el-Omari given as known although the sources disagree by centuries.
6. **Mission 1, afterword:** "Villages like this one grew slowly for a thousand years": unsupported, and against the research's finding that the change from villages to a state was fast.
7. **Mission 2:** mud brick (a brickyard, mud-brick homes, brick moulds) and dikes and canals offered at c. 3500 BC without a word on the card, although the research has mud brick at this date only as "(unverified)" and dates the oldest evidence of irrigation works to c. 3100 BC.
8. **Mission 4, "what we are unsure of":** building stages "inferred from the stonework; no text records them": a reason the research does not give.

## How to read the tables

"Support" names the research document and section; a number in square brackets is that document's own source number, an opened work. "[R n]" and "[S n]" are standard works the researchers relied on from memory: the research itself calls such statements "likely but unchecked", so the game may not state them as plain fact. "Done" begins with one of: kept, softened, corrected, removed, added.

## Mission 1: a village by the river, c. 4500 BC

| Key | Statement | Support | Done |
|---|---|---|---|
| `mission.m1.date`, `yearBC` | A farming village, c. 4500 BC | 02 §1 (main Faiyum sites 4850 to 4250 BC [5]); rulings, Missions | kept |
| `mission.m1.place` | Northern Egypt | 02 §3 | kept |
| `mission.m1.brief` | Families settled where the flood leaves black mud | 08 A1 entry 1: the real sites lay by a lake and at the Delta's edge | kept; the card says so under "changed" |
| `mission.m1.brief` | They live mostly on fish and have begun to sow wheat and barley, food that keeps | 02 §3 [5], §11.2 | kept |
| `mission.m1.known` | Farming reached Egypt late and from outside | 02 Summary, §3 | kept |
| `mission.m1.known` | "Emmer wheat, barley, flax, sheep, goats and pigs were first farmed in south-west Asia" | 02 §3 gives this list from [R1] only; the Summary and [10] support wheat, barley, sheep and goats as arrivals from there | softened: four items, "came from" |
| `mission.m1.known` | The Faiyum: a lake fed by the Nile | 08 A1 entry 1 | kept |
| `mission.m1.known` | Farmed plants and animals there from "about 5400 BC" | 02 §3 [5]; verification log, confirmed | kept; written "c. 5400 BC" |
| `mission.m1.known` | Main sites c. 4850 to 4250 BC | 02 §3 [5], confirmed | kept |
| `mission.m1.known` | "People there grew emmer and barley and kept sheep, goats, cattle and pigs" | 02 §3 table: [R1] only for the Faiyum; [5] confirms only "crops and herd animals" | corrected: the Faiyum now has "crops and herd animals"; the list moved to Merimde, where [10] gives it |
| `mission.m1.known` | Fish make up most of the bones | 02 §3 [5], confirmed | kept |
| `mission.m1.known` | They made pottery | 02 §3 [10] | kept |
| `mission.m1.known` | "theirs is the first evidence of weaving" | 02 §3 [10] | softened: "the first signs of weaving in Egypt" (it read as a world first) |
| `mission.m1.known` | Merimde, on the western edge of the Delta | 02 §3; 08 A1 | kept |
| `mission.m1.known` | Merimde "c. 5000 to 4100 BC" | 4100 is [R1]; the opened sources give 4200 (02 [10]; 08 [3]) | corrected: c. 5000 to 4200 BC |
| `mission.m1.known` | Small huts, later sturdier ones of slabs of mud | 02 §3 [10] | kept |
| `mission.m1.known` | The dead buried inside the settlement | 02 §3 [10] | kept |
| `mission.m1.known` | El-Omari "a village of c. 4600 to 4350 BC" | 02 §3 and "Where sources disagree": [R1] against 4000 to 3100 BC in [10] | corrected: the date is no longer under "known"; both dates stand under "unsure" |
| `mission.m1.known` | No metal at el-Omari | 02 §3 [10] | kept; "the tools were of stone" added from the same line |
| `mission.m1.known` | "herders were leaving the Sahara as it dried" from c. 5300 BC | 02 §2 [3]: drying "pushed people towards the river"; that they were herders is the research's own reading (§11.2) | softened: "people left it for the river" |
| `mission.m1.unsure` | "No solid houses have been found in the Faiyum, only hearths and camps", as a fact | 02 §3: "(unverified) [R1]" | softened: "standard accounts report ... We could not check either point" |
| `mission.m1.unsure` | Grain in basket-lined pits on higher ground, more than 150 | 02 §3: "(unverified) [R1]" | kept (it was already flagged) |
| `mission.m1.unsure` | "another source puts it at 4000 to 3100 BC" | 02 §3 [10] | corrected: "c." added, and both dates given |
| `mission.m1.unsure` | No chief or temple is attested | 02 §3, §11.1 | kept; "or boat" added (§11.1) |
| `mission.m1.changed` | Real villages lay by a lake and the Delta's edge; no name is known | 08 A1 entry 1 ("no ancient names") | kept |
| `mission.m1.changed` | (missing) the first farmers may have been mobile | 08 Part B, mission 1: "centuries of mobile life are compressed into one settled group" | added |
| `mission.m1.changed` | The granary of mud bricks: read it as a store pit and slabs of dried mud | 02 §11.1: no brick attested; mud slabs at Merimde [10]; the pits "(unverified)" | kept and made plainer; see "Mission 1's granary and mud bricks" below |
| `mission.m1.tut.granary.text` | A "Granary" is placed, with no word that the age had none | as above | added: one sentence in the step itself |
| `mission.m1.changed` | (missing) the reed huts are a guess | rulings §7, mission 1; 02 §3 [10]: at el-Omari "only post-holes and pits survive" | added |
| `mission.m1.changed` | (missing) the "fishing wharf", in an age without boats | 02 §10b, §11.1: boats not found | added |
| `mission.m1.changed` | Ma'at, the season names and the flood names are later | rulings §7, "All" | softened: the seasons are named and the reason given, as the ruling asks |
| `mission.m1.after` | "Villages like this one grew slowly for a thousand years" | unsupported; 02 §4 [1] says the move to a state was fast | corrected: "In the centuries that followed, farming villages became common along the Nile" (02 §3 [5]) |
| `mission.m1.after` | "By about 3500 BC a few places in the south had become towns" | 02 §5: three towns "had outgrown their neighbours" | softened: "were outgrowing their neighbours"; "c." |
| `card.m1.herders.text` | Families "with goats and cattle" from the west | 02 §2: goats at Nabta "(unverified)"; early cattle disputed [5] | softened: "with their herds" |
| `card.m1.lowRiver.*` | Reed traps in shrinking pools | the game's own event; fish taken as the water fell (02 §2, [R1]) claims nothing | kept |
| `allowed.buildings` | Cattle pasture, hunters' camp, reed cutter, woodcutter | cattle at Merimde (02 §3 [10]); arrowheads [10]; nothing against the others | kept |
| `historyCards` | `b.granary.h` shown with this mission: tax, rations, brick silos | none of it belongs to c. 4500 BC | removed from this mission's list; `b.fishery.h` shown instead |

## Mission 2: Nekhen, c. 3500 BC

| Key | Statement | Support | Done |
|---|---|---|---|
| `mission.m2.date` | c. 3500 BC | 02 §5; rulings | kept |
| `mission.m2.place` | Nekhen, in the far south | 08 A3 entry 20 | kept |
| `mission.m2.brief` | On the west bank | 02 §5 [9] | kept |
| `mission.m2.brief` | "one of the largest settlements on the Nile" | 02 §5 [9]; verification log (superlative softened); rulings | kept |
| `mission.m2.brief` | Potters, weavers, a brewery, a shrine for feasts | 02 §5 [9] (industrial zones, feasting), [11] (brewery); weaving 02 §3 [10], §4 [6] | kept |
| `mission.m2.brief` | Boats trading with towns downriver | boats painted in Tomb 100 [11]; the trade itself is not attested | kept in the briefing; the card now calls it our assumption |
| `mission.m2.brief` | The river is not always kind | 02 §5 [9]: high floods wrecked the settlement | kept |
| `mission.m2.brief`, `paint` | Dikes and canals at c. 3500 BC | 01 §11 [1]: the earliest evidence is a macehead of c. 3100 BC; village works "must pre-date the state" | kept (rulings §4, §7); the card now says they are early |
| `mission.m2.unsure` | (missing) dikes and canals are early | 01 §11 [1]; 02 §6 (the macehead, from Nekhen) | added |
| `mission.m2.known` | The Greeks later called it Hierakonpolis | 08 A3 entry 20 | kept |
| `mission.m2.known` | About 17 km north of "Edfu" | 02 §5 [9] | softened: "modern Edfu" (a modern name used as a landmark) |
| `mission.m2.known` | Lived in from c. 4400 BC | 02 §4, §5 [9] | kept |
| `mission.m2.known` | Spread along nearly 3 km of low desert | 02 §5 [9] | kept; what it held added from the same line |
| `mission.m2.known` | Brewing remains of c. 3500 to 3400 BC | 02 §5 [11], confirmed | kept |
| `mission.m2.known` | Houses of wooden posts | 02 §5 [9] | kept |
| `mission.m2.known` | A ceremonial centre with an oval court | 02 §5 [9]; rulings §8: no detail | kept; "the finds point to feasting" added [9] |
| `mission.m2.known` | Wild animals buried "About 3500 BC", with the list | 02 §5 [11], confirmed | kept; written "c. 3500 BC" |
| `mission.m2.known` | Tomb 100 was painted with boats | 02 §5 [11] | kept; "and animals" |
| `mission.m2.known` | High floods wrecked the settlement more than once | 02 §5 [9] | kept |
| `mission.m2.known` | A channel of the Nile ran along the desert's edge | 02 §5 [9] | kept |
| `mission.m2.known` | "Two other towns of the south had also outgrown their neighbours: Nubt and Tjeni", as known | 02 §5: the statement is the research's own; the evidence for both towns is "(unverified) [R1]" | softened: "Standard accounts name two other leading towns" |
| `mission.m2.unsure` | Population: 5,000 to perhaps 10,000 from c. 3400 BC, on one general source | 02 §5 [11], §11.1 | kept |
| `mission.m2.unsure` | The date of the oval court was not found | 02 §5, "Not found" | kept |
| `mission.m2.unsure` | A fence of posts may also have kept out floodwater | 02 §5 [9] | kept |
| `mission.m2.unsure` | No writing yet, so no ruler's name | 02 §11.1, §11.3 | kept |
| `mission.m2.unsure` | Worship of Horus this early is inferred | 02 §11.1 | kept |
| `mission.m2.changed` | The shrine stands for the ceremonial centre; its god is not named | rulings §7, mission 2 | kept |
| `mission.m2.changed` | The market is our guess | rulings §6 | kept |
| `mission.m2.changed`, `allowed` | (missing) the court of elders | 08 Part B, mission 3: "rulers and politics are unknown" | added: named as a guess beside the market |
| `mission.m2.changed`, `allowed`, `start.stock` | (missing) a brickyard, mud-brick homes and a stock of bricks at c. 3500 BC | 02 §4: mud brick "(unverified)" in Naqada I and II; §10b; houses at Nekhen were of posts [9] | added: "early here ... we could not check" |
| `mission.m2.changed` | Potter's wheel and brick moulds: first dates not established | 02 "Not found" | kept |
| `mission.m2.changed` | (missing) river trade with Nubt and Tjeni is an assumption | 02 §5: nothing on trade between the three | added |
| `mission.m2.changed` | Counting in measures of grain is a later way of reckoning | 05 §1.2 | kept |
| `mission.m2.changed` | Ma'at, the season names and the flood names are later | rulings §7, "All" | softened: the seasons are named and the reason given |
| `mission.m2.after` | "Towards 3100 BC the channel beside Nekhen dried up" | 02 §5 [9] | kept; "By c. 3100 BC"; the move to a mound added from the same line |
| `mission.m2.after` | The First Dynasty began about then, on the modern estimate | 02 §1 [1] | kept |
| `mission.m2.after` | Tradition: its founder built a capital in the north, White Walls | 02 §6, §7 (tradition; "(unverified) [R1]") | kept: it is told as tradition |
| `mission.m2.tut.shrine.text` | "A village is expected to honour its gods" | nothing for c. 3500 BC; a belief put as a rule of life | corrected: "A growing town wants a place for its ceremonies and feasts" |
| `req.m2.nubtGrain.text` | Nubt lies downriver | 08 A3: entries run north to south, Naqada (19) before Nekhen (20) | kept; the request is the game's own event and the card says so |
| `card.m2.feast.*` | A feast at the court | 02 §5 [9]: finds point to feasting | kept |
| `card.m2.wildAnimal.*` | A hartebeest taken alive; kept for standing | 02 §5 [11]: buried animals, hartebeest among them; "kept" is the game's | kept (the card calls decisions the game's own) |
| `partner.m2.*`, `allowed` | The names Nubt and Tjeni; well, garden, ferry, storehouse, cemetery, flax | names 02 §5; cemeteries [9]; flax 02 §3; the research is silent on the rest, and nothing speaks against them | kept |

## Mission 3: White Walls, c. 3100 BC

| Key | Statement | Support | Done |
|---|---|---|---|
| `mission.m3.date` | c. 3100 BC | 02 §1 [1]; rulings | kept |
| `mission.m3.place` | Inebu-hedj, where the valley meets the Delta | 02 §7 "(unverified) [R3]"; 01 §2 [1]; rulings §7 fix this wording | kept |
| `mission.m3.brief` | "The king has chosen this place ... for his capital" | 02 §6, "Not found": no record of the founding from its own time | softened: "Tradition says that a king chose this place" |
| `mission.m3.brief` | A gauge, copper tools, a high flood | the game's; see "changed" | kept |
| `mission.m3.known` | "Inebu-hedj means 'White Walls' ... later called Men-nefer; we know it as Memphis", as known | 02 §7 "(unverified) [R3]"; 08 A1 entry 9 (no opened source) | softened: "Standard histories give the city's first name as ..." |
| `mission.m3.known` | The city stood "on the west bank" | 08 entry 9 (no opened source); 01 §2 [1] has "on the river bank", where the two lands met | softened: "on the river bank" |
| `mission.m3.known` | c. 3100 BC is the modern estimate for the start of the First Dynasty | 02 §1, §7 [1], confirmed | kept; "from radiocarbon dating" added |
| `mission.m3.known` | "Writing at this time meant labels, seals and the names given to years" | 02 §7: the row is "(unverified) [R3]"; [12] attests kings' names, seals and a year label | softened to what [12] attests |
| `mission.m3.known` | "Copper tools were in use in quantity" | 02 §7, §10b: "(unverified) [R3]" | corrected: copper adzes at Maadi (02 §3 [10]), then "Standard accounts add that such tools were now common" |
| `mission.m3.known` | Donkeys carried loads about 5,000 years ago (Abydos) | 02 §7 [8], confirmed | kept |
| `mission.m3.known` | First Dynasty kings were buried at Abydos | 02 §6 [12], §7 [13]; 07 §1 [5] | kept |
| `mission.m3.unsure` | (missing) how thin the ground is | 02 §11.1: "the thinnest of the six"; every point "(unverified)" | added |
| `mission.m3.unsure` | (missing) no record of the founding from its own time | 02 "Not found" | added |
| `mission.m3.unsure` | Tradition names Menes; he may be Narmer or Aha | 02 §6 [12] | kept |
| `mission.m3.unsure` | The early city and walls have not been found | 02 "Not found"; 07 §4.5 | kept |
| `mission.m3.unsure` | Walls thought to be plastered mud brick; size unknown | 07 §4.5, §5 | kept |
| `mission.m3.unsure` | Herodotus's tale of the river turned aside, some 2,500 years later | 08 Part B, mission 4 | kept |
| `mission.m3.unsure` | Officials' tombs at North Saqqara could not be checked | 02 §7 "(unverified) [R3]" | kept; "the game's mastaba tomb follows that account" added (the mastaba is a mastery goal) |
| `mission.m3.changed` | Walls and white stone imagined; the high flood is the game's | 07 §5 | kept |
| `mission.m3.changed` | (missing) the request and decisions are the game's own | the card said this in missions 2 and 4 only | added |
| `mission.m3.changed` | "Expeditions are recorded only from later reigns" | 05 §4.3 (from the 3rd Dynasty; the row has no source); 02 §8 [14] (Sneferu) | softened: "first recorded some centuries later" |
| `mission.m3.changed` | Oldest written papyri about five centuries younger | 05 §2.1 [13]; rulings §7 | kept |
| `mission.m3.changed` | The market is our guess | rulings §6 | kept |
| `mission.m3.changed`, `allowed` | (missing) a nilometer at c. 3100 BC | 02 §7 [16]: annals, probably carved in Dynasty 5, give each year's flood height from Dynasty 1; no gauge of this date is described | added: "partly a guess" |
| `mission.m3.changed`, `allowed.discoveries` | (missing) the plough and better granaries offered as discoveries | 02 "Not found": no first date for the plough | added |
| `mission.m3.changed` | The river later moved east | 01 §9 [15] | kept |
| `mission.m3.after` | The city lasted | 02 §8: "the capital stayed at Memphis" | kept; made explicit |
| `mission.m3.after` | Its cemetery lay on the desert edge "to the west" | 08 entry 9: "on the desert edge above" | corrected: "above it" |
| `mission.m3.after` | "four and a half centuries after the founding" | the founding has no date; the figure is the gap between the two mission dates | softened: "About 450 years after the date of this mission" |
| `mission.m3.after` | Djoser's tomb, in stone | 02 §8 [15] | kept |
| `mission.m3.tut.*` | Walls of brick, crews paid in bread and beer, a gauge that foretells | game rules; the forecast is labelled the game's own in `b.nilometer.h` and now on the card | kept |
| `exp.m3.sinai` | Copper from Sinai | 05 §4.3 [1]: copper from the Eastern Desert and Sinai | kept (the office is carded as early) |
| `exp.m3.cliffs` | "The white cliffs" | invented; the card says the white stone is imagined | kept |
| `req.m3.kingsGrain.*` | The king's stewards and stores | 02 §7: a treasury and estates, "(unverified)"; the request is the game's event | kept; the card now says so |
| `card.m3.labels.*` | Labels on jars | 02 §5, §7: writing began as labels on goods | kept |
| `allowed.buildings` | Date grove, mastaba, coppersmith, court, ferry, well | dates a staple, no period given (01 §13 [1]); early mastabas of mud brick (07 §1 [14]) | kept |
| `m3-white-walls.ts`, comment | Copper came "by pack donkey" | donkeys on the Sinai road are "(unverified)" (02 §3) | corrected (comment only) |

## Mission 4: the Step Pyramid, c. 2650 BC

| Key | Statement | Support | Done |
|---|---|---|---|
| `mission.m4.date` | c. 2650 BC | 02 §1 (Djoser 2667 to 2648 BC [R1]; radiocarbon [2]) | kept |
| `mission.m4.place` | Saqqara, beside White Walls | 02 §8; 08 entry 9 | kept |
| `mission.m4.line` | "the first great monument of stone" | 02 §8 [15]: "earliest colossal stone building", though the Gisr el-Mudir may be older | corrected: "Egypt's first pyramid", which [15] gives without a rival |
| `mission.m4.brief` | A tomb "such as nobody has built" | as above | softened: "nobody in Egypt" |
| `mission.m4.known` | The pyramid stands at Saqqara | 02 §8 | kept; "It is Egypt's first pyramid" added [15] |
| `mission.m4.known` | Reign began "between 2691 and 2625 BC" by radiocarbon | 02 §1 [2], confirmed | kept; written "c. 2691 to 2625 BC" |
| `mission.m4.known` | Began as a square, flat-topped tomb 63 m on a side | 02 §8 [15], confirmed | kept; "of stone" (07 §1 [13]) |
| `mission.m4.known` | Enlarged, then four steps, then six | 02 §8 [15]; 07 §1 [13] | kept |
| `mission.m4.known` | Base 109 by 121 m; 62.5 m high; another source 60 m | 02 §8 [15]; 07 "Sources disagree" | kept |
| `mission.m4.known` | Wall 10.5 m high, over 1.6 km, cased in Tura limestone, 15 hectares | 02 §8 [15] | kept |
| `mission.m4.known` | Nearly 6 km of tunnels; over 40,000 stone vessels | 02 §8 [15] | kept |
| `mission.m4.known` | Blue glazed tiles imitate reed matting | 02 §8 [15]: "some rooms" | kept; "in some rooms" |
| `mission.m4.known` | "From this dynasty onwards the king's expeditions went to Sinai for turquoise", as known | 05 §4.3: a row without a source; 02 §8 [14] records it under Sneferu | softened and moved to "changed": "what our sources report ... from about this time on" |
| `mission.m4.unsure` | Stages "inferred from the stonework; no text records them" | 07 §1 [13]: inferred, "since proving them would mean taking the pyramid apart" | corrected to the research's reason |
| `mission.m4.unsure` | Imhotep is credited; "that rests on much later tradition"; his title was chancellor | 02 §8 [24]; 07 §1 [13] | kept; the basis is now exact: a statue base, his titles, a remark about 2,400 years later |
| `mission.m4.unsure` | Workforce and building time not found | 02 "Not found" | kept |
| `mission.m4.unsure` | "Another great enclosure at Saqqara, the Gisr el-Mudir, may be older" | 02 §8 [15]: "some hold that a nearby stone enclosure ... is older" | softened: "Some hold that a stone enclosure nearby ..." |
| `mission.m4.changed` | "The six stages follow the real order" | 07 §1, §5 [13]: the sequence is mastaba, four steps, six steps; the game's other three stages are its own | corrected |
| `mission.m4.changed` | How the crews were raised and paid is not recorded; the game uses the later system | 07 §3.5 | kept |
| `mission.m4.changed`, `allowed.discoveries` | (missing) sledges and ramps for this pyramid | 07 §3.3: the evidence is of Khufu's time and later | added |
| `mission.m4.changed`, `allowed.buildings` | (missing) a physician's house at c. 2650 BC | 06 §6.4: Old Kingdom physicians from [S15] only, a work not re-read | added: "our guess for this date" |
| `mission.m4.changed` | The Sinai expedition brings copper; the record speaks of turquoise | 05 §4.3 [1] (copper from Sinai); 02 §8 [14] | kept; reworded with both facts |
| `mission.m4.changed` | The request and decisions are the game's own | the game's own events | kept |
| `mission.m4.after` | "Nothing so large had been built in stone before" | not in the research; the Gisr el-Mudir may be older | corrected: "It was Egypt's first pyramid" |
| `mission.m4.after` | "The kings who followed ...: a pyramid at Meidum, the Bent Pyramid at Dahshur" | 02 §8 [14]: all three are Sneferu's | corrected: "King Sneferu built three: one at Meidum and two at Dahshur, where the slope of one was changed part-way up" |
| `mission.m4.after` | Giza, c. 2570 BC | rulings, mission 5 | kept |
| `card.m4.newPlan.text` | The tomb "larger than it was first drawn" | the plan changed [15]; drawings are not attested | softened: "first planned" |
| `card.m4.crews.*` | Bread and beer came late | the game's own event | kept |
| `req.m4.wallStone.*` | Stone for the wall round the tomb | the wall was cased in Tura limestone [15]; the request is the game's | kept |
| `mission.m4.tut.callUp.text` | In the flood season farmers can work on the pyramid | a game rule; rulings §5 govern history statements, and the card says the system is borrowed from later reigns | kept |
| `mission.m4.tut.quarry.text` | The pyramid is built of limestone | 02 §8 [15]; 07 §5 | kept |
| `allowed` | Temple, guard post, weights and measures | the research gives no date for any; nothing speaks against them | kept |
| `m4-saqqara.ts`, comment | Expeditions to Sinai "recorded from this dynasty on (document 2)" | document 2 has them under Sneferu; the dynasty is document 5's unsourced row | corrected (comment only) |
| `m4-saqqara.ts`, comment | "The first great work of stone" | as `mission.m4.line` | corrected (comment only) |

## Mission 1's granary and mud bricks

**The judgement.** The card is honest, but the screen is not: a player who never opens the history card places a "Granary", pays for it in "mud bricks" and builds a "Fishing wharf" in an age that had no granaries of that kind, no brick and no known boats. The research supports a store for grain only as pits lined with basketry, and marks even those "(unverified)"; slabs of dried mud are attested (the huts of Merimde).

**What was done within the contract.**

- The card now says it in the plainest words: "The game shows its usual granary, built of mud bricks. This age had neither."
- The tutorial step that asks for the granary carries one sentence of its own, so that the player reads it at the moment of building, not only on the card.
- The general note on granaries (tax, rations, brick silos) is no longer shown with this mission.
- The card adds the fishing wharf and the reed huts, which it did not mention.

**What the core would need** (a request; nothing in `MissionDef` or the text tables allows it today).

1. In `src/core/types.ts`, `MissionDef` gains an optional field: `readAs?: Readonly<Record<string, string>>`, "text keys this mission shows under another key".
2. One function in `src/content/text/index.ts`, used by the interface wherever it turns a key into words (`t` in `src/ui`, and `shown` inside `tr`): look the key up in the running mission's `readAs` first, then in the table.
3. Mission 1 would then carry:

| Key | Shown in mission 1 as |
|---|---|
| `b.granary` | Store pit |
| `b.granary.d` | A lined pit on ground that stays dry. It stores food, and gives every food in store to homes within reach. |
| `good.mudbrick` | dried mud |
| `b.fishery` | Fishing place |
| `b.fishery.d` | Catches fish all year, most of all during the flood. Set it beside the river. |

With that, the two sentences about the granary and the wharf leave the card, the tutorial says "Store pit" and "Fishing place", and the sentence in brackets leaves the granary step. The picture of the granary would still be a brick building: an art request for a later round.

**Done since (closing step, 24 December 2026).** The designer ruled for it (ruling 5 of the historians' reports), and it is in the game. `MissionDef` has `readAs` and `drawAs`; mission 1 shows a **Store pit**, **dried mud** and a **Fishing place** with the words of the table above, and also a **Meeting ground** where later missions have a town centre. Each has a drawing of its own age (a lined pit, slabs of mud, racks and nets with no boat, an open yard with a shade and a hearth: `docs/design/notes/art-buildings.md`), and each has its own history note (`mission.m1.as.*` in `missions-a.en.ts`), which says what rests on accounts nobody could check and what is a guess. The card no longer says "the game shows its usual granary", and the art request is met. Requests 2 and 3 below are applied as well: `b.whiteWalls.h` reads as asked, and `b.granary.h` begins "Under the kings, long after the first villages". Two sentences of this share were changed by the guard `tests/unit/content/accuracy.test.ts`: mission 1's "first signs of weaving" is now "first known signs", and mission 4's "the first stone tomb, four steps, six steps" is now "a square tomb of stone to begin with, then four steps, then six". The summary of the whole pass is `history-check.md`.

## What each mission allows

| Mission | Attested in the research for the place and time | Early or guessed, and now said so on the card | Research silent, nothing against it (kept) |
|---|---|---|---|
| 1 | fishing, hunting, grain fields, cattle, reeds, wood | granary and mud bricks (a store pit and dried mud), reed huts, the fishing wharf | paths ("road") |
| 2 | bakery and brewery, potter, weaver and flax, shrine (the ceremonial centre), cemetery, boats (dock, ferry), hunting | market, court of elders, brickyard and mud-brick homes, dikes and canals, potter's wheel, brick moulds, river trade with Nubt and Tjeni | well, garden, storehouse, pasture |
| 3 | White Walls (by tradition), coppersmith and copper tools, mastaba of mud brick, record-keeping as labels and seals | market, expedition office, papyrus maker and scribes' office, nilometer, the plough, better granaries | date grove, court of elders, well, ferry |
| 4 | Step Pyramid, quarry and stone masonry, copper tools, mastaba | call-up paid in bread and beer, sledges and ramps, physician's house and medicine, copper from the Sinai expedition | temple, guard post, weights and measures |

Nothing was removed from what a mission allows. Each thing that is early is needed by the game's rules (better homes need bricks and a market; the pyramid needs crews), and the rulings allow it with a caveat; so the caveat was written, and no number changed. The steward still wins all four missions on standard and on gentle.

## Sources

Each mission's list in `src/content/missions/sources.ts` holds only works that a research document lists as opened, in the wording of `src/content/sources.ts` (a test checks this).

| Mission | Sources | Change |
|---|---|---|
| 1 | Linseele 2014 (02 [5]); Kuper and Kröpelin 2006 (02 [3]); Wikipedia, "Prehistoric Egypt" (02 [10]) | none |
| 2 | Aziz, Friedman and Attia 2026 (02 [9]); Dee 2013 (02 [1]); Wikipedia, "Hierakonpolis" (02 [11]); "Prehistoric Egypt" (02 [10]) | added Butzer 1976 (01 [1]): the macehead, and village water works older than the kings |
| 3 | Dee 2013 (02 [1]); Rossel 2008 (02 [8]); Wikipedia, "Narmer" (02 [12]); "Diary of Merer" (02 [25], 05 [13]) | added Ghoneim 2024 (01 [15]: the river moved east); "Prehistoric Egypt" (the copper adzes of Maadi); "Palermo Stone" (02 [16]: the flood heights); "Umm El Qa'ab" (07 [5]: the royal tombs at Abydos) |
| 4 | Bronk Ramsey 2010 (02 [2]); Wikipedia, "Pyramid of Djoser" (02 [15], 07 [13]); "Imhotep" (02 [24]) | added "List of Egyptian pyramids" (07 [4]: the height of 60 m); "Sneferu" (02 [14]: the afterword) |

## Requests for files this package does not own

1. **Core and interface:** per-mission names, as set out under "Mission 1's granary and mud bricks".
2. **`src/content/text/history.en.ts`, key `b.whiteWalls.h`:** it states the city's first name as known; the research marks it "(unverified)". Corrected sentence: "Standard histories give Inebu-hedj, 'White Walls', as the first name of the city later called Memphis, where the valley meets the Delta. Tradition credits its founding to a king called Menes. The early city has not been found, so the walls shown in the game are imagined."
3. **`src/content/text/history.en.ts`, key `b.granary.h`:** nothing wrong in itself, but it should not be shown where a mission predates brick silos and tax. Mission 1 no longer lists it; a later round might give the note a first sentence that says which age it describes.

## What could not be checked

- The research itself rests largely on Wikipedia pages and abstracts (02, "Cautions on the sources"). This pass checked the game's text against the research, not the research against the world.
- Whether the Faiyum's storage pits, the Merimde floor granaries or mud brick at Nekhen are sound: the research marks all three "(unverified)", and the text now says "we could not check".
- The row in 05 §4.3 that dates state expeditions to Sinai "from the 3rd Dynasty" has no source. The text no longer leans on it.

## Checks

- `npx biome check` on the seven owned source files: clean.
- `npx tsc --noEmit`: no error in an owned file.
- `npx vitest run tests/unit/missions tests/unit/content`: all pass (the steward wins missions 1 to 4 on standard and on gentle).
