# Designer's rulings after the research

24 December 2026. These rulings come from the research documents in `docs/research/egypt/` and override the earlier design text where they differ. Whoever integrates or balances the core applies the first section; mission authors apply the second.

## The flood (document 1, section "A yearly flood number")

- The yearly peak is drawn with **mean 15 cubits, standard deviation 1.4** and a **correlation of 0.4 with the year before**, so that good and lean years come in runs. The spread and the correlation come from the long Cairo record (measured there: about 1.4 cubits and 0.43). The mean of 15 is the game's own choice, set so that Pliny's scale reads naturally; the Cairo gauge's own mean is 17 to 18 cubits on its own scale, and Pliny's ideal was 16. No text may say that the mean comes from the Cairo record. Formula: `peak = mean + r * (last - mean) + spread * sqrt(1 - r*r) * difficultySpread * normal()`, with `r = K.floodPersistence = 0.4` (a new constant), clamped as before. A mission's scripted peaks still take precedence. The forecast must still contain the true peak.
- Missions use `flood: { mean: 15, spread: 1.4 }` unless their story needs otherwise (the lean years).
- Pliny's scale names the bands, and the interface may quote it: 12 cubits famine, 13 hunger, 14 gladness, 15 freedom from worry, 16 delight; 18 the highest he knew. Text keys: `flood.band.12` to `flood.band.16`, `flood.band.high` (17 and over), `flood.band.low` (under 12).
- Consequence for the land: an ordinary year (15) should water most of the black land but leave the highest fields dry, so that canals earn their keep; a "delight" year (16) waters nearly all of it; 17 and over reaches the mounds and the foot of the low desert and damages what stands too low. Tune map heights to this, not the other way round.

## Missions

| Mission | Ruling |
|---|---|
| 1, farming village | Dated **c. 4500 BC** (the main early farming sites of the Faiyum date to 4850 to 4250 BC, so c. 5000 BC was slightly early). Fish first, crops second: the first farming villages lived mainly on fish, with crops adding food that can be stored. No mud brick, no metal, no named gods; homes stay reed huts |
| 2, Nekhen | No writing and no named ruler yet. Well evidenced: the brewery and the leaders' cemetery; the oval ceremonial court rests on a standard work not re-read, so describe it without detail. Say "one of the largest settlements on the Nile", not the largest; the figure of 5,000 to 10,000 people belongs to c. 3400 BC |
| 3, White Walls | The founding of Memphis rests on later tradition: tell it as tradition. Dated **c. 3100 BC**, always with "c." |
| 4, Saqqara | The Step Pyramid grew in stages from a square mastaba; some of the stages are inferred. Imhotep is credited with it; that he designed it is not proven. His attested title is chancellor: do not call him vizier or architect as a title (more titles are attested: "After the second reading", 2) |
| 5, Giza | Dated c. 2570 BC, inside Khufu's reign on the Oxford dates (c. 2589 to 2566 BC); do not mix in dates from other schemes. No Sphinx, no later pyramids. The workers' town is inferred from the later one (the excavated town is that of Khafre's and Menkaure's builders). The boat crews bringing fine limestone belong late in the work (casing stone, near the end of the reign) |
| 6, lean years | Poor floods are one strain among several; the loosening of central rule is the story. The town stands on its own granaries. The afterword must not say Egypt was reunited in c. 2055 BC: Mentuhotep II became king about then and reunited the country later in his reign |
| 7, Faiyum | Set under Senusret II, **c. 1875 BC** (he reigned c. 1877 to 1870 BC on the Oxford dates, so c. 1880 BC was just too early), with the planned, walled town Hetep-Senusret (Lahun). Copper, not bronze, is still the everyday metal. Egyptian names, not the later Greek ones. Dikes, sluices and the area gained are game design |
| 8, Waset | No shaduf and none of the later temples. Goals follow the record: the terraced temple under way, and the obelisks raised while it was still being built (the two overlap). Nobody calls the king "pharaoh" |

The shaduf is therefore offered in free building only. Wording: the checkers disagree on the date of its first picture (one source gives the Amarna period, about 1350 BC; another says only "most likely the Eighteenth Dynasty" and names pictures of about 1250 BC). So write that the shaduf "appears in Egypt in the New Kingdom, and its pictures are later than Hatshepsut's time"; give no year, and never say it did not exist in her day.

## Things no mission shows

