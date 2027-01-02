# History check, part three: the things of the game

24 December 2026. Every statement of historical fact in the names, descriptions and history notes of buildings, goods, discoveries, great works and decision cards, in the general notes and in the list of sources, read against the research in `docs/research/egypt/` (cited as E1 to E8, with the section) and `docs/research/00-synthesis.md`.

**Read a second time on 27 and 28 December 2026.** Where a row below disagrees with `history-check-second-reading.md`, that file holds: 113 sentences have changed since.

## Progress

(One line per file as soon as it is checked and corrected. A successor begins where these lines end.)

- Started: rulings, history-notes.md, the synthesis and the pitfalls list of E8 read.
- `src/content/text/history.en.ts`: done. 89 notes (88 history notes and the introduction to the sources) in 186 rows of statements; 23 statements softened, corrected or removed and 2 kept with a sentence added, in 22 notes. The notes marked "S" in history-notes.md were checked first (section 6). Left: nothing.
- `src/content/text/core-land.en.ts`: done. 42 rows of statements in names, descriptions, the calendar and the log; 8 changed. Left: nothing.
- `src/content/text/core-play.en.ts` and `core-rules.en.ts`: done. 6 rows; 1 changed (the date of the free valley now carries "c."). Left: nothing.
- `src/content/text/core-world.en.ts`: done. 21 rows on discoveries, stages and partners, 6 changed; 16 rows on the twelve decision cards, 7 changed. Left: nothing.
- `src/content/cards.ts`, `discoveries.ts`, `goods.ts`, `monuments.ts`: comments brought into line with the texts; no number and no key touched. `buildings.ts` and `houses.ts`: read, nothing to change.
- `src/content/sources.ts`: twelve works drawn at random confirmed against the research's own source lists, none wrong (section 5). One sentence of the introduction softened.
- `panels.en.ts`, `ui.en.ts`, `src/ui/game/text.ts`: read, not edited; requests in section 8.
- `tests/unit/content/history.test.ts`: 21 tests added for the rulings, the names and the cards.
- Finished: biome clean on every file I own, tsc clean, `tests/unit/content` and `tests/unit/core/c3-text.test.ts` pass (the whole of `tests/unit`: 1,134 tests pass).

## 1. Summary

Checked: 271 rows of statements in the text (several rows hold more than one statement that shares a source) and 12 works in the list of sources: 283 in all. Changed: 47 statements (45 softened, corrected or removed; 2 kept with a sentence added that says where the game departs from the record). Of the 12 works, none was wrong. Nine requests go to files I do not own (section 8).

The most serious, by name:

1. **`b.greatTemple.h` and `b.greatTemple.d`** said that the game's great temple "follows that of Hatshepsut" and is "a temple of terraces". It does not: its stages (sanctuary, columned hall, gateway towers) and its picture are the usual temple of the New Kingdom (E7 4.1), which Hatshepsut's terraced temple is not (E3 4.2). The note now describes her temple and says that the game draws another form. The picture and mission 8 remain to be reconciled (section 8).
2. **`b.pasture.h`** stated the meat supply of the builders' town at Giza as a fact ("show meat enough for several thousand people"), against the ruling and against E7 3.5, where the two sources disagree. It is now given as the excavators' own reckoning. The same note took its threshing floor from a sentence E1 13 marks unverified.
3. **`card.newcomers`** landed "a boat of families" in a card that any mission may draw, mission 1 included, where no boats are known (rulings, section 7). **`card.copperTrader`** had a private trader selling "copper from the eastern desert", where the research has copper fetched by the king's expeditions and traders only in the service of a temple or great household (E5 1.5 and 7).
4. **`b.market.d`** lacked the words the ruling requires of the market's description: goods for goods, no coins.
5. **`good.mudbrick.h`** said that the whole city of Akhetaten was brick; the same research document gives its temples stone blocks (E7 4.4 against 4.5).
6. **`good.reeds.h` and `b.reedCutter.h`** turned one village and one city into all Egypt ("wrapped the dead of ordinary people").
7. **`disc.granaryDesign.h`** stated the storage pits of the first farmers as fact; E2 3 marks them unverified.
8. **Stage names** claimed details the research does not hold: gilded tips for the obelisks, a capstone for the Great Pyramid, a burial shaft and a brick platform.
9. **`mission.free.date`** read "About 2500 BC"; a date before 664 BC carries "c.".

How to read the tables: "kept" means the research supports the statement as written; "softened" means the wording now claims less; "corrected" means it was wrong or against a ruling; "removed" means it is gone. "(standard)" marks support that the research itself takes from a standard book it did not re-read.

## 2. The history notes (`src/content/text/history.en.ts`)

### Buildings

