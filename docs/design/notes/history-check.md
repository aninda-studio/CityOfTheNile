# History check: summary

24 December 2026. The accuracy pass on one page. The tables are in `history-check-missions-1-4.md`, `history-check-missions-5-8.md` and `history-check-things.md`; the rulings it led to are in `designer-rulings.md`.

**On 27 and 28 December 2026 the research itself was read a second time, against works that were opened, and 113 more sentences of the game changed** (`history-check-second-reading.md`). This page tells of the first check. The three parts marked below with that date are settled since.

## How the check was done

Three historians each took a share of the text a player reads. Each set every statement of fact beside the research in `docs/research/egypt/` and the designer's rulings, wrote a row for it (the statement, the section that supports it, what was done) and corrected the text. A statement that the research marks "(unverified)", or takes from a standard book it did not re-read, may not stand as plain fact: it now says on what it rests. The designer ruled on eleven questions. The closing step applied what the historians could not reach, carried the rulings through every file and set a guard.

The game was compared with the research, not the research with the world.

## Statements checked and corrected

| Part | Checked | Changed | Of which |
|---|---|---|---|
| Missions 1 to 4 | 150 | 52 | 20 softened, 16 corrected, 1 removed, 15 caveats added |
| Missions 5 and 6 | 114 | 26 | 5 softened, 7 corrected, 14 caveats added |
| Missions 7 and 8, free building | 139 | 33 | 6 softened, 15 corrected, 1 removed, 11 added |
| The things of the game | 283 (271 rows of text, 12 works cited) | 47 | 45 softened, corrected or removed; 2 given a sentence |
| Closing step | texts already counted above | 35 | 25 from requests and rulings, 10 caught by the guard |
| All | 686 | 193 | |

Mission 1 now shows its things under names and drawings of its own age: a store pit, dried mud, a fishing place and a meeting ground (`art-buildings.md`). Mission 6 shows its rock-cut tomb as a "Governor's tomb"; mission 8 shows the great temple as the "Temple of Amun".

## The ten most serious corrections

1. **The great temple was called Hatshepsut's terraced temple,** which looked nothing like the gateway towers and hall of columns the game draws. It is now Amun's temple at Ipet-sut (Karnak).
2. **Mission 1 put a "Granary", "mud bricks" and a "Fishing wharf" on screen** in an age that had none, and a common card landed "a boat of families" where no boats are known.
3. **Mission 4: "the six stages follow the real order".** Only three do.
4. **Mission 4, afterword:** three pyramids given to "the kings who followed"; the research gives all three to Sneferu.
5. **Mission 5:** plank boats "older than Khufu" (no first date is known), and his builders "housed and fed" as a known fact (the town found is of two later reigns).
6. **Mission 6's tomb** was explained only by a note on the kings' hidden tombs, six centuries later.
7. **Mission 3:** copper tools "in quantity", the uses of writing and the city's first name were stated as known; the founding by a king was told as fact, not tradition.
8. **The obelisks' gold** had no stated ground, and a stage was named for gilded tips. The note now gives what one translation of the inscription says: upper parts of electrum.
9. **The pasture note** gave the meat supply of the builders' town at Giza as fact; it is a reckoning, and the sources disagree.
10. **A private trader sold copper,** which came only by the king's expeditions; and the market's description lacked "goods for goods, no coins".

## What rests on standard books cited from memory

*Settled on 28 December 2026: nothing in the game rests on memory any more. Every note and mission names works that were opened (`history-notes.md`), and the phrases "standard histories", "standard works" and "we could not check" went wherever a work was found. What stood here on 24 December:*

The text now says "standard histories", "standard works" or "we could not check" where it leans on them:

- **Twenty-eight history notes** (section 6 of `history-check-things.md`): how houses, bricks, pots, linen, papyrus, copper and jewellery were made; the school; the local court; physicians; the Medjay; worship; ma'at; music.
- **Before the kings:** the first farmers' crops, animals and storage pits; mud brick at Nekhen; the towns of Nubt and Tjeni.
- **The first kings:** the name Inebu-hedj; copper tools in quantity; what writing was used for.
- **Later:** that the kings gave up pyramids for hidden rock tombs; schools in the Middle Kingdom; Hatshepsut as widow of Thutmose II, and her court in the north.

The research itself rested largely on encyclopaedia articles and abstracts. Its corrected documents no longer do.

## What a specialist should look at first

*As of 28 December 2026:* what the second reading found is added in brackets. Point 4 stands, and the cards say so.

1. **Two rules that read like facts:** date palms bear in the harvest season, two years after planting; fish are caught most of all during the flood. The research is silent; the notes now call them the game's own rules. [Fish: catfish and tilapia do come into the flooded shallows to spawn, so the best catches did come with the flood, and the note now says so (Van Neer 1994; Linseele and others 2014). Palms: growers of today let a palm carry its first bunches in its fourth year (Zaid 2002), so the two years remain the game's own.]
2. **The electrum of the obelisks:** one secondary translation, no scholarly edition. [Breasted's translation has it too (1906, II §§ 304–321), and two tombs of the time show such obelisks red below and yellow above.]
3. **Mission 1:** nearly everything on screen is a reasoned guess, and the date of el-Omari varies by centuries. [The latest survey gives c. 4500 to 4100 BC (Malleson 2026); the later date stood on a page that anybody can edit.]
4. **The market, the local court and the physician's house** in missions older than the evidence for them.
5. **Hetep-Senusret (mission 7):** two research documents count its houses and people differently. [Ten great houses and seven of them in a row (Doyen 2010, after the excavator's plan); how many people lived there is still argued.]
6. **The 28 notes** above, and the one chronology used for every date. [The notes are settled. The dates still follow one chronology; the cards of missions 5 and 7 give the other one beside it.]

## The guard, and the requests

`tests/unit/content/accuracy.test.ts` reads every text table, the play screen's table and any sentence written inside a component. It fails if a mission lacks a part of its history card, its afterword or two sources; if a date BC before 664 lacks "c."; if the cards of missions 1 and 2 stop saying which words are later; or on the tell-tale words of the research's list of myths.

Fitted to the text, not the text to it: the Sphinx may be named on mission 5's card where it says the game shows none; a slave may be named at a great work only to deny it, as the ruling on labour asks; "the first" is allowed for the order of things in the game and for the research's names of an age ("the first farmers"); "the earliest" was added to the listed words; "Memphis" may stand beside Men-nefer; lists of works read are left out.

Every wording request was applied. To carry out rulings, four files outside the text tables were changed: `m6-lean-years.ts` (the tomb's name, one history note), `sources.ts` and `missions/sources.ts` (the translation of the inscription), and two test expectations that quoted old wording (`history.test.ts`, `read-as.test.ts`). To keep notes within three sentences and 420 characters, `b.obelisks.h` lost the obelisk that cracked in the quarry and `b.rockTomb.h` the length of the valley's use.

Not applied: the sun temple's altar still takes gold (`monuments.ts`, a number; ruling 4 removes it); `card.copperTrader` is the rules engineer's; comments in `src/art/buildings/civic.ts` and two tables of `01-game-design.md` still say "court of elders"; research documents 3 and 6 should point to one another on Hetep-Senusret.