Horses and chariots before c. 1550 BC; camels; coins; iron tools; wheeled carts for haulage; slaves building monuments; cranes or block and tackle; glass before the New Kingdom; bronze as the everyday metal before the New Kingdom (c. 1550 BC). These are limits on what the missions show, not claims about all of Egyptian history: do not write that Egypt never had carts or any kind of pulley, because later use is reported or disputed.

## Rule changes for the core

24 December 2026. The engineers' whole-game tests showed traps a new player would fall into. The integrator fixed several (see `core-integration.md`); the designer accepts those and adds the rest. The technical design now states every rule below; the code follows the design.

Accepted as the integrator built them:

- **Workers are shared in two rounds (5.4):** every kind of work first gets up to half of what it asks, in the order of work; then the rest in the same order. Services are staffed whole, oldest first. The fields call on at most half the workers. The default order is services, food, building, crafts, great works.
- **A workplace with nowhere to put its work asks for no hands (5.4).**
- **Each made food (fish, vegetables, meat, dates, bread and beer) may fill at most a quarter of the food stores (5.6).**
- **Flood water at the door is water (5.3).**
- **What stands by the water or the marsh withstands the flood (5.1).**
- **Standing of a town needs 200 prestige, not 300.**
- **Accepted from the land engineer (5.1):** water passes over a dike once the river is higher than its top, and an overtopped dike is damaged and must be rebuilt; the town centre and great works are never destroyed by water (their condition stops at 20).

Still to make:

1. **Homes eat what the stores hold (5.9).** A working granary, the town centre or a working market in reach gives a home every food in store, not grain alone. The market is still needed for the second and third food as a *need* of better homes, and for household goods. Reason: the first farming villages lived mainly on fish (research document 2), and a village whose stores are full of fish must not go hungry.
2. **People eat in proportion to what is in store (5.9),** not equal shares of each food. Reason: with equal shares the scarcest food ran out first, homes fell back a rank while the stores were full, and a third of their people were turned out at once.
3. **Grain always has room for a quarter (5.6).** Besides the quarter each, the made foods together may fill at most three quarters of the food stores (`K.madeFoodTotalMax = 0.75`).
4. **Sites before home improvements (5.9).** A home improves only if no unpaid site is waiting for a material that the improvement costs. Reason: homes spent the first forty mud bricks before a granary could be built.
5. **An idle great work asks for nobody (5.8).** A great work that can neither haul (nothing it lacks is in store) nor build (the delivered materials are used up) asks for no hands and eats no rations that day; its card says what it waits for.
6. **A failed main goal ends the mission (5.14):** a fourth way of losing, reason `goal`, with its own sentence. `GoalView` gains `failed: boolean`, and the heads-up view carries the reason for a loss (`lossReason`), so that the end screen can say why.
7. **A warning before homes fall back (5.9):** a new alert, `decline`, while any home has lacked a need of its rank for more than a third of the time it takes to fall; it names the need most homes lack. People turned out of a home wait 30 days for a place (`K.homelessLeaveDays`, was 10) before they leave.
8. **The gods' share of ma'at (5.10)** averages over temples that are switched on, not over all finished temples.
9. **The table says what the rule does (content):** `floodProof: true` on every building whose placing rule demands the bank or the marsh; a flood-proof site is built in any water (5.7).

## For mission authors (from the integrator's town of twelve years)

- A strip of dry ground six tiles wide holds a town of about 250 people and no more (measured on the old land; since the land was redrawn the dry ground is the river bank: see the last section). A mission that asks for more needs a wider bank, a second bank with a ferry, rises inside the plain, or homes on the desert edge with wells.
- The mastaba is built of mud brick, wood and reeds and needs no stone. Every great work after it needs limestone, which needs a quarry, the discovery of stone masonry and copper tools; a mission that asks for a stone work early must grant the discoveries or stock the stone.
- A player who builds only homes loses the settlement within half a year. The first mission must lead the player to food and water before anything else.
- Leave at least five tiles of map beyond the plain and the desert on the settlement's bank, or there is no rock for stone there.

## Still open, for the art and the renderer

Docks, ferries, the fishery and the nilometer should face the river (a `waterSide` field). Smoke and pennants should move. The copper icon shows an oxhide ingot, a shape the research knows only from a shipwreck of the late fourteenth century BC (`egypt/03`, section 5.7); it should become a plain lump or bar of copper. (An earlier version of this note asked for a "bun-shaped ingot": the research does not mention that shape, so do not name it.)