| Key | Statement | Research | Done |
|---|---|---|---|
| `b.house.h` | Homes of sun-dried mud brick; flat roof for sleeping, storage and cooking | E6 6.1 (standard) | kept |
| `b.house.h` | Most stood on the plain and lie under later towns; the evidence is three state towns at the desert's edge, none typical | E6 6.1 (standard) | kept |
| `b.granary.h` | Grain collected as tax or rent, stored, paid out as rations | E5 1.1 | kept |
| `b.granary.h` | A full granary bridges a poor flood while order holds | E1 8 and 13 | kept |
| `b.granary.h` | Granaries were brick silos; rows of beehive-shaped ones are known | E8 D1; E1 13 | kept |
| `b.fishery.h` | The river fed people before farming; fish bones dominate at the earliest farming sites | E2 2 and 3 | kept |
| `b.fishery.h` | Dried fish still part of a workman's pay "some three thousand years later" | E5 3; the dates in E2 3 and E5 1.3 give more than 3,000 years | corrected: "more than three thousand" |
| `b.garden.h` | Gardens on the high banks beside the villages | E1 3 | kept |
| `b.garden.h` | Vegetables part of some workmen's pay | E5 1.3 | kept |
| `b.garden.h` | Higher plots watered by hand; before the shaduf, buckets on a yoke | E1 11 | kept |
| `b.pasture.h` | Cattle drew the plough, "trod the grain out on the threshing floor", gave milk | E1 14 has plough, threshing, milk; the threshing floor is in a sentence E1 13 marks unverified | softened: "threshed the grain" |
| `b.pasture.h` | Giza bones "show meat enough for several thousand people" | E5 2.1 and E7 3.5 quote the excavators; E7 says the meat sources disagree; ruled "do not state as fact" | softened: given as the excavators' reckoning |
| `b.pasture.h` | Herds on the plain eight or nine months, on the banks or the desert's edge in the flood | E1 14 | kept |
| `b.dateGrove.h` | Date palms on the banks among villages and gardens; dates a staple | E1 3, 10 and 13 | kept |
| `b.huntersCamp.h` | Farming was added to fishing, fowling, hunting and gathering | E2 3 | kept |
| `b.huntersCamp.h` | Ducks and geese in great flocks; the hippopotamus eaten | E1 10 | kept |
| `b.bakery.h` | Bread and beer the daily food and usual wage; baking and brewing went together | E5 1.3 and 3 | kept |
| `b.bakery.h` | The Giza town had bakeries and royal granaries | E8 D1; E5 2.1 | kept |
| `b.bakery.h` | Bread pots in hundreds of thousands of pieces | E5 2.1 | kept |
| `b.well.h` | Wells in officials' yards and shared open spaces at Akhetaten | E6 6.1 | kept |
| `b.well.h` | The tomb-builders' village relied on water-carriers; main well half an hour away | E3 5.2 | kept |
| `b.nilometer.h` | The gauge at Abu: a stairway with level marks, first to see the flood | E1 7 | kept |
| `b.nilometer.h` | Readings served to reckon the harvest and set the tax; the forecast is the game's own | E1 7; rulings, synthesis 4 | kept |
| `b.shaduf.h` | A pivoted pole, bucket and weight; lifts more than a metre | E1 11 | kept |
| `b.shaduf.h` | Appears in the New Kingdom; its pictures are later than Hatshepsut | E1 11; E3 5.8; rulings, "Missions" | kept as ruled |
| `b.shaduf.h` | Watered gardens and bank plots, not grain fields | E1 11 | kept; added that the game lets it keep a field damp (the rule contradicted the note without saying so) |
| `b.reedCutter.h` | Reeds and papyrus grew in the marshes | E1 10 | kept |
| `b.reedCutter.h` | "Reed matting was everywhere" | unsupported as a general statement | softened: "had many uses" |
| `b.reedCutter.h` | Huts of one early village probably of posts and matting | E2 3 | kept |
| `b.reedCutter.h` | "Ordinary people were buried wrapped in a mat" | E8 D1 and E6 5.5: at Amarna only, in cloth and a mat | corrected: named the one city |
| `b.reedCutter.h` | Blue tiles under the Step Pyramid imitate matting | E2 8 | kept |
| `b.brickyard.h` | Mud and chopped straw, an open wooden mould, sun-dried | E5 4.1 (standard) | kept |
| `b.brickyard.h` | Houses, granaries, town walls and palaces of brick; stone only late, for tombs and temples | E7 3.4 and 4.5; E8 D1; E2 7 | kept |
| `b.woodcutter.h` | Palms, acacia and tamarisk | E1 10 | kept |
| `b.woodcutter.h` | One king's annals record forty shiploads of conifer wood | E2 8 | kept |
| `b.quarry.h` | Limestone cut with copper chisels and saws, as near the building as possible | E7 3.1 | kept |
| `b.quarry.h` | Granite pounded with dolerite; sawn and drilled with copper and sand | E7 3.1; E5 4.2 | kept |
| `b.potter.h` | The kinds of pot; Nile mud fires red-brown; kilns fuelled with dung, chaff and scrub | E5 4.1 (standard) | kept |
| `b.weaver.h` | Almost all clothing linen, usually undyed | E6 6.2 (standard) | kept |
| `b.weaver.h` | Women sold cloth at market; linen a means of payment | E5 1.5 and 4.1 | kept |
| `b.weaver.h` | First signs of weaving at the earliest farming sites | E2 3 | kept |
| `b.papyrusMaker.h` | Pith sliced, laid crosswise, beaten, dried | E5 4.1 (standard) | kept |
| `b.papyrusMaker.h` | The oldest written papyri found are a boat crew's logbook | E5 2.1; E7 3.2 | kept |
| `b.coppersmith.h` | Copper hardened with arsenic was the working metal of the pyramid age | E5 4.3 | kept |
| `b.coppersmith.h` | Ore from the Eastern Desert and Sinai, smelted over charcoal | E5 4.3 (the smelting: standard) | kept |
| `b.coppersmith.h` | Copper chisels, saws and drills; flint beside them | E7 3.1; E3 6.1 | kept |
| `b.goldsmith.h` | Gold from the Eastern Desert and Nubia | E5 4.3 | kept |
| `b.goldsmith.h` | Collars, amulets and ornaments with carnelian and turquoise | E5 4.1 (standard) | kept |
| `b.storehouse.h` | Redistribution; a treasury under a high official; temples gave out grain for the state; barter beside it | E5 1.1 | kept |
| `b.market.h` | Goods for goods; a price reckoned in grain or metal | E5 1.2 | kept |
| `b.market.h` | Barter scenes first in Old Kingdom tombs; an earlier market is a guess | E5 1.5; rulings, synthesis 6 | kept as ruled |
| `b.dock.h` | The river carried almost everything | E5 6 | kept |
| `b.dock.h` | North with the current, south on the wind | E5 6 (standard); E1 2 marks the wind unverified | kept: E5 carries it |
| `b.dock.h` | The word for "riverbank" also meant "marketplace" | E5 1.5 | kept |
| `b.dock.h` | A logbook of Khufu's reign tells of a harbour at Giza | E7 3.2 | kept |
| `b.ferry.h` | The river 800 to 1,000 m wide | E1 3 | kept |
| `b.ferry.h` | No paved roads; porters and donkeys | E5 6 | kept |
| `b.ferry.h` | The ferry landing is the game's own | none claimed | kept |
| `b.townCentre.h` | The town centre is the game's own; villages stood on the banks | E1 3 | kept |
| `b.townCentre.h` | A planned Middle Kingdom town with a wall between rich and poor | E6 6.1 | kept |
| `b.scribes.h` | Scribes filled every office; fields measured with knotted ropes | E6 1 and 4 | kept |
| `b.scribes.h` | About one in a hundred could read, "by one much-quoted estimate" | E6 1; E5 2.4 (an estimate, standard) | kept: it is given as an estimate |
| `b.scribes.h` | Earliest writing: labels, seals, names of years | E2 7 | kept |
| `b.school.h` | A "house of instruction" at a palace, temple or office | E6 6.7 (standard) | kept |
| `b.school.h` | Classic texts copied for years; one mocks every other trade | E5 2.4; E6 6.8 | kept |
| `b.school.h` | Schools known from the Middle Kingdom | E3 2.5 and 6.1; rulings, synthesis 7 | kept |
| `b.court.h` | A council of local notables; its cases; both sides spoke, women too; oaths, witnesses, records | E6 3 | kept |
| `b.court.h` | Much of the evidence is from the tomb-builders' village | E6 3 | kept |
| `b.physician.h` | Physicians served palace, estates and gangs; medicine and magic not separate | E6 6.4 (standard) | kept |
| `b.physician.h` | Medical papyri; a workman let off to make remedies | E6 6.4 | kept |
| `b.guardPost.h` | A papyrus of c. 1100 BC: an inspection found one king's tomb robbed | E3 4.5 | kept |
| `b.guardPost.h` | Medjay patrolmen, first a desert people of Nubia | E6 6.9 (standard) | kept |
| `b.expeditionOffice.h` | Copper, gold, fine stone, cedar and incense came by the king's expeditions | E5 7; rulings, synthesis 6 | kept |
| `b.expeditionOffice.h` | 8,368 men in the twelfth century BC; 900 died | E5 7 | kept |
| `b.shrine.h` | Household and village religion: niches, protecting gods, local shrines | E6 5.2 | kept |
| `b.shrine.h` | Ordinary people stayed outside the great temples and met the god at festivals | E6 5.2 (standard) | kept |
| `b.temple.h` | The god's house; the daily ritual; the food went to the staff | E6 5.2 (standard) | kept |
| `b.temple.h` | Temples owned fields, herds, boats, workshops; gave out grain for the state | E6 5.2; E5 1.1 | kept |
| `b.cemetery.h` | Amarna: pits, cloth and a mat; 40 of 381 graves with a coffin | E8 D1 | kept |
| `b.cemetery.h` | Tombs fill our picture because they stood in dry desert | E8 D2 | kept |
| `b.mastaba.h` | Flat-topped and bench-shaped | E6 5.5 | kept |
| `b.mastaba.h` | The first were brick and most stayed so; large stone ones later | E7 1 | kept |
| `b.mastaba.h` | The Step Pyramid began as a square stone mastaba | E7 1 | kept |
| `b.whiteWalls.h` | Inebu-hedj was "the first name" of Memphis | E2 7 gives the name, not that it was the first | softened: "the early name" |
| `b.whiteWalls.h` | Tradition credits Menes; the early city has not been found; the walls are imagined | E2 7; E7 4.5; rulings, synthesis 7 | kept as ruled |
| `b.stepPyramid.h` | Djoser's Step Pyramid at Saqqara was the first pyramid | E7 1 | kept |
| `b.stepPyramid.h` | Its stages; some are inferred | E7 1 | kept |
| `b.stepPyramid.h` | Imhotep is credited; no text of his time names a designer | E7 1; E2 8; ruling | kept as ruled |
| `b.pyramid.h` | Khufu, Giza, c. 2570 BC; about 2.3 million blocks in about 26 years | E7 1; E8 D1 | kept |
| `b.pyramid.h` | "By one estimate, some 240 a day" | E7 1: the research's own division, not a scholar's estimate | corrected: "a rough sum gives" |
| `b.pyramid.h` | Sledges, ropes, levers, ramps of some kind; half the stone below 30 m | E7 3.3 | kept |
| `b.pyramid.h` | How the top was raised is not known; the game shows one ramp | E7 3.3 | kept |
| `b.sunTemple.h` | Fifth Dynasty kings built temples to Ra | E7 4.5; E2 8 | kept |
| `b.sunTemple.h` | "Six or seven were built" | E2 8: as many as six; E7 4.5: six or seven | softened: "as many as six or seven" |
| `b.sunTemple.h` | Two found; an alabaster altar and a masonry obelisk on a high base | E2 8 | kept |
| `b.greatTemple.h` | "The game's great temple follows that of Hatshepsut" | false of the game: its stages and picture are a temple with a columned hall and gateway towers (E7 4.1, standard) | corrected: the note now says the game draws another form |
| `b.greatTemple.h` | Hatshepsut ruled as king; three terraces, ramps, a cliff, nearly all limestone | E3 4.2; E6 2 | kept |
| `b.greatTemple.h` | More than ten years in building; designer unknown | E3 4.2; E7 3.6 | kept |
| `b.rockTomb.h` | Hidden rock tombs opposite Waset for nearly 500 years | E7 1; E3 5.2 | kept |
| `b.rockTomb.h` | The workmen lived with their families in their own village | E3 5.2 | kept |
| `b.rockTomb.h` | Robbery recorded in court papers | E3 4.5; E6 5.5 | kept |
| `b.obelisks.h` | A shaft of one stone; a cracked one at Aswan, nearly 42 m | E7 3.1 and 4.3; E3 4.2 | kept |
| `b.obelisks.h` | Hatshepsut set up two pairs at Karnak; one stands, about 30 m | E3 4.2 (29.56, 30 and 29 m in three sources; E7 4.3 marks its own figure unverified) | kept as "about 30" |
| `b.obelisks.h` | The base inscription gives seven months in the quarry | E3 4.2; ruling | kept as ruled |
| `b.obelisks.h` | No Egyptian record explains the raising | E7 4.3 | kept |

