# History notes and sources

28 December 2026. What the history notes are, which works carry each of them, and what was left out and why. First written on 24 December; written anew after the older research had been read a second time and 109 of the game's sentences had been corrected, and brought up to date after a fresh reader had gone through the corrected texts (`history-check-second-reading.md` lists every change).

## What is where

| File | Holds |
|---|---|
| `src/content/text/history.en.ts` | 88 history notes, and the headings and the introduction of the list of sources |
| `src/content/text/missions-a.en.ts`, `missions-b.en.ts`, `missions-c.en.ts`, `early-crafts.en.ts` | 13 notes that a mission has of its own: the things of the first farmers, the first breweries, the turning stand before the potter's wheel, Amun's temple |
| `src/content/works.ts` | `WORKS`: 198 works, each written out once, by subject and author |
| `src/content/note-works.ts` | `NOTE_WORKS`: for each of the 101 notes the works it rests on |
| `src/content/missions/sources.ts` | `MISSION_SOURCES`: the works behind each mission's card, texts and rules; a comment says which work carries what |
| `src/content/life-notes.ts` | The works, with pages, behind the notes on beasts and birds |
| `src/content/sources.ts` | `SOURCES`: all of these works in eight groups, for the About screen |
| `tests/unit/content/history.test.ts`, `accuracy.test.ts`, `read-as.test.ts` | Coverage, length, the wordings that were ruled on, the tell-tale words of the myths, no work that anybody can edit |
| `tests/unit/ui/history-card.test.ts` | The card lists each work once, and every note has a heading |

**Keys.** `b.<id>.h` for 42 buildings and great works, `disc.<id>.h` for 16 discoveries, `good.<id>.h` for all 21 goods, `note.<subject>` for nine general notes. A mission that says something else about a thing has the key `mission.<id>.as.<key>`. A mission's history card must name its own key and not the common one, because the card is also read in the briefing, before the mission's words are switched on (a test asks for it).

**Form.** A note is 40 to 420 characters. A building, discovery or good has one to three sentences, a general note up to five. No discovery has a date in its note; "c." stands before every year BC before 664.

## How a note is written

1. **Every statement rests on a work that was opened.** Not on a page that anybody can edit, a blog, a travel page or memory. The works stand in `NOTE_WORKS`, and the player sees them under the card.
2. **What nobody knows is said, or left out.** Where opened works disagree, the note gives both or keeps to what they share.
3. **Where the game invents or simplifies, the note says so:** the forecast, the ferry landing, the town centre, the ladder of homes, the number of ma'at, the single ramp, the spoilage of grain, the walls of White Walls, the grove of palms in an early town, the shaduf that keeps a field damp, the music.
4. **What was ruled stays as ruled** (`designer-rulings.md`, whose last section on history says what the second reading changed).
5. **Whoever changes a note** changes its works in `note-works.ts` and its row below in the same step.

## Where each note comes from

"E1" to "E8" are the documents `docs/research/egypt/01` to `08` as corrected on 27 December 2026, with their sections; a file name is one of the checked evidence sheets in `docs/research/visual/` or `docs/research/life/`. Pages stand here where the reading noted them; for the rest the document or sheet named has them. "No. 5" is a row of `history-check-second-reading.md`.

### Buildings