## After the fact-check of the research (24 December 2026)

Independent checkers went through every research document against other sources. What follows changes or restricts what the game may say. Each document's own "Verification log" has the detail.

- **Words:** the king is "the king" in every mission; "pharaoh" as a word for the king is not certain before about 1350 BC. The strike of the tomb workmen is dated "year 29 of Ramesses III, in the twelfth century BC" (the documents give c. 1158, c. 1156 and, on another reckoning, c. 1170 BC; only the regnal year is beyond doubt, so give no year BC).
- **Pliny's scale** is confirmed (Natural History 5.57 to 5.58): 12 famine, 13 hunger, 14 gladness, 15 freedom from worry, 16 delight. The saying that at 18 cubits a quarter of Egypt drowned is a seventh-century AD report, not Pliny: do not attach it to him.
- **Great works:** the earliest mastabas were of mud brick, and most mastabas stayed brick. The game's mastaba is therefore built of mud brick, wood and reeds, with no stone and no quarry. Whoever balances the game changes its stages in `src/content/monuments.ts` accordingly (this is an instruction, although it is more than a number) and keeps the tests passing.
- **Do not state as fact:** that Hatshepsut ordered the Unfinished Obelisk; that Sadd el-Kafara is the oldest dam in the world (it is the oldest of its size); the meat figures for the Giza town; the 3,000 men of Mentuhotep III's expedition; a weight for talatat blocks; named pets and similar charming details; "270 blocks a day" (if a rate is given, about 240, and as an estimate); a barge rate in tonnes a month (an estimate at best).
- **Simplified, and to be labelled so where shown:** the festival of Min lasted four days (one in the game) [corrected: one day, "After the second reading", 1]; the jubilee (Sed festival) came in year 30 and then every three to four years.
- **Supported and usable:** rations more than about half a month late stopped work (18 days in the record); the yearly re-survey of fields by rope-stretchers; long runs of rest days for the tomb artisans (the record shows more than a third of the year at Deir el-Medina under Merneptah; "a quarter to a third" is this project's own round figure and must not be shown as history); fine stone arriving by boat in the flood season (Merer's log covers July to November, which does not prove that none moved at other times); 8,368 men on Ramesses IV's quarry expedition, of whom 900 died.
- **Mission 7 (the Faiyum), more:** Senusret II is "credited with" beginning the works there; it is not proven. His pyramid and the town are being founded in the mission, not old. Do not show Senusret III's forts or canal, Amenemhat III's works at Hawara, or the colossi of Biahmu.
- **Mission 8 (Waset), more:** the obelisk that survives was quarried in years 15 to 16 of the reign, about 1465 to 1464 BC, so the obelisks come late in the mission and the mission runs to about 1464 BC. Seven months for the work in the quarry is the figure given by the inscription on the obelisk's own base (confirmed in the verification log of `egypt/03`; `egypt/07` could not confirm it separately): the game may use it, worded as "the inscription on its base says". Give no exact years for the building of the terraced temple [changed: "After the second reading", 3].
- **The end of the flood:** the yearly flood ended with the High Dam at Aswan (its reservoir filled from 1964; finished 1970), not with the dam of 1902.
- **Placing by the water during the flood (ruling for the core, to be made in the next round of fixes):** a flood-proof building may be placed on its bank or marsh while the flood stands over it.

## After the synthesis of the research (24 December 2026)

When every research document was finished and checked, one reader compared the whole of the research with the design and found 31 places where they disagree (`docs/research/00-synthesis.md` has the research side). This section rules on each. Where it differs from anything above, or from the game design, this section wins.

### 1. The land is redrawn: the river banks are the high ground

The design had the plain rising steadily from the river to the desert. The real plain is the other way round (`egypt/01`, section 3): the river has built up its own banks, so the banks are the highest ground of the plain; the fields lie in wide, lower basins behind them; and the lowest, wettest ground is far from the river, at the foot of the desert. Villages stood on the banks.

From the river outward, on each side, a map now has:

| Band | Ground | Height in cubits | What it is for |
|---|---|---|---|
| River | water | 0 | boats, fish |
| River bank (the natural bank the river has built) | soil | 17.5 to 18.5 on its level crest, which is two to six tiles wide (wider on a wider plain); the last two tiles fall on the land side to about 15 | homes, workshops, gardens, date groves: dry in all but the highest floods |
| Basin | soil | about 15 at the foot of the bank, falling gently to about 10 at the desert's foot | grain and flax: flooded every ordinary year |
| Back marsh | marsh | 8 to 9.5, in patches along the desert's foot | reeds, papyrus, fowl, fish; too wet for crops |
| Low desert | sand | 18 rising to 26 | cemeteries, great works, quarry camps, and homes for those who dig a well |
| High desert | rock | 30 and more | stone |

- **Flood channels.** Here and there an old flood channel cuts through the bank and crosses the basin to the back marsh: a line of low, reedy ground (marsh, about 8 to 9 cubits). The flood enters the basin through these channels and fills it from its low side upward. Every bank of every map has at least one. A player may block a channel with a dike, or dig a canal as a new one.
- **The first settlement** stands on a mound on the bank (20 cubits or more, as now), beside the river.
- **Rises inside the plain** (the `mounds` of the map parameters) stay as they are: islands of soil, 19 to 21 cubits, safe in every flood.
- **What a flood of each height does** (a property the map generator must have, and its tests must prove, on a valley with the default parameters): at 12 cubits about three fifths of the basin is watered; at 13 about three quarters; at 14 to 15 nearly all of it; at 16 the water reaches the lower slope of the bank; the crest of the bank goes under only at 17.5 to 18.5 and above. A flood of 10 or less waters little more than the channels and the back marsh. These shares follow the research (`egypt/01`, sections 6 and 15), which records that even a flood about four cubits low still watered about two thirds of the valley.
- The map parameters keep their names. `plainWest` and `plainEast` are now the whole width of the plain on that side, bank and basin together; `marsh` is the share of the valley's length that has back marsh at the desert's foot.

Why it matters for play: the obvious place for a newcomer to build, beside the river, is now the right one, as it was in history. The danger is a rare high flood, which the forecast announces and a dike keeps out.

### 2. Fields: no soil fertility

The design gave every field a fertility that crops used up and the flood restored. The research says one crop a year did not exhaust flooded land, and that land the flood missed could not be sown at all, because in a land without rain a crop lives on the water the flood leaves in the soil (`egypt/01`, sections 6 and 9; `genre/04`, design point 7). So:

- **Soil fertility is removed from the game**: from the state, the rules, the views, the lenses and the text. The yield of a field depends on how wet its soil is when it is sown, and on nothing else in the ground.
- A field can be sown only where the soil is moist enough: where the flood stood, or beside a canal that carried water. This rule already exists and is now the whole rule.
- The lenses are: flood, water and reach.
- **One crop a year.** A field that has been harvested is not sown again until the next flood has passed (ruled on 24 December 2026, when the engineer who removed fertility found that an early field could be sown twice). The research speaks of one crop a year on the flooded land.
- **The ground soaks slowly** (accepted from the same engineer): a covered tile gains moisture day by day and is soaked through after about twenty days, so that ground the flood only brushed bears less.

### 3. Homes