### Discoveries

| Key | Statement | Research | Done |
|---|---|---|---|
| `disc.nilometer.h` | An annals stone gives yearly flood heights from the first kings on | E2 7 | kept |
| `disc.nilometer.h` | Several gauges, not one; readings told officials the harvest and tax | E1 7 | kept |
| `disc.recordKeeping.h` | The earliest writing is short: labels, seals, year names | E2 7 | kept |
| `disc.recordKeeping.h` | The oldest papyri are centuries later, of Khufu's reign | E5 2.1; rulings, synthesis 7 | kept |
| `disc.recordKeeping.h` | A herd count "every second year" | E5 1.4; but E6 4 says "usually" and E8 C5 "often but not always" | softened: "usually" |
| `disc.pottersWheel.h` | Hand-built first, the wheel later; no date found | E5 4.1 (standard); E2 10 | kept |
| `disc.pottersWheel.h` | Khnum shapes people on a wheel | E6 5.1 (standard) | kept |
| `disc.brickMoulds.h` | The frame; straw stops cracking; the brick sizes | E5 4.1 (standard) | kept |
| `disc.copperTools.h` | "Copper was worked in Egypt before the first kings" | E2 3: copper adzes found at Maadi, not that they were made there | softened: "in use" |
| `disc.copperTools.h` | Masons' chisels, saws and drills with sand; flint beside them | E7 3.1 and 3.4; E3 6.1 | kept |
| `disc.oxPlough.h` | A "light" wooden scratch-plough | E1 13 has no "light" | removed the word |
| `disc.oxPlough.h` | A team of oxen, two men, never changed; seed thrown by hand; no date found | E1 13; E2, gaps | kept |
| `disc.granaryDesign.h` | "The earliest farming sites have storage pits" | E2 3 and table 10a mark the pits unverified | softened: "are said to have kept their grain in pits" |
| `disc.granaryDesign.h` | Brick silos; beehive bins; no ancient spoilage figure | E8 D1; E1 13 and gaps | kept |
| `disc.stoneMasonry.h` | Kings built in brick for centuries | E2 7 | kept |
| `disc.stoneMasonry.h` | The Step Pyramid is called the earliest colossal stone building; an enclosure may be older | E2 8 | kept |
| `disc.sledge.h` | Loads on sledges; wheels played almost no part | E5 5 | kept |
| `disc.sledge.h` | 172 men haul a statue while water is poured | E5 5 | kept |
| `disc.sledge.h` | A modern study: wet sand can halve the pull | E5 5 cites an opened page; E7 3.2 marks it unverified | kept, as "a modern study found" |
| `disc.ramps.h` | Ramp remains survive; the layout for the upper courses is unproven | E7 3.3; E5 5 | kept |
| `disc.plankBoats.h` | Many-oared boats in paintings before the kings | E2 table 10b | kept |
| `disc.plankBoats.h` | Shell first, lashed; Khufu's cedar ship of 43 m; no first date | E5 4.1 (the hull: standard) | kept |
| `disc.weights.h` | Prices in weights of metal and measures of grain; the coffin paid in goods | E5 1.2 and 1.3 | kept |
| `disc.weights.h` | Tampering with scales among the wrongs the dead denied | E6 5.5 | kept |
| `disc.medicine.h` | Medical papyri; the cases from the head down; remedies with spells | E6 6.4 (standard) | kept |
| `disc.starCalendar.h` | 365 days; Sirius and the new year; the drift | E1 12 | kept |
| `disc.shaduf.h` | Buckets on a yoke before it; New Kingdom; an older picture from Mesopotamia; first shown is not first used | E1 11; ruling | kept as ruled |
| `disc.bronze.h` | Tin imported; known from the Middle Kingdom, the main metal only in the New; pyramid tools of arsenical copper | E5 4.3 | kept |