| Key | In the research | The works that carry it |
|---|---|---|
| `b.house.h` | E6 6.1; homes-food.md. No. 70 | Kamel 2015; Moeller 2016, chapter 4; Kemp, Amarna Project; Hartwig 2022 |
| `b.granary.h` | E5 1.1; homes-food.md. No. 10 | Bardoňová 2019, pp. 53–64 (bins, rows, clay models; square rooms in the great houses of the Middle Kingdom); the tomb of Mereruka 1938; Haring 2009 and Katary 2011 (tax, rent, rations) |
| `b.fishery.h` | E2 3; homes-food.md. No. 20 | Linseele and others 2014, table 6; Van Neer 1994 (spawning in the shallows); Vymazalová 2016 (fish as pay) |
| `b.garden.h` | E1 3 and 11; homes-food.md | Butzer 1976; Malleson 2026, p. 6; Vymazalová 2016 |
| `b.pasture.h` | E1 14; E7 3.5 | Ancient Egypt Research Associates, "Feeding Pyramid Workers"; Shurkin 2013; Butzer 1976. "By their own reckoning" stands because the two reckonings disagree |
| `b.dateGrove.h` | E1 10 and 13; homes-food.md. No. 18 | Flowers and others 2019; Zaid 2002 (years to the first dates). The rule on two years is the game's own |
| `b.huntersCamp.h` | E2 2 and 3; animals-wild.md | Linseele and others 2014; Guyot and others 2022; Teeter 2011, pp. 77 and 154 (the hunt as a show of power) |
| `b.bakery.h` | E5 2.1; E8 D1; homes-food.md | Shaw 2003; Murray and Lehner 2011 (the bread pots); Ancient Egypt Research Associates |
| `b.well.h` | E6 6.1; E3 5.2; crafts-goods.md. No. 1 | Driaux 2016 and 2026; Kemp, Amarna Project |
| `b.nilometer.h` | E1 7; crafts-goods.md. No. 2 | Borchardt 1906, pp. 13–14; Neale 2024, pp. 119–137; Metropolitan Museum 1999, p. 348 |
| `b.shaduf.h` | E1 11; crafts-goods.md | Malleson 2026, p. 6; Butzer 1976, pp. 46, 82 and 108 |
| `b.reedCutter.h` | E2 3 and 8; E6 5.5 | Hayes 1965; Amarna Cemetery Project; Metropolitan Museum 1999 |
| `b.brickyard.h` | E5 4.1; E7 4.5; engineering.md | Emery, "Mud-Brick" and "Mud-Brick Architecture", both 2011 |
| `b.woodcutter.h` | E1 10; E2 8; land-plants.md | Butzer 1976; Lucas 1948; Breasted 1906, I §§ 146–148 (the forty ships) |
| `b.quarry.h` | E7 3.1; crafts-goods.md. No. 5 | Harrell and Storemyr 2009; Bloxam 2010, pp. 2–7 (fire on p. 4); Engelbach 1922, pp. 12–13 (dolerite is tough) and 1923; Lightbody 2016 |
| `b.potter.h` | E5 4.1; crafts-goods.md. No. 6 | Nicholson 2009 and 2010; Knoblauch 2026, p. 250 (one kiln of the Middle Kingdom in Nubia, its ash judged by eye: mainly grass); the first kiln pictured: the tomb of Ti, c. 2450 BC, plates LXVI and LXXI (crafts-goods.md, "When") |
| `b.weaver.h` | E6 6.2; E5 1.5 and 4.1; crafts-goods.md | Ling Roth 1913; Hayes 1965 (first signs of weaving); Haring 2009 |
| `b.papyrusMaker.h` | E5 4.1 and 2.1; crafts-goods.md | Leach 2009, pp. 2–3; Tallet 2017 |
| `b.coppersmith.h` | E5 4.3; crafts-goods.md. No. 7 | Davey and Hayes 2023, pp. 11–28 (the lidded crucible with the fire inside, 12 by 9 cm; pp. 22 and 25); Lucas 1948, p. 253 |
| `b.goldsmith.h` | E5 4.1 and 4.3; crafts-goods.md | Klemm and others 2001; Harrell 2012, pp. 4–13; Lucas 1948 |
| `b.storehouse.h` | E5 1.1; town-boats.md. No. 66 | Eyre 1999, p. 46; Haring 2009; Katary 2011 |
| `b.market.h` | E5 1.2 and 1.5; town-boats.md. No. 69 | Bárta, "Fetekti"; Haring 2009. That an earlier market is a guess is said in the note |
| `b.dock.h` | E5 1.5 and 6; town-boats.md | Tallet 2017; Vinson 2013; Haring 2009, p. 10 (the word for "riverbank" and "marketplace", known from the New Kingdom only); Eyre 1999, p. 33 |
| `b.ferry.h` | E1 3; land-plants.md. No. 74 | Butzer 1976, p. 16 (800 to 1,000 m on average); Willcocks 1889, p. 18 (at flood, with places from 450 to 2,000); Köpp-Junk 2013; Harrell and Storemyr 2009. At the lowest water the stream is only about 410 m wide (land-plants.md); near Cairo an excavator reckons with 500 m (town-boats.md) |
| `b.townCentre.h` | E6 6.1; town-plans.md. No. 108 | Moeller 2017, pp. 188–190; Butzer 1976 |
| `b.scribes.h` | E6 1 and 4; town-boats.md. No. 68 | Peet 1923, p. 32 (the rope); Zinn 2013 and Lazaridis 2010, p. 6 (one to five in a hundred); Teeter 2011 |
| `b.school.h` | E6 6.7; town-boats.md. No. 45 | Zinn 2013; Lazaridis 2010; Erman 1927, pp. 67–72 (the mocked trades); Archaeology Magazine, 7 April 2025 (the rooms beside the Ramesseum) |
| `b.court.h` | E6 3; town-boats.md | Lippert 2012, pp. 1–7; Eyre 1980; Johnson 2002 |
| `b.physician.h` | E6 6.4; town-boats.md. No. 47 | Breasted 1906, I §§ 237–240; Gardiner, Peet and Černý 1955, nos 85 and 122 (both of the Middle Kingdom, so the note says so); Ritner 1993; Gräßler 2016 |
| `b.guardPost.h` | E3 4.5; E6 6.9; town-boats.md. No. 14 | Breasted 1906, IV § 521; Peet 1930; Teeter and Johnson 2009, p. 46 (the Medjay) |
| `b.expeditionOffice.h` | E5 7; town-boats.md. No. 13 | Breasted 1906, IV §§ 461–468; Köpp-Junk 2013 |
| `b.shrine.h` | E6 5.2; religion-works.md | Pinch and Waraksa 2009; Stadler 2008 |
| `b.temple.h` | E6 5.2; E5 1.1; religion-works.md. No. 67 | "The Daily Ritual", Digital Karnak; Haring 2009 |
| `b.cemetery.h` | E6 5.5; E8 D1 | Amarna Project, "South Tombs Cemetery" (381 graves, 40 coffins) |
| `b.mastaba.h` | E7 1; religion-works.md | Emery, "Mud-Brick Architecture", 2011; Metropolitan Museum 1999 |
| `b.whiteWalls.h` | E2 7; religion-works.md. No. 43 | Köhler in Teeter 2011, p. 125; Herodotus 2.99 (the tradition) |
| `b.stepPyramid.h` | E7 1; E2 8; religion-works.md. No. 44 | Metropolitan Museum 1999 (stages; later Egypt honoured Imhotep as a sage and healer, and that he built this pyramid is the modern conclusion from the statue base); Wilkinson 2014; Landreau and others 2024 and Sullivan 2020 for measures; the Egyptian ministry |
| `b.pyramid.h` | E7 1 and 3.3; engineering.md. No. 85 | Dash 2015; Petrie 1883; for the years Müller-Römer 2008, p. 140, Edwards 2003, p. 354, Tallet 2017, p. 160, the Egyptian ministry, Associated Press 2010. "Half the stone rose less than 30 metres" is the research's own sum |
| `b.sunTemple.h` | E2 8; E7 4.5; religion-works.md | Bárta 2017; Nuzzolo and others 2018 and 2020; Metropolitan Museum 1999 |
| `b.greatTemple.h` | E3 4.2; E7 4.2; religion-works.md. No. 11 | Sullivan 2010; the Egyptian ministry, "Karnak" |
| `b.rockTomb.h` | E3 4.5 and 5.2; religion-works.md. No. 56 | Hayes 1953; Hayes 1959, pp. 48 and 76; Peet 1930 |
| `b.obelisks.h` | E3 4.2; E7 4.3; religion-works.md. Nos 71 and 110 | Breasted 1906, II §§ 304–321; Galán and others 2014, p. 203; Sullivan 2010, p. 6; Digital Karnak; Engelbach 1923 |