- **Capacities are our own:** 5, 7, 9, 12 and 16 people for the five ranks (they were 4, 6, 9, 12 and 15; the first two matched another game's huts and houses, which the review of the playlist told us to avoid).
- **The ladder of ranks stays**, as the game's own simplification, and the history notes say so plainly: in Egypt a household's standing came from office and the king's favour, not from the goods it was supplied with, and the largest houses were many times the size of the smallest (`egypt/06`).
- **Water from a canal** counts only while the canal carries water. Ancient canals carried flood water; canals that ran at low river are modern (`egypt/01`, section 11). Homes that are not beside the river need a well.

### 4. Dikes, canals and the nilometer

- **Dikes and canals need no discovery.** Basin irrigation was village work, older than the kings, and was never run by an office of scribes (`egypt/01`, section 11). The discovery "basin irrigation" is removed; the shaduf no longer depends on it. A mission allows dikes and canals simply by listing them.
- **When they are dug:** in the dry months after the harvest, before the river rises. During the flood people watched the dikes. The design said "best built during the flood": that is corrected. (No rule changes: farmers are free after the harvest.)
- **The nilometer's forecast is the game's own device**, and its card says so: in history the readings were used to reckon the harvest and the tax.
- **The names of the flood heights** (hunger, gladness, delight and so on) follow Pliny, a Roman writer of the first century AD, whose gauge is not known. The game uses them at every place and date as its own scale, and says so once, on the calendar panel and in the history notes.

### 5. Labour, in words

- Say "it is thought that many farmers served on the king's works while their fields lay under water", not that they were free and did so. The evidence is indirect (`egypt/05`, `egypt/07`) [now: "After the second reading", 4].
- The duty is shown as a cost: the labour panel says what a call-up eats in rations each day, and what it does to ma'at when it runs all year. (The rules already charge both.)
- The crews of a great work are paid and fed Egyptians. Never slaves.

### 6. Trade, in words

- **The word "deben" is not shown to the player.** It is a weight used to reckon prices in New Kingdom records, not something every period had (`egypt/05`). A unit of grain is worth exactly one unit of value in the game's tables, so the interface says "worth 12 measures of grain". The internal names stay.
- **Stone, copper, gold, cedar and incense come by expedition** in every mission where the mission can offer one: the king's own expeditions fetched them; a market did not (`egypt/05`, sections 1.5 and 7). River partners deal in everyday goods.
- **Granite** is allowed from mission 5 (it was used in Khufu's pyramid), fetched by expedition from Abu.
- **Abu** is Elephantine, the island in the river beside modern Aswan. It is not Aswan itself (that was Swenet).
- **The market before the Old Kingdom is a guess, and the cards say so.** Scenes of people bartering goods are first carved in tombs of the Old Kingdom (`egypt/05`, `egypt/08`); for earlier times there is neither picture nor text. Mission 1 has no market (its homes stay reed huts, fed from the granary and the town centre). Missions 2 and 3 allow it, because better homes need a place where goods change hands, and their history cards list it under what is uncertain. Its description says: goods for goods, no coins.

### 7. Missions

| Mission | Ruling |
|---|---|
| 1 | No boats (none are known for the first farmers of the north): people arrive on foot. No cemetery (the first farmers buried their dead inside the settlement). No market, no dikes or canals to dig, no discoveries: the flood reaches the basin through its channels by itself. The reed huts are a reasoned guess (the sites have hearths and storage pits, not houses): the history card says so. |
| 2 | The goal is "raise the town's great shrine", not "the shrine of the falcon god": that Horus was worshipped at Nekhen this early is inferred from later evidence, and the card says so. Dikes and canals are allowed. The market is allowed and listed as uncertain on the card. |
| 3 | Worded: "White Walls (Inebu-hedj, later Memphis), c. 3100 BC". Tradition supplies the founding by Menes; the date is the modern estimate for the start of the First Dynasty; the early city has not been found. Copper tools belong here already. The market is allowed and listed as uncertain. The scribes' office is allowed, and the card says that writing at this date means labels, seals and the names of years, and that the oldest written papyri yet found are five centuries later (Khufu's reign). |
| 4 | As ruled before. |
| 5 | Copper tools are not new here (they were in use from the Early Dynastic period). New in this mission: the great pyramid, granite by expedition, boat crews late in the work. |
| 6 | The briefing does not say that poor floods ended the Old Kingdom. It says the kingdom has come apart, that governors rule their own districts, that the causes are argued over, and that the game sets a run of poor floods as the test. |
| 7 | The school of scribes first appears here (the research places it in the Middle Kingdom). |
| 8 | As ruled before. |
| All | Dates carry "c.". The history card of missions 1 and 2 says that ma'at, the season names Akhet, Peret and Shemu, and the flood names are later than the mission, and that the game uses them throughout for the sake of one clear set of words. No discovery is given a date in its note: the research found no first dates for the potter's wheel, the plough or plank boats [it has now: "After the second reading", 5]. |

### 8. Smaller corrections

- **The five days** at the end of the year were the birthdays of gods and were thought unlucky. The festival of the new year is the Opening of the Year, on the first day of the flood season. The design's "a festival if you can afford one" on the five days is removed; the festival the player may hold stays a free choice of day.
- **The flood's timing:** the game's river rises for about 50 days, stands and falls, about 113 days in all. This is shortened: the real river began to rise in early June and reached its peak in early September, and Pliny gives a hundred days for rise and fall. The design's "about 55 days" is not a historical figure and is no longer presented as one.
- **A game year** lasts about five and a half minutes at normal speed (`DAY_MS = 900`; it was 800), inside the five to nine minutes the research on other games recommends. To be tested in play.
- **The oval court at Nekhen** is cited to an opened source in `egypt/02`, section 5 (its date was not found); `egypt/08` describes it from memory. Use it without detail, as ruled.

### 9. Considered and not adopted

- **One lasting town instead of eight places.** Three of the genre studies advise one town that the player keeps; the gazetteer proposes a tour of places. The game keeps its eight missions, each a different place and age, because each age has different things to teach; free building is the lasting town.
- **The title.** The research advises a title that does not lead with the word "Civilization", which is a registered trade mark of another publisher for video games (`genre/03`, section 12.3). The owner of this project chose the name, so it stays, with these safeguards: the name is always written in full, never shortened to "Civ"; nothing imitates another game's logo or lettering; the About screen and the README say that the game has no connection with any other game or publisher; and the project is ready to change the name if asked. The owner is told of the risk in the final report.
- **Undo of the last twenty placings.** The research on touch games asks for it. The game has undo of the last placing, a confirm step before anything is built, and removal of any unstarted site with all its materials returned. A longer undo is left for a later version and listed as such.
- **Calling ma'at something else before the kings.** One name for one measure is clearer on a small screen; the history cards of missions 1 and 2 say that the word is later.

### 10. All 31 findings and what became of them

Adopted in the rules: the shape of the plain (1), soil fertility (2), what a low flood waters (3), the irrigation discovery (7), the housing numbers (11). Adopted in what missions allow: copper before Giza (12), granite from Giza (13), no boats and no cemetery in mission 1 (15, 22), the school from the Middle Kingdom (16), no market in mission 1 and a caveat on it in missions 2 and 3 (21). Adopted in words: Pliny's names (4), farmers in the flood season (5), when dikes are dug (6), the nilometer (8), canals and water (9), rank and office (10), undated discoveries (14), the shrine at Nekhen (17), the founding of White Walls (18), the lean years (19), Abu (20), deben and expeditions (21), the five days (23), the 55 days (24), the strike (25), the obelisk (26), the mastaba note (27), the copper icon (28), rest days (29), the oval court (30), the interface's lenses (31, in part). Not adopted: one lasting town and a new title (32, counted with 31 by the reader), a twenty-step undo (31, in part), other names for ma'at and the seasons before the kings (22, in part).

## After the historians' first reports (24 December 2026)

Three historians are checking every statement of fact in the game against the research (`history-check-missions-1-4.md`, `history-check-missions-5-8.md`, `history-check-things.md`). The first two reports raised questions that are the designer's to settle. These rulings are newer than everything above.

1. **Mission 8's great temple is Amun's temple at Ipet-sut (Karnak), not Hatshepsut's terraced temple.** The game's great temple is drawn and staged with gateway towers and a hall of columns. Her terraced temple, Djeser-djeseru, stood across the river and looked nothing like that; the research's own outline for this mission is "Karnak grows under Hatshepsut; obelisks are ordered" (`egypt/08`), and her obelisks stood at Ipet-sut. So the mission's great works are "the temple of Amun at Ipet-sut" and "the pair of obelisks". The briefing may say that her terraced temple is rising across the river; it is not built in the game. The card says, under what the game changed, that the temple is drawn as the great temples of later reigns came to look and that Ipet-sut in her day was smaller. Nothing in the game calls the great temple hers.
2. **"Court of elders" becomes "Local court"** in every text. The research has "a council of local notables"; "elders" is not attested. The history note keeps the research's words.
3. **The obelisks' bright points stay, and so does the gold of their last stage.** One translation of the inscription on the base of the standing obelisk says that their "upper sides" were of electrum, a natural mix of gold and silver (`egypt/03`, source 41 and the verification log; the scholarly article could not be opened for this point). The note `b.obelisks.h` says "by the inscription on the base, their upper parts were of electrum, a natural mix of gold and silver; the game uses gold". Nothing says the whole shaft was gilded.
4. **The sun temple's altar takes no gold.** The research gives an altar and an obelisk of masonry and no metal. The gold comes out of that stage's materials.
5. **A mission may show a thing under another name and drawing.** Mission 1 is set before mud brick, granaries and boats, yet the screen says "Granary", "mud bricks" and "Fishing wharf". A mission can now say that a text key is read as another (`readAs`) and that a building is drawn as another (`drawAs`). Mission 1 shows a "Store pit" (a lined pit on ground that stays dry), "dried mud" and a "Fishing place" (racks, nets and traps at the water's edge, no boat), each with its own drawing. The rules do not change.
6. **Decision cards are invented situations**, of kinds the sources describe. The About screen says so in one sentence, and no card presents its situation as an event of record. The copper trader of `card.copperTrader` serves a temple (the research attests traders in the service of a temple or great household).
7. **A rule of the game is not a fact of history.** Where a description states a rule that could be read as history (date palms bearing after two years; fish caught most of all during the flood), the history note says that it is the game's own rule, unless the research carries it.
8. The notes `b.whiteWalls.h` (the city's first name rests on standard histories and tradition; the early city has not been found) and `b.granary.h` (say which age it describes) are corrected as the first historian asked.
9. **The trader's card offers no copper.** The common card "Copper for grain" breaks the ruling on trade (copper comes only by expedition) and can turn up in missions 5 and 6. It stays as a trader in a temple's service who offers an everyday good for grain.
10. **The boats from Tura** in mission 5 should come late in the work, with the casing stones. Today an expedition can be held back only by a discovery; if the rules engineer finds it small, an expedition may also wait for a stage of a great work. If not, it stays as it is and the card says so.
11. **Mission 6 lasts ten game years**, about 55 minutes at normal speed, which is above the 20 to 50 minutes a mission should take. It stays at ten years for now, because the lean years need room on both sides; the review of the game as a game will say whether to shorten it to eight.

## After the first two reviews (24 December 2026)

Two independent reviewers (the Android shell, privacy and the build; history, honesty and originality) reported no blocker, eight major findings and twenty-two minor ones. Their full lists are in the record of the review. Where a finding needs the designer's choice, it is made here; the engineers who fix follow these answers. Findings not named here are put right as the reviewer proposed, at the engineer's judgement.

1. **Saved games stay on the device, and Android's cloud backup is switched off** (finding shell-3). The About screen promises that nothing leaves the device, yet the app allowed Android to copy saves to the owner's cloud account. The promise wins: no cloud backup of anything. A transfer from an old phone to a new one, which Android does between the two devices, stays allowed and carries the saved games and settings only. The About sentence says so plainly: saves stay on the device unless the player moves them (to a file, or to a new phone with Android's own transfer).
2. **Notices for the work of others** (shell-4). The app ships Preact (MIT licence) and AndroidX (Apache licence 2.0), and the repository holds the Gradle wrapper (Apache licence 2.0). `LICENSES/` gets both licence texts, the repository a file of third-party notices, and the About screen a short part "Open-source licences" that names them.
3. **A save file from outside is not trusted** (shell-1, shell-2, shell-5). Loading builds the game only from the fields the game knows, checks each one's kind and range, refuses a file that is too large or whose map is too large, and tries one day of play before it accepts. A refused file gets the sentence the game already has for a damaged save, and the game in play is left untouched.
4. **Signing** (shell-9). The release key is used only for builds of the default branch; the two third-party actions are pinned to commit ids; the package check fails on a debuggable release; the note on the release page says truthfully which key signed it.
5. **The name on the title screen** (hist-15). The whole name is set in one size and one style, in two balanced lines ("Civilization" above "of the Nile"), without wide letter-spacing on the first word alone. No line of any screen, icon or picture shows the word "Civilization" larger than the rest of the name.
6. **Two building names** (hist-10). "Fishing wharf" becomes "Fishers' landing" and "Papyrus maker" becomes "Papyrus workshop", everywhere they are shown (names, descriptions, alerts, tutorial texts, the documents). Mission 1's "Fishing place" stays.
7. **One person in two works** (hist-18). Kept, as a plain round figure of the game's own: it stands for the adults who can do a day's labour. The home capacities were changed because two of them matched another game's exactly; a share of one half is too common a figure to belong to any game, and every mission is tuned to it.
8. **The people on the map are women and men** (hist-8). About half of the walking figures are women, drawn in the long dress of the Egyptian convention, in the work that the research gives them (docs/research/egypt/06: among others carrying water, grinding and baking, brewing, weaving, trading at the market, gleaning at harvest, mourning and music); the gangs at a great work and the expeditions stay men, as the research has them.
9. **Irrigation is the villages' work** (hist-13). One general history note says that each basin's dikes and canals were kept by the people who farmed it and not run by the state, and that the game's dikes and canals, drawn tile by tile by the player, stand in for those basins. It is listed on the cards of missions 2, 6 and 7 and in the History panel.
10. **Nubia** (hist-9) is a neighbour with rulers, towns and trade of its own, not only the place gold comes from: one history note from the research (docs/research/egypt/03 and 05), shown where the game first sends an expedition south.
11. **What the notes rest on** (hist-12). The summary of the accuracy pass is corrected to say what was done, and the note on sources says in one sentence that the notes on crafts, homes, worship, the court and ma'at rest on standard books that were recalled, not re-read. [No longer true and no longer said: "After the second reading", 6.]

## After the rules package (25 December 2026)

1. **Some people are not called up.** Measured in mission 8, a call-up in the flood season shut six of seven physicians and courts, and 39 of 52 homes had no physician for the season; a home that goes without for thirty days falls a rank. Calling crews up in Akhet is meant to be the good time for it, so it must not do that. Physicians, judges, priests, guards, teachers and scribes (the physician, the local court, the shrine, the temple, the guard post, the school and the scribes' office) are staffed in full when the services have their first turn, in every season. The other services (markets, granaries, storehouses, docks, ferries) stay in the two rounds. In the first round a called-up great work comes after every other kind of work, wherever the player ranks it, because half of a great crew can be more than the whole town. The labour panel says both in plain words. Played both ways by the test player (missions 2, 4, 5 and 8, three difficulties), the effect on the great works was small and mixed: mission 4 was won 21 days later on gentle and 55 days later on standard, mission 8 on gentle 34 days later, and the other games were won on the same day or sooner (mission 5 on hard in year 8 instead of year 10). The research bears it out: the duty was "owed by everyone below official rank", and royal decrees excused the people of favoured temples (`docs/research/egypt/05`, section on labour).
2. **The free valleys' briefing** no longer says that a valley is lost when ma'at lies at its lowest: it is not true since the rules package.
3. **Mission 1's guide** tells the player once, where it speaks of building homes, that a road lets people cross the old flood channel beside the village when it holds water.
4. **The map generator's bound stays at 0.4**: the engineer who found the test loosened put it back and mended the generator instead. That is the way to do it.


## After the second reading of the older research (28 December 2026)

The eight documents in `docs/research/egypt/` were read again, against works that were opened. What that changes in the rulings above; the evidence for each sentence is in `history-check-second-reading.md`, the works in `history-notes.md`.

1. **The festival of Min lasted one day,** not four, by the calendar of the temple at Medinet Habu (Murnane 1980, pp. 28 and 32–38). The game's one day is right as history, and no label is needed.
2. **Imhotep.** The statue base of Djoser found at the site gives him more titles than chancellor, "builder and sculptor" among them. "Vizier" and "architect" stay unsaid, and so does that he designed the pyramid: no text of his time says it.
3. **Hatshepsut's terraced temple** may be given its years as the works give them: begun by about year 7 of the reign, with the builders' own dated notes from year 10 to year 20. The game still does not build it.
4. **Farmers on the king's works in the flood season** was Petrie's idea of 1883. Dates in masons' marks at Dahshur show pyramid work going on all through the year (Roth 1991, p. 132, note 42). The game tells both, as `note.labour` does. The rule stays as it is: a player calls crews up never, in the flood season, or all year at a price in ma'at.
5. **First dates of three discoveries are known now as "not later than":** the potter's wheel under Sneferu, early in Dynasty 4, for small pots made for his pyramid (larger ones were built of coils until after the Old Kingdom), the plough in paintings early in Dynasty 4, plank boats in Dynasty 1. The notes still give no year. The wheel came nearly a thousand years after mission 2, which offers it: the rules stay, and missions 2 to 5 call the discovery the turning stand, which the potters of those ages had.
6. **No note rests on memory any more.** The sentence about recalled books is gone from the list of sources. Every note names the works that were opened for it, and the player sees them on the card.
7. **Two notes that were ruled on 24 December are not written yet:** that irrigation was the villages' work, and Nubia as a neighbour ("After the first two reviews", 9 and 10).

## Publishing the first build for every system (27 December 2026)

1. **The version with the repaired checks is published now**, as a test build, and does not wait for the painted land (pull request 2). Until that land arrives the map mixes the old flat drawings with a few buildings photographed from models. This yes covers that one update; each later one is asked for again.
2. **The game is played at a web address too**, from GitHub Pages: <https://aninda-studio.github.io/CityOfTheNile/>. It is the way in for everyone whose device refuses files from outside an app shop, such as an iPhone, or an Android phone with Google's Advanced Protection. No text advises anyone to switch such a protection off.