### Goods

| Key | Statement | Research | Done |
|---|---|---|---|
| `good.grain.h` | Emmer, "an old kind of wheat" | E5 3: a hulled wheat; "old" is not in the research | softened: "a kind of wheat" |
| `good.grain.h` | Emmer for bread, barley for beer | E5 1.3 | kept |
| `good.grain.h` | Sown as the flood drew back; ripe in three to four months without watering; this flood, next year's food | E1 6 and 12 | kept |
| `good.fish.h` | Plentiful in every season; the kinds named | E1 10 | kept |
| `good.fish.h` | Split, sun-dried and given out as pay | E5 3 | kept |
| `good.vegetables.h` | Sent to the tomb-builders as pay; grown in hand-watered plots on the banks | E5 1.3; E1 3 and 11 | kept |
| `good.meat.h` | Cattle, sheep, goats and pigs from the earliest farming times | E2 3; E1 14 | kept |
| `good.meat.h` | Pigs and poultry household animals of the banks | E1 14 | kept |
| `good.dates.h` | A staple; palms on the banks | E1 3 and 13 | kept |
| `good.rations.h` | Wages paid in food: wheat for bread, barley for beer, monthly | E5 1.3 | kept |
| `good.rations.h` | Year 29 of Ramesses III, twelfth century BC; 18 days without rations | E5 1.3; ruling | kept as ruled |
| `good.rations.h` | "The earliest stoppage of work on record" | E5 1.3: the earliest recorded collective stoppage | softened to that |
| `good.reeds.h` | Matting "walled the simplest huts and wrapped the dead of ordinary people" | E2 3: one village, "probably"; E8 D1: one city | corrected to those two cases |
| `good.mudbrick.h` | Mud, straw, mould, sun | E5 4.1 (standard) | kept |
| `good.mudbrick.h` | "The whole city of Akhetaten was brick" | E7 4.5 says so, but E7 4.4 gives its temples stone blocks | corrected: "apart from its stone temples" |
| `good.wood.h` | Acacia, tamarisk and palm | E1 10 | kept |
| `good.wood.h` | Long timber "had to be brought by sea" | E1 10 marks the import of long beams unverified; E2 8 and E5 7 record shiploads | softened to what those carry |
| `good.limestone.h` | Ordinary blocks quarried near the building; casing from Tura, about 10 km, by boat | E7 1 and 3.1 | kept |
| `good.granite.h` | From Aswan, over 900 km, by barge | E7 1 and 3.2 | kept; now "the quarries at modern Aswan" |
| `good.granite.h` | Blocks of 25 to 80 tonnes in the Great Pyramid; obelisks of one piece | E7 1 and 4.3 | kept |
| `good.granite.h` | Abu (Elephantine), the island beside the quarries | rulings, synthesis 6 | kept as ruled |
| `good.copper.h` | Mined in the Eastern Desert and Sinai; charcoal; the metal of the pyramid age | E5 4.3 | kept |
| `good.copper.h` | Later prices stated in weights of copper, paid in goods | E5 1.2 and 1.3 | kept |
| `good.pottery.h` | Jars, bowls, bread moulds; the broken bread pots at Giza | E5 4.1 and 2.1 | kept |
| `good.flax.h` | A winter field crop; fibre for linen and rope, seed for oil | E1 13; E5 4.1 (the oil: standard) | kept |
| `good.linen.h` | Grades from coarse to nearly transparent; a means of payment | E5 4.1 (grades: standard) | kept |
| `good.papyrus.h` | Brush and ink; black, red for headings and totals | E6 6.7 (standard) | kept |
| `good.papyrus.h` | "Notes, receipts and school exercises" on potsherds | E5 1.3 has prices, E6 6.7 exercises; receipts are not in the research | corrected: "prices, notes and school exercises" |
| `good.tools.h` | The copper tool kit; no iron tools at the pyramids | E7 3.4; E8 D1 | kept |
| `good.jewellery.h` | Gold with carnelian and turquoise; faience for cheaper pieces | E5 4.1 (standard) | kept |
| `good.cedar.h` | Cedar by sea from Lebanon; Sneferu's forty shiploads; Khufu's ship of cedar | E5 7 and 4.1; E2 8 | kept |
| `good.incense.h` | Resins "burnt before the gods" | E6 5.2 has incense in the daily ritual, not how it was used | softened: "offered to the gods" |
| `good.incense.h` | "The most famous came from Punt" | an unsupported superlative | corrected: Egyptian ships fetched them from Punt (E3 4.2) |
| `good.incense.h` | Where Punt lay is uncertain; most place it in Africa south-east of Egypt | E3 4.2; E5 7 | kept |
| `good.gold.h` | Mined in the Eastern Desert and Nubia by crushing and washing quartz | E5 4.3 (the method: standard) | kept |
| `good.gold.h` | Paid for wars and royal gifts; twice the worth of silver; silver imported | E5 4.3 and 1.2 | kept |

