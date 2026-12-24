# History notes and sources

24 December 2026. What this package holds, where each note comes from, and what was left out because the research did not support it.

## What is where

| File | Holds |
|---|---|
| `src/content/text/history.en.ts` | 88 history notes and the text of the sources list, merged into the game's text by `src/content/text/index.ts` |
| `src/content/sources.ts` | `SOURCES`: the works the research opened and read, in seven subjects, for the About screen |
| `tests/unit/content/history.test.ts` | Coverage, length and the tell-tale words of the myths |

**Keys.** `b.<id>.h` for the 34 buildings and the 8 great works (42), `disc.<id>.h` for 16 discoveries (none for `basinIrrigation`, which is being removed), `good.<id>.h` for all 21 goods, and nine general notes: `note.flood`, `note.floodNames`, `note.forecast`, `note.land`, `note.homes`, `note.labour`, `note.value`, `note.maat`, `note.music`. The sources list uses `note.sources.intro`, `note.sources.wikipedia` (with `{titles}`) and one heading per subject (`note.sources.river` and so on; `SOURCES[n].title` holds the key).

**Form.** A note is 40 to 420 characters (the longest is 398, the average 254). A building, discovery or good has one to three sentences; a general note has up to five, because the task asked each of them to say several things.

## How the notes were written