### Discoveries

| Key | In the research | The works that carry it |
|---|---|---|
| `disc.nilometer.h` | E2 7; E1 7. No. 3 | Breasted 1906, I (the annals); Neale 2024, pp. 119–137; Strabo 17.1.48 (the governors fix the revenue by the gauge) |
| `disc.recordKeeping.h` | E2 7; E5 1.1 and 1.4 | Teeter 2011; Tallet 2017; Katary 2011, pp. 4–5; Emery 1961 |
| `disc.pottersWheel.h` | E5 4.1; crafts-goods.md. No. 16 | Doherty 2021, pp. 300–301 (the small pots of Sneferu's pyramid at Meidum); Nicholson 2009; Wodzińska 2009–2010; Breasted 1906, II § 202 (Khnum) |
| `disc.brickMoulds.h` | E5 4.1; engineering.md. No. 17 | Emery, "Mud-Brick", 2011; Griffith 1898, p. 59 (both sizes of brick; read on the picture of the page, because the printed fractions are blurred: the pyramid's brick is 16⅝ by 8⅜ by 5⅛ inches) |
| `disc.copperTools.h` | E2 3; E7 3.4. No. 78 | Midant-Reynes 2014; Hayes 1965; Lucas 1948 |
| `disc.oxPlough.h` | E1 13; people-animals.md. No. 59 | Emery 1961; Metropolitan Museum 1999, p. 203; Butzer 1976, p. 89 |
| `disc.granaryDesign.h` | E1 13; homes-food.md. No. 57 | Wendrich and Holdaway 2017; Bardoňová 2019 |
| `disc.stoneMasonry.h` | E2 7 and 8; religion-works.md | Metropolitan Museum 1999; Wilkinson 2014; the Egyptian ministry |
| `disc.sledge.h` | E5 5; people-animals.md. Nos 15 and 96 | Delvaux 2018 (168 men); Monnier 2020, pp. 68–69 (172 men; the ground is not shown); Fall and others 2014, pp. 1 and 4 (almost half the pull, on sand) |
| `disc.ramps.h` | E7 3.3; engineering.md | Harrell and Storemyr 2009; University of Liverpool 2018; Edwards 2003; Müller-Römer 2008 |
| `disc.plankBoats.h` | E5 4.1; town-boats.md. No. 58 | Ward 2010; Vanhulle 2023, pp. 4–6 (fourteen graves shaped like boats, one of them partly opened); Metropolitan Museum 1999, pp. 155 and 215 |
| `disc.weights.h` | E5 1.2 and 1.3; E6 5.5 | The Deir el-Medina Database, O. DeM 73, reverse (the coffin); Haring 2009; the Fitzwilliam Museum, "Spell 125" |
| `disc.medicine.h` | E6 6.4 | Breasted 1930, pp. 33–46; Ritner 1993 |
| `disc.starCalendar.h` | E1 12; day-and-year.md | Parker 1950, §§ 22–23; Breasted 1906, I §§ 40–41 and 83 |
| `disc.shaduf.h` | E1 11 | Malleson 2026, p. 6; Butzer 1976, pp. 46, 82 and 108; Yannopoulos and others 2015 (the older picture) |
| `disc.bronze.h` | E5 4.3; crafts-goods.md. Nos 8 and 93 | Davey and Hayes 2023; Lucas 1948; Powell and others 2022 |

### Goods

| Key | In the research | The works that carry it |
|---|---|---|
| `good.grain.h` | E1 6, 12 and 13; work-steps.md; land-plants.md (when it is ripe) | Malleson 2026; Willcocks 1889 |
| `good.fish.h` | E1 10; E5 3; small-life.md | Butzer 1976; Linseele and others 2014; Vymazalová 2016 |
| `good.vegetables.h` | E5 1.3; E1 3 and 11 | Vymazalová 2016; Butzer 1976 |
| `good.meat.h` | E1 14; animals-kept.md. No. 19 | Linseele and others 2014; Bailleul-LeSuer 2012, pp. 25–29 |
| `good.dates.h` | E1 10 and 13; homes-food.md. No. 18 | Flowers and others 2019; Butzer 1976 |
| `good.rations.h` | E5 1.3 | Vymazalová 2016; Museo Egizio, the strike papyrus; Grandet 2014; Eyre 1980 |
| `good.reeds.h` | E1 10; E2 3; E6 5.5 | Butzer 1976; Hayes 1965; Amarna Cemetery Project |
| `good.mudbrick.h` | E5 4.1; E7 4.5 | Emery, "Mud-Brick", 2011; Kemp, Amarna Project |
| `good.wood.h` | E1 10; E2 8; land-plants.md | Butzer 1976; Lucas 1948; Breasted 1906, I §§ 146–148 |
| `good.limestone.h` | E7 1 and 3.1. No. 83 | Harrell and Storemyr 2009; Tallet 2017; Ancient Egypt Research Associates, "The Great Pyramid Quarry" |
| `good.granite.h` | E7 1 and 3.2. No. 84 | Petrie 1883, p. 212; Metropolitan Museum 1999, p. 221; Harrell and Storemyr 2009 |
| `good.copper.h` | E5 4.3 and 1.3; crafts-goods.md. No. 9 | Davey and Hayes 2023; Lucas 1948; Haring 2009 |
| `good.pottery.h` | E5 2.1 and 4.1 | Nicholson 2009; Murray and Lehner 2011 |
| `good.flax.h` | E1 13; E5 4.1; land-plants.md (when it is pulled) | Butzer 1976; Foaden 1904 (when it is pulled); Ling Roth 1913; Lucas 1948 (the oil) |
| `good.linen.h` | E5 4.1; E6 6.2 | Ling Roth 1913; Haring 2009 |
| `good.papyrus.h` | E5 4.1; E6 6.7; scribes-desk.md | Leach 2009, pp. 2–3; Vymazalová 2005 (black and red); Woods 2010 |
| `good.tools.h` | E7 3.4; E5 5 | Lucas 1948; Davey and Hayes 2023 |
| `good.jewellery.h` | E5 4.1 | Harrell 2012, pp. 4–13; Lucas 1948; Nicholson 2009, p. 7 (faience) |
| `good.cedar.h` | E2 8; E5 4.1; E7 3.2 | Breasted 1906, I §§ 146–148; Ward 2010; Metropolitan Museum 1999, p. 215 |
| `good.incense.h` | E3 4.2; E5 7 | Vinson 2009; Dominy and others 2020; Breasted 1906, II |
| `good.gold.h` | E5 1.2 and 4.3 | Klemm and others 2001; Haring 2009 |

### General notes

| Key | In the research | The works that carry it |
|---|---|---|
| `note.flood` | E1 1 and 6; land-plants.md; nature-in-numbers.md. No. 61 | Willcocks 1889, p. 10 (highest at Aswan about 5 September, in the north about the 11th); Foaden and Fletcher 1908; Malleson 2026, p. 6; Lyons 1906 |
| `note.floodNames` | E1 6 | Pliny, *Natural History* 5.57–58, in Latin and in English |
| `note.forecast` | E1 7. No. 4 | Neale 2024, pp. 119–137; Borchardt 1906 |
| `note.land` | E1 3; land-plants.md | Butzer 1976; Willcocks 1889 |
| `note.homes` | E6 1 and 6.1; town-plans.md; ranks.md. No. 72 | Doyen 2010 (about 40 times the ground) |
| `note.labour` | E5 1.4, 2.1 and 2.2; E7 3.5; who-they-were.md. Nos 94 and 95 | Loprieno 2012; Roth 1991, p. 132, note 42; Breasted 1906, II §§ 756–759; the Egyptian ministry, "Workers' Town and Cemetery" |
| `note.value` | E5 1.1 and 1.2 | Haring 2009; Katary 2011; Eyre 1999, p. 46 |
| `note.maat` | E6 2, 3 and 8.3 | Teeter 1997, pp. 1–3; Erman 1927, pp. 72–83 (the advice of two kings to their sons) |
| `note.music` | E6 6.6; `audio.md` | Emerit 2013; Teeter and Johnson 2009, p. 32 |

### Notes that a mission has of its own

| Key | In the research | The works that carry it |
|---|---|---|
| `mission.m1.as.b.house.h` | homes-food.md. No. 38 | Guyot and others 2022 |
| `mission.m1.as.b.townCentre.h` | town-boats.md; town-plans.md. No. 65 | Hayes 1965; Holdaway and Wendrich 2017; Guyot and others 2022 |
| `mission.m1.as.b.granary.h` | E2 3; homes-food.md. No. 35 | Wendrich and Holdaway 2017 (67 and 109 pits); Hayes 1965 |
| `mission.m1.as.b.fishery.h` | homes-food.md. No. 21 | Hayes 1965, p. 107 (the clay boat); Teeter 2011, pp. 45–47; Van Neer 1994; Linseele and others 2014; Guyot and others 2022 |
| `mission.m1.as.b.pasture.h` | E2 3; animals-kept.md | Linseele and others 2014; Hayes 1965 |
| `mission.m1.as.good.mudbrick.h` | E2 3. Nos 62 and 64 | Teeter 2011, pp. 45–47; Hayes 1965, pp. 104–107 |
| `mission.m2.as.b.bakery.h`, `mission.m3.as.b.bakery.h` | homes-food.md; E2 5 | Hierakonpolis Expedition, HK24 and HK11C; Teeter 2011; Peet and Loat 1913; Harvard Gazette 2021 (Abydos: long buildings with about forty vats each, more than 5,917 US gallons at a time, about 22,400 litres) |
| `mission.m2.as.b.granary.h` | homes-food.md, granary, "When" (m2) | Bardoňová 2019, p. 49 (built round pits c. 3800–3500 BC); Souliman (clay models); Teeter 2011, pp. 33–44 (silos near the breweries of Nekhen). That no row and no yard is known is said in the note |
| `mission.m2.as.b.storehouse.h` | town-boats.md, storehouse, "When" (m2) | Moeller 2016, chapter 4 (pits lined with mud, sunk jars, bins; no store of brick); Brunton and Caton-Thompson 1928 (the bin with its slab, somewhat older). The fence and the yard are a guess, and the note says so |
| `mission.m2.as.disc.pottersWheel.h`, and the same in m3 and m4; m5 has a note of its own | crafts-goods.md. No. 16 | Nicholson 2009, p. 5; Wodzińska 2009–2010 (a turning device without an axle in the middle); Doherty 2021, pp. 300–301 (when the wheel came, and what was still made by hand) |
| `mission.m8.as.b.greatTemple.h` | E3 4.2; religion-works.md. Nos 12 and 112 | Sullivan 2010; Digital Karnak; the Egyptian ministry; University of Memphis |

## Works that were opened for the notes themselves

Five points had rested on books recalled from memory, or on a page of an encyclopaedia that quotes no source, and no document or sheet settled them. Six more came up when a fresh reader compared the texts with the works. The works below were opened for them on 27 and 28 December 2026.

| Point | Work, and what it says |
|---|---|
| What ma'at was, and whose duty | E. Teeter, *The Presentation of Maat* (Chicago 1997), pp. 1–3: truth, justice, right order; the king upholds it, the goddess wears a feather. https://isac-assets.s3.amazonaws.com/isac-publications/saoc57.pdf |
| The work that upholding it meant | "The Instruction of King Amenemhet" and "The Instruction for King Merikere" in A. Erman, *The Literature of the Ancient Egyptians* (London 1927), pp. 72–74 and 75–83. https://archive.org/details/in.ernet.dli.2015.532519. It is advice, so the note calls it that. Whether Egypt had written laws beside it is discussed by T. Logan in *Essays for the Library of Seshat* (Chicago 2017), pp. 82–105, who thinks it did; the note therefore does not say that ma'at was "not a code of law" |
| How a price was paid without coins | The Deir el-Medina Database (Leiden University), ostracon O. DeM 73, reverse: a coffin paid for with copper, a pig, goats and wood. https://dmd.wepwawet.nl |
| How a medical text is ordered | J. H. Breasted, *The Edwin Smith Surgical Papyrus* I (Chicago 1930), pp. 33–46: from the head downward; examination, diagnosis, verdict |
| How far a crown or temple ran the economy | B. Haring, "Economy", *UCLA Encyclopedia of Egyptology* (2009), with C. J. Eyre, "The Village Economy in Pharaonic Egypt" (1999), p. 46 |
| Whether the flood gauge set the tax | Strabo, *Geography* 17.1.48, in the translation of Hamilton and Falconer: the gauge at Elephantine "is of use also to the governors, who fix the revenue". That is Roman Egypt; for the kings it stays unproven (Neale 2024). https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.01.0239:book=17:chapter=1:section=48 |
| When the potter's wheel came | S. K. Doherty, "The Introduction of the Potter's Wheel to Ancient Sudan", *Interdisciplinaria Archaeologica* 12 (2021), pp. 300–301: under Sneferu, at first for pots of 7 to 8 cm at the tombs of kings and the great; beer jars were coiled, bread moulds formed over a core, and jars, bowls and plates built of coils, by hand or on the wheel, until after the Old Kingdom. https://doi.org/10.24916/iansa.2021.2.14 |
| Whether a school has been found | "'House of Life' School Discovered at the Ramesseum in Luxor", *Archaeology Magazine* (Archaeological Institute of America), 7 April 2025: a building attached to the temple, with drawings and toys. The ministry's own page could not be found; the report of the excavation is still to come. https://archaeology.org/news/2025/04/07/house-of-life-school-discovered-at-the-ramesseum-in-luxor/ |
| How large bricks were | F. Ll. Griffith, *Hieratic Papyri from Kahun and Gurob* (1898), p. 59: the bricks of the houses of Kahun and of the pyramid beside them. https://archive.org/details/the-petrie-papyri.-hieratic-papyri-from-kahun-and-gurob-principally-of-the-middle-kingdom-text |
| From when the papers of Lahun are | R. B. Parkinson, "Libraries in Ancient Egypt, c. 2600–1600 BCE", in *Libraries before Alexandria* (2019), p. 139: the temple's papers are "mostly from the reigns of King Senwosret III and King Amenemhat III" |
| Where the stone of Senusret II's first year stood | *Ancient Egypt Transformed* (Metropolitan Museum of Art, 2015), no. 111, p. 175, with Breasted 1906, I §§ 617–618: in Wadi Gasus, a valley near the harbour, and it does not name Punt |

## Left out, and why

| Point | Why |
|---|---|
| The names of the vegetables | The notes say "vegetables"; which grew when differs by age (homes-food.md) |
| A wage in figures; how many loaves and jugs a day | The figures belong to single records, not to a rule (E5 1.3) |
| Bricks made in a day; the load of a stone boat; a barge rate | Reckonings only (nature-in-numbers.md has them, marked as such) |
| The potter's wheel announced from Kom Ombo in 2018, of the same dynasty as Sneferu | No full report has been found (crafts-goods.md) |
| The size of the Great Pyramid's workforce in the notes | Reckonings run from about 4,000 to 25,000. Mission 5's card gives them as reckonings |
| Who ordered the obelisk left in the quarry at Aswan, and its weight | No inscription names anybody (E3 4.2) |
| How an obelisk was raised | No Egyptian record explains it, and the note says so |
| Wet wooden wedges for splitting stone | Not to be shown as fact (E7 3.1) |
| First dates of the plough, plank boats, the sail and the shaduf | Known only as "not later than": the notes name the age in words, without a year |
| The pulley | Disputed (E5 5) |
| Where Pliny's gauge stood | He does not say |
| A year BC for the strike of the tomb-builders | Three dates in the works; ruled: "year 29 of Ramesses III, in the twelfth century BC" |
| How long the terraced temple was in building | Told in mission 8 as the works tell it: begun by about year 7, and the builders' own dated notes run from year 10 to year 20 |
| The oval court and the falcon god at Nekhen; the dam at Sadd el-Kafara; the expedition of 3,000 men | Not needed for any building |

**Asked for by a ruling and not written yet** (`designer-rulings.md`, "After the first two reviews", 9 and 10): a note saying that dikes and canals were the work of the villages and not of the state, and one on Nubia as a neighbour with rulers and towns of its own.

## The list of sources

`WORKS` takes a work only if somebody opened it for this game: named under "Sources" in a document of `docs/research/`, or in the table above. A work read only as an abstract says so. Titles are written as printed, without links; the links stand in the research. Left out on purpose:

- **Wikipedia,** 109 articles in the first list. Every statement that rested on it alone has been settled with another work, corrected or dropped.
- **Pages of the same kind:** four entries of Encyclopedia.com, a private page with a translation, a blog. `history.test.ts` refuses such names.
- **Works on things the game says nothing of:** battles and letters of the New Kingdom, the end of the Bronze Age, the Hyksos, the forts and viceroys of Nubia, the times after the New Kingdom, prehistoric burials outside the valley, museum practice, licences.
- **Standard books that nobody could open.** The older research names 27 of them for its sixth document alone; no text of the game rests on one of them.

A work used for several subjects stands once, under the first. The introduction to the list tells the player that some works were read only in part.