### General notes

| Key | Statement | Research | Done |
|---|---|---|---|
| `note.flood` | Ethiopian summer rains; rise from early June, peak in early September | E1 1 and 6 | kept |
| `note.flood` | The timing was regular, the height was not | E1 6 | kept |
| `note.flood` | The Egyptians held that a god released the flood, and linked good floods to a just king | E1 1; E6 8.3 | kept |
| `note.floodNames` | Pliny's five names; he names no gauge; the game's own scale | E1 6; rulings, synthesis 4 | kept as ruled |
| `note.forecast` | The forecast is the game's own; readings served harvest and tax; the season was regular | E1 7; rulings, synthesis 4 | kept as ruled |
| `note.land` | Banks highest, basins behind, wettest hollows at the desert's foot; villages on the banks | E1 3 | kept |
| `note.homes` | The ladder is the game's; standing came from office and favour | E6 8.1; rulings, synthesis 3 | kept as ruled |
| `note.homes` | Largest houses 20 to 50 times the smallest, by account | E6 6.1 and 8.1 | kept |
| `note.labour` | Egyptians in named gangs, housed, paid and fed; never slaves | E5 2.1 and 2.2; E7 3.5 | kept |
| `note.labour` | A duty owed by almost everyone below official rank | E5 1.4 | kept |
| `note.labour` | "It is thought that many farmers served while their fields lay under water" | E5 2.1; rulings, synthesis 5 | kept as ruled |
| `note.labour` | Some fled the duty and were punished | E5 1.4 | kept |
| `note.value` | No coins until late; value reckoned in grain and metal, paid in goods; a mixed economy | E5 1.1 and 1.2; rulings, synthesis 6 | kept |
| `note.maat` | Truth, justice, right order; a goddess with a feather; the king's duty; an ideal, not a code | E6 2 and 3 (standard) | kept |
| `note.music` | No melody or notation survives | E6 6.6 (standard) | kept |
| `note.music` | Instruments "tomb scenes and finds show" | E6 6.6 names the instruments, not how they are known | softened: "the Egyptians are known to have played" |
| `note.sources.intro` | The listed works "were opened and read" | E5 and E7, gaps: several were read as extracts, abstracts or introductions | softened: "some were read only in part" |

## 3. Names, descriptions and stages

### `src/content/text/core-land.en.ts`