1. A fact goes in only if a research document states it. The documents are cited below as E1 to E8 (`docs/research/egypt/01` to `08`).
2. A point a document marks "(unverified)" is left out, or the note says that it is uncertain. Where two documents treat the same point differently, the more cautious one was followed.
3. The wording the designer ruled on is used as ruled (`designer-rulings.md`, from "After the fact-check of the research" to the end): the shaduf, the market, the strike, the labour duty, Pliny's names, the forecast, the obelisk's seven months, Imhotep, White Walls, Abu.
4. Where the game invents or simplifies, the note says so: the forecast, the ferry landing, the town centre, the ladder of homes, the ma'at number, the single ramp, the spoilage rates, the walls of White Walls, the music.
5. No discovery has a date. Three notes say outright that none was found (the potter's wheel, the plough, plank boats).

**Two grades of support.** The research documents separate works they opened from standard books "relied on from memory and not re-read". The table marks each note:

- **O**: rests on a source the research opened and read.
- **S**: rests, wholly or in the part named, on a standard reference the research cites from memory. The research does not mark these points "(unverified)", but nobody re-read the book. The engineer who checks all text against the research should look at these first.
- **R**: the wording follows a designer's ruling.
- **G**: the note says that the thing is the game's own device.

## Where each note comes from

### Buildings

| Key | Document and section | Support |
|---|---|---|
| `b.house.h` | E6 6.1 (materials, roofs, the three sites at the desert edge) | S (Kemp) |
| `b.granary.h` | E5 1.1; E1 8 and 13 (storage); E8 D1 (granaries were brick silos) | O |
| `b.fishery.h` | E2 3 and its verification log (fish bones in the Faiyum); E5 3 (dried fish as pay) | O |
| `b.garden.h` | E1 3 (gardens on the banks) and 11 (buckets on a yoke); E5 1.3 (vegetables sent to the crew) | O |
| `b.pasture.h` | E1 14 (plough, threshing, milk; where herds grazed); E5 2.1 and E7 3.5 (bone at Giza) | O |
| `b.dateGrove.h` | E1 3, 10 and 13 | O |
| `b.huntersCamp.h` | E2 2 and 3 (farming added to foraging); E1 10 (birds, hippopotamus) | O |
| `b.bakery.h` | E5 1.3, 2.1 and 3; E8 D1 (bakeries and royal silos at Giza) | O |
| `b.well.h` | E6 6.1 (Amarna); E3 5.2 (water-carriers, the well half an hour away) | O |
| `b.nilometer.h` | E1 7; rulings, after the synthesis, 4 | O, R, G |
| `b.shaduf.h` | E1 11; rulings, "Missions" (the wording on its date) | O, R |
| `b.reedCutter.h` | E1 3 and 10; E2 3 (huts at el-Omari) and 8 (tiles under the Step Pyramid); E6 5.5 (burial in a mat) | O |
| `b.brickyard.h` | E5 4.1; E7 3.4 and 4.5; E2 7 | S for the mould and straw; O for what was built of brick |
| `b.woodcutter.h` | E1 10 (trees); E2 8 (Sneferu's forty shiploads) | O |
| `b.quarry.h` | E7 3.1; E5 4.2 | O |
| `b.potter.h` | E5 4.1 | S |
| `b.weaver.h` | E6 6.2; E5 1.5 and 4.1; E2 3 (first weaving) | S for "almost all clothing was linen"; O for the rest |
| `b.papyrusMaker.h` | E5 4.1 (how a sheet was made); E5 2.1 (Merer's logbook) | S for the making; O for the logbook |
| `b.coppersmith.h` | E5 4.3 and its verification log; E7 3.1; E3 6.1 (flint beside copper) | O; S for "smelted over charcoal" |
| `b.goldsmith.h` | E5 4.3 (gold); E5 4.1 (jewellery) | O for the mines; S for the jewellery |
| `b.storehouse.h` | E5 1.1 | O |
| `b.market.h` | E5 1.2 and 1.5; rulings, after the synthesis, 6 | O, R |
| `b.dock.h` | E5 1.5 and 6; E7 3.2 (the harbour at Giza) | O |
| `b.ferry.h` | E1 3 (the channel); E5 6 (overland) | O, G |
| `b.townCentre.h` | E1 3; E6 6.1 and its verification log (Lahun) | O, G |
| `b.scribes.h` | E6 4 (the rope) and 1 (one in a hundred); E2 7; rulings, after the synthesis, 7, mission 3 | O for the rope; S for the estimate; R for the first writing |
| `b.school.h` | E6 6.7; E3 2.5; rulings, after the synthesis, 7, mission 7 | S |
| `b.court.h` | E6 3 | S; O for "spoke for themselves, women included" |
| `b.physician.h` | E6 6.4 | S; O for the man let off work |
| `b.guardPost.h` | E3 4.5 (the papyrus of the inspection); E6 6.9 (Medjay) | O for the inspection; S for the Medjay |
| `b.expeditionOffice.h` | E5 7 and its verification log; rulings, after the synthesis, 6 | O, R |
| `b.shrine.h` | E6 5.2 | S |
| `b.temple.h` | E6 5.2; E5 1.1 | S for the daily ritual; O for the grain |
| `b.cemetery.h` | E8 D1 ("everyone was mummified") and D2; E6 5.5 and its verification log | O |
| `b.mastaba.h` | E7 1 and its verification log; E6 5.5 | O |
| `b.whiteWalls.h` | E2 7; E7 4.5; rulings, after the synthesis, 7, mission 3 | R (told as tradition; the city not found) |
| `b.stepPyramid.h` | E7 1 and its verification log; E2 8; rulings, "Missions", 4 | O, R |
| `b.pyramid.h` | E7 1 ("in numbers") and 3.3; rulings, after the fact-check (the rate) | O, R, G. "Half the stone rose less than 30 metres" is the research's own arithmetic |
| `b.sunTemple.h` | E7 4.5; E2 8 (Dynasty 5) | O |
| `b.greatTemple.h` | E3 4.2; E7 4.2 | O |
| `b.rockTomb.h` | E7 1 (New Kingdom); E3 5.2 and 4.5 | O |
| `b.obelisks.h` | E3 4.2; E7 3.1 and 4.3; rulings, after the fact-check | O, R |

### Discoveries

| Key | Document and section | Support |
|---|---|---|
| `disc.nilometer.h` | E2 7 (the annals stone); E1 7 | O |
| `disc.recordKeeping.h` | E2 7 and table 10a; E5 1.1 and 1.4; rulings, after the synthesis, 7, mission 3 | O, R |
| `disc.pottersWheel.h` | E5 4.1; E2 10 (no date found); E6 5.1 (Khnum) | S |
| `disc.brickMoulds.h` | E5 4.1 | S |
| `disc.copperTools.h` | E2 3 (adzes at Maadi); E7 3.1 and 3.4; E3 6.1 | O |
| `disc.oxPlough.h` | E1 13 (methods); E2, gaps (no date) | O |
| `disc.granaryDesign.h` | Rulings, after the synthesis, 7, mission 1 (storage pits); E8 D1; E1 13 and gaps (no figure for spoilage) | O, R, G |
| `disc.stoneMasonry.h` | E2 7 and 8 | O |
| `disc.sledge.h` | E5 5 | O. E7 3.2 marks the study of wet sand unverified; E5 cites an opened page for it, and the note says only "a modern study found" |
| `disc.ramps.h` | E7 3.3; E5 5 | O |
| `disc.plankBoats.h` | E2 table 10b (boats in paintings); E5 4.1 (hulls; the ship of Khufu) | O; S for "shell first, lashed with rope" |
| `disc.weights.h` | E5 1.2 and 1.3; E6 5.5 (the wrongs denied) | O; S for the scales |
| `disc.medicine.h` | E6 6.4 | S |
| `disc.starCalendar.h` | E1 12 | O |
| `disc.shaduf.h` | E1 11; rulings, "Missions" | O, R |
| `disc.bronze.h` | E5 4.3 and its verification log | O |

### Goods

| Key | Document and section | Support |
|---|---|---|
| `good.grain.h` | E1 6 (timing), 12 and 13; E5 1.3 | O |
| `good.fish.h` | E1 10; E5 3 | O |
| `good.vegetables.h` | E5 1.3; E1 3 and 11 | O |
| `good.meat.h` | E1 14; E2 3 | O, G |
| `good.dates.h` | E1 3, 10 and 13 | O |
| `good.rations.h` | E5 1.3 and its verification log; rulings, after the fact-check (how the strike is dated) | O, R |
| `good.reeds.h` | E1 10; E2 3; E6 5.5 | O |
| `good.mudbrick.h` | E5 4.1; E7 4.5 | S for the making; O for Akhetaten |
| `good.wood.h` | E1 10; E2 8 | O |
| `good.limestone.h` | E7 1 ("in numbers") and 3.1 | O |
| `good.granite.h` | E7 1 and 3.2; rulings, after the synthesis, 6 (Abu) | O, R |
| `good.copper.h` | E5 4.3 and 1.3 | O; S for "smelted with charcoal" |
| `good.pottery.h` | E5 2.1 and 4.1 | O |
| `good.flax.h` | E1 13; E5 4.1 | O; S for the oil |
| `good.linen.h` | E5 4.1; E6 6.2 | O for payment; S for the grades |
| `good.papyrus.h` | E5 4.1; E6 6.7 (inks); E8 D1 (potsherds) | S |
| `good.tools.h` | E7 3.4; E5 5; E8 D1 (iron) | O |
| `good.jewellery.h` | E5 4.1 | S |
| `good.cedar.h` | E2 8 and table 10b; E5 4.1 (the ship of Khufu) | O |
| `good.incense.h` | E3 4.2; E5 7 | O |
| `good.gold.h` | E5 1.2 and 4.3 | O; S for "crushing and washing" |

### General notes

| Key | Document and section | Support |
|---|---|---|
| `note.flood` | E1 1 (why the flood comes; what the Egyptians held) and 6 (timing); E6 8.3 (a just king and good floods); synthesis, requirement 15 | O |
| `note.floodNames` | E1 6 ("The ideal flood") and its verification log; rulings, after the synthesis, 4 | O, R, G |
| `note.forecast` | E1 7; rulings, after the synthesis, 4 | O, R, G |
| `note.land` | E1 3; rulings, after the synthesis, 1 | O |
| `note.homes` | E6 1, 6.1 and 8.1; rulings, after the synthesis, 3 | O, R, G |
| `note.labour` | E5 1.4, 2.1 and 2.2; E7 3.5; rulings, after the synthesis, 5 | O, R |
| `note.value` | E5 1.1 and 1.2; rulings, after the synthesis, 6 | O, R, G |
| `note.maat` | E6 2, 3 and 8.3 | S for the meaning; G for the number |
| `note.music` | E6 6.6; `audio.md` (what the music is, and the credit it asks for) | S, G |

## Left out, because the research did not support it

| Point | Why |
|---|---|
| The names of the vegetables (onions, garlic, leeks, lettuce, lentils, beans) | E1 13 marks the garden list unverified; E5 3 and E6 6.3 give it from memory. The notes say "vegetables" |
| Papyrus made into boats, rope and mats; papyrus skiffs on the river | E1 10: unverified. The reed notes use matting, which three opened sources show |
| That Egypt's own timber is short and crooked; the sycomore fig | E1 10: unverified. The notes name the trees Butzer lists and the timber fetched from abroad |
| That cemeteries lay on the low desert, as a general rule | E1 3: unverified. The cemetery note rests on Amarna alone |
| Officials' mastabas at Saqqara; governors' rock tombs in the provinces | E2 7 and 8: unverified |
| The vaulted store rooms at the Ramesseum and how many families they could feed | E7 4.2: unverified; E3 5.3 gives the estimate from a book not re-read |
| A wage figure (5.5 sacks a month; so many loaves and jugs a day) | The first rests on books not re-read, the second is marked unverified (E5 1.3 and 3) |
| Bricks made in a day; the load of a stone boat; a barge rate | Unverified or not found (E5 4.1, E5 2.1, E7 gaps) |
| The meat figures for the Giza town | Ruled out; the sources disagree (E7 3.5) |
| The size of the Great Pyramid's workforce | Estimates run from 10,000 to about 40,000 (E7 1). `note.labour` gives no figure |
| Who ordered the obelisk left in the quarry at Aswan, and its weight | The attribution is not an inscribed fact (E3 4.2, E7 3.1). The note mentions the obelisk without a name |
| How an obelisk was raised (the sand pit) | E7 4.3: unverified. The note says no Egyptian record explains it |
| Wet wooden wedges for splitting stone | E7 3.1: not to be shown as fact |
| First dates for the potter's wheel, the plough, plank boats and the sail; a year for the shaduf | Not found (E2 10 and gaps); ruled out for the shaduf |
| The pulley | Disputed (E5 5 and its verification log). No note mentions lifting gear |
| The name of the flood god | E1 1 marks "the flood itself was the god Hapy" unverified. `note.flood` says "a god released the flood" (E1 1, on an opened source, names Khnum) |
| Where Pliny's gauge stood | "Usually taken to be at Memphis" is unverified (E1 6). The note says he does not say |
| A year BC for the strike of the tomb-builders | Three dates in the documents; ruled: "year 29 of Ramesses III, in the twelfth century BC" |
| Exact years for the terraced temple | Ruled out. The note says "more than ten years in building" (regnal years 7 to 20 in E3 4.2) |
| How grain was threshed and winnowed in detail; seed trodden in by flocks | E1 13: unverified. The pasture note uses only "plough, threshing, milk" from the table in E1 14 |
| The oval court and the falcon god at Nekhen; the dam at Sadd el-Kafara; talatat blocks; the expedition of 3,000 men | Not needed for any building, and all restricted by the rulings |

## From the sources list

`SOURCES` takes only works that a research document lists under "Sources" as opened and read, as short citations without links. Works read only as an abstract say so. Left out:

- every "standard reference (not re-read)", which is most of the scholarly books; the introduction to the list tells the player so;
- pages seen only as search extracts (E1 source 7; E3 sources 35 to 40) and the one marked "not opened" (E7 source 12);
- works on times after the New Kingdom (all of E4; the lighthouse and library of Alexandria, Naukratis, the decree of Nectanebo, Jebel Barkal);
- works on museum practice, ancient DNA, the "curse" and art licences (E6 sources 14 to 19; E8 sources 19 and 24), which shaped how the game is made but not its history.

A work used by several documents appears once, under the first subject. There are 42 works and 109 Wikipedia articles. That so much rests on an encyclopaedia is the research's own stated limit (synthesis, section 1), and the introduction says it plainly.

## For other engineers

- **About screen** (`src/ui/menus/About.tsx` is a stand-in): show `tr(SOURCES_INTRO_KEY)`, then for each group `tr(group.title)`, each of `group.works` as written, and `tr(SOURCES_WIKIPEDIA_KEY, { titles: group.wikipedia.join('; ') })`. The same screen can show `note.music` as the credit the audio notes ask for.
- **Cards:** a building's card shows `b.<id>.h`, a discovery's `disc.<id>.h`, a good's `good.<id>.h`. The rulings ask for `note.floodNames` on the calendar panel and `note.forecast` on the nilometer's card (`b.nilometer.h` already ends with that sentence).
- **Seen in files I do not own, not changed:**
  - `b.sunTemple.d` ("An open court and a squat obelisk") rests on a line E7 4.5 marks unverified. The opened source (E2 8) gives an altar and a masonry obelisk on a pedestal, 35 to 50 m high in all. "A court with an altar and an obelisk of masonry" would be safe.
  - `src/content/houses.ts` still holds 4, 6, 9, 12 and 15 people; the ruling is 5, 7, 9, 12 and 16. `note.homes` gives no numbers, so it is right either way.
  - `basinIrrigation` was still in `src/content/discoveries.ts` and `src/core/types.ts` when this was written. The test leaves it out by name and passes whether or not it is there.
- **When the missions are written:** the notes use "the king" throughout, "c." before every year BC, and the Egyptian place names with the familiar one in brackets on first use in a note: Waset (Thebes), Akhetaten (Amarna), Abu (Elephantine).