| Key | Statement | Research | Done |
|---|---|---|---|
| `good.rations` | Rations are bread and beer | E5 1.3 and 3 | kept |
| `b.fishery.d` | Fish all year | E1 10 | kept |
| `b.fishery.d` | "Most of all during the flood" | the research is silent; a rule of the game | kept as a rule |
| `b.garden.d` | Vegetables grow close to water | E1 11 | kept |
| `b.pasture.d` | Cattle give oxen for the plough | E1 14 | kept |
| `b.dateGrove.d` | Fruit in the harvest season, two years after planting | the research is silent on both; rules of the game | kept as rules; see section 9 |
| `b.bakery.d` | Bread and beer are the rations of work crews | E5 1.3 | kept |
| `b.well.d` | Wells for homes away from the river | E6 6.1 | kept |
| `b.nilometer.d` | A stepped gauge on the bank | E1 7 | kept |
| `b.nilometer.d` | It forecasts the next flood | the game's own device; the note beside it says so (ruling) | kept |
| `b.shaduf.d` | A water-lifting pole | E1 11 | kept |
| `b.shaduf.d` | It keeps soil damp enough to sow | a rule of the game; `b.shaduf.h` now says so | kept |
| `b.reedCutter.d` | Reeds for huts and papyrus | E2 3; E5 4.1 | kept |
| `b.brickyard.d` | Bricks of river mud | E5 4.1 | kept |
| `b.quarry.d` | Limestone and granite | E7 3.1 | kept |
| `b.potter.d`, `b.weaver.d`, `b.papyrusMaker.d` | Pottery; linen from flax; papyrus for scribes | E5 4.1 | kept |
| `b.coppersmith.d` | Tools of copper and wood | E7 3.4 | kept |
| `b.goldsmith.d` | Jewellery from gold | E5 4.1 | kept |
| `b.market.d` | (the ruling requires: goods for goods, no coins) | rulings, synthesis 6 | corrected: the words were missing |
| `b.dock.d` | River traders call | E5 1.5 and 6 | kept |
| `b.scribes.d`, `b.school.d` | Scribes keep records and use papyrus; a school of scribes | E6 1 and 6.7 | kept |
| `b.court` | "Court of elders" | E6 3: a council of local notables; "elders" is the game's plain word | kept: other files use the name, and the note gives the research's words; see section 8 |
| `b.physician`, `b.guardPost.d` | A physician; a watch over stores and tombs | E6 6.4 and 6.9 | kept |
| `b.expeditionOffice.d` | Expeditions "abroad for copper, gold, cedar and incense" | E5 7; the game's expeditions also fetch stone from inside Egypt | corrected: "for fine stone, copper, gold, cedar and incense" |
| `b.shrine.d`, `b.temple.d` | A house for a god; offerings of bread and beer | E6 5.2 | kept |
| `b.cemetery.d` | A burial ground in the desert | E8 D1 (Amarna); E1 3 marks the general rule unverified | kept as a rule of the game |
| `b.mastaba.d` | A brick tomb "for a great lord" | E7 1: officials built mastabas; "lord" is a word of another age | corrected: "a high official" |
| `b.whiteWalls.d` | "The white-plastered brick walls of the new capital" | E7 4.5: the walls have not been located | softened: brick and plaster are called a guess |
| `b.stepPyramid.d` | A royal tomb of stone in six steps | E7 1 | kept |
| `b.pyramid.d` | A smooth-sided royal tomb of stone | E7 1 | kept |
| `b.sunTemple.d` | A court with an altar and a masonry obelisk | E2 8 | kept |
| `b.greatTemple.d` | "A temple of terraces and columns" | the game's temple has no terraces | corrected: a hall of columns and gateway towers |
| `b.rockTomb.d` | A tomb cut into the cliff | E7 1 | kept |
| `b.obelisks.d` | "Granite needles ... raised before a temple" | E7 4.3 marks "before a pylon" unverified; "needle" is a modern nickname | softened: shafts of one piece, raised at a temple |
| `season.0` to `season.2` | Akhet the flood, Peret the growing season, Shemu the harvest | E1 12; E8 C2 | kept |
| `season.3`, `month.12` | "The five days upon the year" | E1 12: five extra days; ruling 8: the days between the years | corrected |
| `month.0` to `month.11` | Months numbered within their season | E8 C3 | kept |
| `terrain.2` | Black land | E1 3 | kept |
| `log.homelessLeft` | People "have gone down the river" | implies boats; mission 1 has none (rulings, synthesis 7) | corrected: "have moved on" |
| `line.labourAkhet` | In the flood season "farmers are free for other work" | the state of the game, not a claim about history (ruling 5 governs the note) | kept |
| `alert.strike`, `line.adviceStrike`, `line.labourStrike` | Workers stop work when unpaid | E5 1.3; ruled usable | kept |
| `line.canalDry`, `line.canalWet` | A canal is dry until the river fills it | E1 11; rulings, synthesis 3 | kept |

### `src/content/text/core-play.en.ts` and `core-rules.en.ts`

| Key | Statement | Research | Done |
|---|---|---|---|
| `flood.band.12` to `flood.band.16` | Famine, hunger, gladness, freedom from worry, delight | E1 6 | kept |
| `flood.band.low`, `flood.band.high` | The game's own words for floods outside Pliny's scale | none claimed | kept |
| `mission.free.date` | "About 2500 BC" | rulings: a date before 664 BC carries "c." | corrected |
| `mission.free.brief` | Black land on both banks, stone in the desert | E1 3 | kept |
| `req.residenceGrain.*` | The Residence asks towns for grain | E8 C2; E5 1.4 | kept |
| `core-rules.en.ts` (4 lines) | No statement of history | | kept |

### `src/content/text/core-world.en.ts`: discoveries, stages, partners

| Key | Statement | Research | Done |
|---|---|---|---|
| `disc.*` names (16) | Each names a thing the research holds: the nilometer, record-keeping, the wheel, moulds, copper tools, the ox-drawn plough, granaries, masonry, the sledge and wetted track, ramps, plank boats, weights and measures, medicine, the calendar and Sirius, the shaduf, bronze | E1 7, 11, 12, 13; E2 7; E5 1.2, 4.1, 4.3, 5; E6 6.4; E7 3.3 | kept |
| `disc.*.d` (16) | Effects in the game; no statement of history | | kept |
| `stage.mastaba.*` | Pit, chamber, brick tomb, panelled face | E7 1 (niched brick mastabas) | kept |
| `stage.whiteWalls.*` | Footings, brick walls, gateway, white plaster | imagined; `b.whiteWalls.h` and `.d` say so | kept |
| `stage.stepPyramid.shaft` | "Burial shaft" | E2 8 has tunnels and rooms below, no shaft | corrected: "Tunnels and rooms below ground" |
| `stage.stepPyramid.firstMastaba`, `.fourSteps`, `.sixSteps` | First stone tomb, four steps, six steps | E7 1 | kept |
| `stage.stepPyramid.casing` | Fine stone casing | E2 table 10b | kept |
| `stage.pyramid.causeway`, `.chamber` | A causeway; a granite burial chamber | E7 2 and 1 | kept |
| `stage.pyramid.casing` | "Casing and capstone" | the casing: E7 1; no capstone is recorded for Khufu | corrected: "Casing of fine white stone" |
| `stage.sunTemple.platform` | "Brick platform" | unsupported; E7 4.5 marks the podium unverified | softened: "Levelling and foundations" |
| `stage.sunTemple.obelisk` | "Great obelisk" | E2 8: an obelisk of masonry | corrected: "Obelisk of masonry" |
| `stage.sunTemple.court`, `.altar` | Open court; altar | E2 8 | kept |
| `stage.greatTemple.*` | Sanctuary, columned hall, gateway towers | E7 4.1 (standard) | kept; `b.greatTemple.h` now says it is not Hatshepsut's form |
| `stage.rockTomb.*` | Cut, chambered, painted | E3 5.2 | kept |
| `stage.obelisks.bases`, `.hauling`, `.raising` | Bases, hauling, raising | E7 4.3; E3 4.2 | kept |
| `stage.obelisks.gilding` | "Gilded tips" | unsupported: no research document mentions gilding | removed: now "Finishing and dedication" |
| `partner.abu` | "Abu" | rulings, synthesis 6: Abu is Elephantine | corrected: "Abu (Elephantine)" |
| `partner.delta`, `exp.sinai`, `exp.nubia`, `exp.byblos`, `exp.punt` | The Delta; Sinai, Nubia, Byblos and Punt as the ends of expeditions | E5 7 | kept |
| `line.card.debenCost`, `goal.exports`, `log.trade*` | Value in measures of grain | rulings, synthesis 6 | kept |
| `log.strike` | The workers "put down their tools" | E3 5.2 | kept |
| `log.festival` | A festival gladdens the people | E6 5.3 | kept |

## 4. The decision cards (`src/content/cards.ts`, texts in `core-world.en.ts`)

Is the situation one the research attests, and does the card put a modern idea into an ancient mouth?

| Card | Situation | Research | Done |
|---|---|---|---|
| `boundary` | The flood shifts "the boundary stones"; the fields are measured again | E6 4: the flood blurred boundaries and fields were measured every year. Boundary stones appear only in the research's design proposal (E6 8.3) | softened: "blurred the edges of the fields"; new title |
| `copperTrader` | A trader sells "copper from the eastern desert" for grain | E5 1.5: traders served a temple or a great household. E5 7 and the rulings: copper came by the king's expeditions | softened: a trader in the service of a great household; the origin removed |
| `copperTrader.o2` | "Pay from the treasury" | the cost is trade credit; a village with a coppersmith has no treasury | corrected: "Pay from your trade credit" |
| `granaryPests` | "Mice and weevils"; "smoke the bins" | the research names no pest and no remedy | softened: "pests"; "empty the bins, clean them" |
| `feastAsked` | People ask for a feast for the town's god | E6 5.1 and 5.3 | kept |
| `fishRun` | A run of fish | E1 10 (fish in every season); the run is the game's event | kept |
| `fishRun.o3` | "Hold a fish supper" | a modern British phrase | corrected: "Share a meal of fish" |
| `sandstorm` | A storm from the desert | E1 5 (dust storms; unverified there); weather, not history | kept |
| `rebuild` | A house falls; timber and matting to rebuild | E6 6.1 | kept |
| `tombRobbers` | Graves dug into at night; watchmen | E6 5.5; E8 D1 (the records are New Kingdom) | kept |
| `scribeTeacher` | A passing scribe offers to teach | E6 6.7 (learning as an apprentice); the traveller is the game's own | kept; only where a scribes' office stands |
| `neighbours` | "A town downriver ... its elders" ask for grain | E1 8 (rulers boast of feeding other towns); a town and elders do not fit the first village | softened: "a settlement ... its people" |
| `newcomers` | "A boat of families from upriver has landed" | rulings, synthesis 7: no boats in mission 1; the card has no condition | corrected: they arrive on foot |
| `strayCattle` | Cattle trample the gardens | E1 14 | kept |
| all twelve | A strike of workmen | none: no card shows one. The rules stop work when rations fail, as ruled | kept |
| all twelve | Modern ideas (money, wages, votes, rights, police) | none found after the corrections; a test now watches for the words | kept |

## 5. The list of sources (`src/content/sources.ts`)

Twelve of the 42 works, drawn with a fixed random seed, at least one from each of the seven groups, and compared with the "Sources" list of the research document named in the group's comment: author, title and year as cited there, and listed there among the works opened.

| Work in `sources.ts` | Research | Result |
|---|---|---|
| K. W. Butzer, Early Hydraulic Civilization in Egypt (1976) | E1, source 1 (full text) | as cited |
| D. Koutsoyiannis and A. Georgakakos, "Lessons from the long flow records of the Nile" (2006) | E1, source 4 | as cited |
| P. E. McGovern and others, "Ancient Egyptian herbal wines", PNAS 106 (2009) | E2, source 7 | as cited |
| V. Linseele and others, PLoS ONE 9 (2014), abstract | E2, source 5 (abstract) | as cited |
| A. M. Aziz, R. Friedman and T. Attia, Scientific Reports 16 (2026) | E2, source 9 | as cited |
| University College London, Digital Egypt for Universities, "Lahun" | E3, source 33 (opened in the fact-check) | as cited |
| J. Shaw, "Who Built the Pyramids?", Harvard Magazine (July–August 2003) | E5, source 10 | as cited |
| Ancient Egypt Research Associates, "Feeding Pyramid Workers" | E5, source 11 | as cited |
| B. Kemp, "Main City", Amarna Project | E6, source 10 | as cited |
| University of Memphis, Karnak Great Hypostyle Hall Project, "About the Hall" | E7, source 10 | as cited |
| Associated Press, "More Evidence Slaves Didn't Build Pyramids", CBS News (2010) | E7, source 11 | as cited |
| Amarna Project, "South Tombs Cemetery" | E8, source 7 | as cited |

None of the twelve is wrong, so the rest were not checked one by one. Six Wikipedia titles drawn the same way (Shadoof, Semna Despatches, Ramesseum, Great Hypostyle Hall, Merneptah Stele, Battle of Kadesh) are all in the lists of E1, E3 and E7; E7 read several of its articles as introductions only, which is why `note.sources.intro` now says "some were read only in part".

## 6. The notes marked "S" in `history-notes.md`

These rest, wholly or in part, on standard books the researchers cited from memory. The question for each: does the research's own text carry the statement?

| Note | The part that rests on a standard book | Carried by | Done |
|---|---|---|---|
| `b.house.h` | materials, roofs, the three sites | E6 6.1 | kept |
| `b.brickyard.h` | the mould and the straw | E5 4.1 | kept |
| `b.potter.h` | wares, clay, kilns | E5 4.1 | kept |
| `b.weaver.h` | "almost all clothing was linen" | E6 6.2 | kept |
| `b.papyrusMaker.h` | how a sheet was made | E5 4.1 | kept |
| `b.coppersmith.h` | smelted over charcoal | E5 4.3 | kept |
| `b.goldsmith.h` | the jewellery | E5 4.1 | kept |
| `b.scribes.h` | one in a hundred | E6 1; E5 2.4 | kept: called an estimate |
| `b.school.h` | the house of instruction | E6 6.7 | kept |
| `b.court.h` | the council and its cases | E6 3 | kept |
| `b.physician.h` | whom physicians served; medicine and magic | E6 6.4 | kept |
| `b.guardPost.h` | the Medjay | E6 6.9 | kept |
| `b.shrine.h` | religion at home; who entered a temple | E6 5.2 | kept |
| `b.temple.h` | the daily ritual | E6 5.2 | kept |
| `disc.pottersWheel.h` | hand-building, then the wheel; Khnum | E5 4.1; E6 5.1 | kept |
| `disc.brickMoulds.h` | the mould; the sizes | E5 4.1 | kept |
| `disc.plankBoats.h` | shell first, lashed with rope | E5 4.1 | kept |
| `disc.weights.h` | the scales | E6 5.5 | kept |
| `disc.medicine.h` | the papyri | E6 6.4 | kept |
| `good.mudbrick.h` | the making | E5 4.1 | kept (the sentence on Akhetaten was corrected for another reason) |
| `good.copper.h` | smelted with charcoal | E5 4.3 | kept |
| `good.flax.h` | the oil | E5 4.1 | kept |
| `good.linen.h` | the grades | E5 4.1 | kept |
| `good.papyrus.h` | brush and ink; potsherds | E6 6.7; E5 1.3 | softened: "receipts" was not carried |
| `good.jewellery.h` | the whole note | E5 4.1 | kept |
| `good.gold.h` | crushing and washing | E5 4.3 | kept |
| `note.maat` | the meaning | E6 2 and 3 | kept |
| `note.music` | instruments and the lost notation | E6 6.6 | softened: how the instruments are known was not carried |

The research carries all 28. That is the limit of this check: the research itself did not re-read those books, and a specialist should.

## 7. Homes, labour and trade against the rulings

- **Homes.** `houses.ts` holds 5, 7, 9, 12 and 16 people and says the numbers are our own. `note.homes` says the ladder is the game's simplification and that standing came from office and the king's favour. No level has a historical name in my files: the cards show "Home, level 3". Three descriptions still speak of "mud-brick houses", "town houses" and "courtyard houses" (`b.potter.d`, `b.weaver.d`, `b.shrine.d`, `b.physician.d`), names the player sees nowhere else; that is a matter of clear wording, not of history, and is left for whoever owns the wording of the levels.
- **Labour.** `note.labour` has the ruled sentence word for word, the duty as a burden, and "never by slaves". No name or description calls anyone a slave or a lord (a test now fails on either word).
- **Trade.** The word "deben" is in no text (the code keeps the name; the comment in `goods.ts` now explains why). Every value reads "measures of grain". `b.market.d` now says "goods for goods, no coins", as ruled. `partner.abu` reads "Abu (Elephantine)".

## 8. Requests for files I do not own

| File | Key | What is wrong | Corrected sentence |
|---|---|---|---|
| `src/ui/game/text.ts` | `play.tool.canal.d` | "Carries river water inland": ancient canals carried flood water; canals that ran at low river are modern (E1 11; rulings, synthesis 3) | "Carries flood water inland to fields and homes while the river is high. It takes days of work." |
| `src/ui/game/text.ts` | `play.panel.history.d` | "What the history books say": most of the reading was encyclopaedia articles, and the standard books were not re-read (synthesis, section 1) | "What is known about this time, and what is not." |
| `src/ui/game/text.ts` | `play.panel.knowledge.d` | "What the scribes have learnt": missions 1 and 2 are set before writing | "What your people have learnt and can learn." |
| `src/ui/game/text.ts` | `play.hint.water` | "or a canal": a canal gives water only while it carries the flood | "Build a well nearby, or live nearer the river." |
| `src/content/text/ui.en.ts` | `ui.tip.lowFlood` | "the lowest ground behind the bank" reads as the foot of the bank, which is the highest part of the basin; the lowest ground is at the desert's foot (E1 3; rulings, synthesis 1) | "The last flood was low and left fields dry. Keep some fields on the lowest ground of the basin, far from the river, which even a poor flood reaches." |
| `src/content/text/panels.en.ts`, `src/ui/game/text.ts` | `panel.maat.justice.up`, `play.hint.court` | "court of elders": the research has "a council of local notables" (E6 3). Not wrong enough to change alone | if the designer prefers the research's word, "local court" in every file at once, with `b.court` and `need.court` in mine |
| `src/art/buildings/works-temples.ts`, mission 8 | the great temple | drawn and staged as a temple with gateway towers; mission 8 and the rulings speak of Hatshepsut's terraced temple | either draw terraces, or keep the picture and let the mission call it "a great temple" and not hers; `b.greatTemple.h` now says the two differ |
| `src/art/buildings/works-city.ts` | the obelisks | the points are gilded at the last stage; no research document mentions gilding | a ruling: drop the gilding, or accept it as the game's own and say so in `b.obelisks.h` |
| `src/content/monuments.ts` (numbers) | `obelisks.gilding`, `sunTemple.altar` | gold among the materials has no support in the research (I may not change numbers) | for whoever balances: keep as the game's abstraction, or take the gold out |
| `panels.en.ts` | (none) | read in full for history: the labour panel shows the duty as a cost, the trade panel says "no coins: goods are paid for with goods", nothing to correct | |

## 9. What could not be checked

- **Rules that sound like facts.** "Date palms bear fruit in the harvest season, but only two years after planting" and "fish ... most of all during the flood" are rules of the game. The research says nothing on when dates ripen, how soon a palm bears or when fishing was best, so I could neither confirm nor correct them, and my own knowledge is not a source. A specialist should look at both.
- **The standard books.** Section 6 shows that the research carries each statement, not that the statement is true.
- **The other text.** Mission briefings, history cards of missions and tutorial text are parts one and two of this pass.
