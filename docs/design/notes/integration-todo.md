# For the integration pass: requests gathered from the engineers' reports

The designer keeps this list. Each line is a change that fell between two packages: the engineer who saw the need did not own the file. Whoever integrates the app applies them, or says why not.

## From the play screen (24 December 2026)

- `src/app/contract.ts` (the comment on `Speed`) and `docs/design/notes/app.md` still say a day lasts 0.8 seconds. It lasts 0.9 (`DAY_MS = 900`). (done, first integration package)
- `tests/unit/app/session.test.ts`, "undo > takes back a painting", fails since the land was redrawn: its helper picks a tile where a road already stands. Find out whether a home is now wrongly allowed on a road tile (a fault in the core) or the test must pick an empty tile, and fix the right one.
- `src/ui/game/GroundCard.tsx` still filters out lines that carry a `fert` argument. The core no longer makes such lines: remove the dead code. (done, first integration package)
- The play screen's own words are in `src/ui/game/text.ts` under `play.*`. They may stay there; if they move into `src/content/text/`, `t()` becomes plain `tr`.

## From the history notes (24 December 2026)

- Show the notes where the player meets the thing: `b.<id>.h` on a building's card, `disc.<id>.h` on a discovery in the knowledge panel, `good.<id>.h` on a good in the stores panel, `note.forecast` on the nilometer's card, `note.floodNames` on the calendar panel. Folded away by default on a small screen ("History" opens it). (done, first integration package)
- The About screen shows `SOURCES` from `src/content/sources.ts` as its notes file describes, and `note.music` as the credit for the music. (done, first integration package)
- `b.sunTemple.d` in `src/content/text/core-land.en.ts` says "An open court and a squat obelisk", which rests on a line the research marks unverified. Use "A court with an altar and an obelisk of masonry". (done, first integration package)

## From the designer

- The copper icon shows an oxhide ingot, a shape the research knows only from a shipwreck of the late fourteenth century BC. Draw a plain lump or bar of copper (`src/art/icons-goods.ts`).
- Docks, ferries, the fishery and the nilometer should face the river. If the building table has no way to say so, turn the drawing towards the nearest water when it is placed.
- Smoke and pennants should move when motion is not reduced.
- The pictures in `docs/media/` show the old land and must all be retaken. (done on 2 January 2027, with the painted land and the pictures from models: `node scripts/dev/shot-render.mjs --media`)

## From the land engineer (24 December 2026)

- `src/bots/duties.ts`, `src/bots/steward.ts` and `tests/unit/input/placement.test.ts` still named the removed discovery `basinIrrigation` when the land was finished (the test player's engineer may have dealt with the first two).
- `tests/unit/app/session.test.ts`, "takes back a painting": the spot probably lies in a grove on the bank now, and undo rightly restores the trees. Compare with the feature the tile had before the painting.
- A building that must stand by water still accepts a dry canal as water (`isWaterSource` in `src/core/commands.ts`). Designer's ruling: a canal is not water for placing. A fishery, a dock and a ferry need the river; reed cutters and papyrus makers need marsh; the nilometer needs the river. (done, rules package)
- `docs/design/notes/core-play.md`, line 46, still says dikes and canals need basin irrigation.
- The fixture of the renderer's development page (`src/dev/fixture.ts`) and `scripts/dev/shot-render.mjs` are being brought up to date by the ground artist (see `art-ground.md`).

## From the panels (24 December 2026)

- Views the panels had to work out for themselves, which belong in the core: the past floods (year, peak, band) and the log; the rations a call-up costs each day (in the labour view); why a trade partner is closed (in the trade view). (done, first integration package)
- `checkCommand` for an expedition answers `busy` both when it is already away and when too few workers are free: give two reasons. (done, first integration package)
- The `play.standin.*` keys in `src/ui/game/text.ts` and `.raw-view` in `src/ui/theme.css` are left over from the stand-ins. (done, first integration package)
- `PANELS.history` is built but nothing opens it; the pause menu has its own history sheet. Keep one. (done, first integration package)
- In landscape two tests of `tests/e2e/play.spec.ts` find no home a finger can reach, because the first homes lie under the side buttons: start the camera so that the town centre is in the clear part of the map. (done, first integration package)

## From the menus (24 December 2026)

- `tests/e2e/play.spec.ts`, the back-button test: leaving now asks first, so tap `[data-act="leave-sure"]` after `[data-act="leave"]`. (done, first integration package)
- `scripts/dev/shot-app.mjs`: after the title's mission button it must also tap `[data-act="start"]`. (done, first integration package)
- `src/content/text/index.ts`: add the table of `src/content/text/ui.en.ts`, so that the key check sees the `ui.*` keys. (done, first integration package)
- Leaving a lost game saves it, so Continue on the title reopens a lost town. Do not keep a finished game (won or lost) as the automatic save. (done, first integration package)
- Goal sentences keep "(now 24)" after the goal is reached. (done, first integration package)
- Say in `src/core/types.ts` what `MissionDef.historyCards` holds. (done, first integration package)
- **Export and import of a save are not offered anywhere**, though the storage layer and the Android bridge have them and the design promises them. Add "Save to a file" and "Load from a file" to the pause menu's save and load sheets, with the refusal sentences that already exist. (done, first integration package)

## From the test player and the balance (24 December 2026)

- **The "no workers" alert is noise:** it shows on about half the days of the first two years. Raise it only when a workplace has stood short of hands for ten days running, and clear it as soon as it is staffed (designer's ruling). (done, rules package)
- **Granaries:** a town of 500 needs ten. Raise the granary's store room from 600 to 900 (designer's ruling) and adjust the core tests that assume 600 (`c1-village`, `c1-production`); then run the mission tests again. (done, rules package)
- **Homes that lose a physician or a court for some weeks each year.** The cause was not confirmed; the suspicion is that flood channels under water cut the bank into islands (a flooded marsh tile costs twelve steps, a flooded road three). Confirm it with a test. If so: the first street that `newGame` lays, the test player and the first mission's guide lay a road across the channel beside the town; the reach lens's hint says that people cross a flooded road slowly and flooded reeds hardly at all.
- **A building at the water's edge cannot be ringed by a dike.** The placing bar says so when the spot can flood and touches the river ("No room for a dike on the river side"). (done, first integration package)
- The development valley's bank is two tiles wide and full at about 500 people. It is a test fixture and stays as it is; every shipped valley gives the settlement's side a plain of 20 tiles or more (a crest of four), so that homes can stand one tile back from the water and a dike has room.
- `tests/unit/input/placement.test.ts`, line 317, still names the removed discovery `basinIrrigation`: the only type error in the repository.
- The test player builds up to six fisheries although fish is at its limit with three. (done, rules package)

## From the ground artist (24 December 2026)

- `scripts/dev/shot-ground.mjs` still starts its server on a fixed port (5181): take the port from an argument, as `shot-render.mjs` now does.
- The fixture tests in `tests/unit/render` pin exact tile positions; the fixture is now made by the map generator with seed 91, so a change to the generator can move those spots.
- Under the flood lens the bank reads only as "not reached". Consider a legend line: "pale: stays dry at this height". (done, first integration package)
- A map test (`c1-mapgen`, "give a playable map") failed once in forty runs of 150 random valleys and could not be made to fail again. If it fails for you, keep the valley's parameters and seed from the message: it is a real, rare fault in the generator. (done, rules package)

## Missions, tests and the development mission (designer, 24 December 2026)

- **The development mission (`dev`) is a test fixture and is never shown to a player.** At present it is the "free building" valley (its text root is `mission.free`). Once the three free valleys exist (`free-small`, `free-medium`, `free-large`), free building means those: the free-building briefing offers the size as three buttons, like the difficulty. Give `MissionDef` a `hidden` mark, set it on `dev`, and let no menu, title picture or campaign order show a hidden mission. (done, first integration package)
- **No test may depend on which mission comes first.** The browser tests (`tests/e2e/play.spec.ts`, `panels.spec.ts`, `smoke.spec.ts`) and the in-game self-test (`src/app/selftest.ts`) start the mission they need by its id (`dev`) through the test hook. Since the campaign's missions were registered, `[data-mission]`.first() is the guided village, which starts without homes: that is why "a refused spot says why" and "a building card opens on a tap" find no home. One test keeps going from the title through the first mission card by touch, and asserts only that the play screen appears. (done, first integration package)
- `tests/e2e/menus.spec.ts`, "a mission that is won ends on the end screen": it expected four goal lines and found seven once the real missions were registered. Count from the mission's own data. (done, first integration package)
- The back-button test now taps `[data-act="leave-sure"]` (done by the designer on 24 December 2026).
- `tests/unit/input/placement.test.ts` and `tests/unit/app/session.test.ts` ("takes back a painting") were put right by the designer on 24 December 2026: all 1,073 unit tests passed and the type check was clean at 12:05 UTC.

## From missions 1 to 4 (24 December 2026)

- Interface: the history card shows a mission's sources as paragraphs (`mission.<id>.sources`); `MISSION_SOURCES[id]` in `src/content/missions/sources.ts` holds them as a list, if a proper list reads better. (done, first integration package)
- Interface: while a building is being placed, say at how many cubits its ground floods ("This ground floods at 16 cubits"), so that a player can keep off the water's edge. (done, first integration package)
- Rules: a tutorial step that is complete when a building site is placed (today a step can wait only for a finished building, so the steps for the White Walls and the Step Pyramid are "read and continue"). (done, rules package)
- Tests: the tutorial texts name the bottom bar's labels (Homes, Food, Water, Materials, Crafts, Stores, Town, Gods, Works, Tools, More). Add a test that every label a tutorial text names in that way exists in the interface's table, so that a renamed label cannot strand a tutorial. (done, first integration package)
- Rules, for the package that follows the missions: in mission 3's high flood the test player still loses about 22 buildings, mostly homes at the water's edge. The first homes that `newGame` lays and the test player's homes should stand at least one tile back from the river wherever the bank is wide enough, leaving room for a dike. (done, rules package)

## From the interface package and missions 5 and 6 (24 December 2026)

- Documents: `docs/design/notes/core-play.md`, line 46, still says that dikes and canals need basin irrigation. They need no discovery (ruling of 24 December 2026).
- Rules: the common card "Copper for grain" offers copper from a trader, against the ruling on trade. It becomes a trader in a temple's service who offers an everyday good (rules package, with its words). (done, rules package)
- Rules: an expedition can be held back only by a discovery. Mission 5's boats from Tura should come with the casing stones; let an expedition also wait for a stage of a great work, if that is small (rules package). (done, rules package)
- Rules: mission 6 is easier for the test player on hard than on standard. Find out why (rules package). (done, rules package)
- Rules: `src/content/monuments.ts` was changed by a sitting that was cut off (the pyramid now takes 12,000 limestone, 300 granite, no gold and 120,000 days of labour; the great temple 60,000 days of labour). The pyramid's numbers were kept after play in mission 5; the great temple's are to be confirmed by mission 8.
- Interface: an alert at the top of the map can lie partly over the building that a card is about. Left as it is; for the review of the interface.
- Documents: the table of the test player's results in `docs/design/notes/missions.md`, section 1, is older than the test player; section 9.5 has the present results.

## From the historians (24 December 2026)

The designer's answers are in `designer-rulings.md`, "After the historians' first reports". Left to do, each by the package named:

- Texts (the guard and summary package): "Local court" for "Court of elders" everywhere; the notes `b.whiteWalls.h`, `b.granary.h`, `b.rockTomb.h`, `b.physician.h` and `b.obelisks.h` as corrected; the wording requests for `src/ui/game/text.ts` and `ui.en.ts`; one sentence on the About screen that the decisions put to the player are invented situations; mission 6's tutorial sentence "This town has nobody to ask for grain", which is untrue while a partner sells grain.
- Missions (the guard and summary package, once a mission can show a thing under another name): mission 6 shows its rock-cut tomb as "Governor's tomb".
- Mission 1 (its own package): a store pit, dried mud and a fishing place, with their own drawings.
- Rules (rules package): no gold in the sun temple's altar. (done, rules package)
- Research: the row in `egypt/05` that dated expeditions to Sinai "from the 3rd to the 20th Dynasty" had no source; it is now marked unverified.

## From missions 7 and 8, free building and mission 1's screen (24 December 2026)

- Rules (rules package): free building can be lost when ma'at stays at 3 or less for 90 days, a rule of the core that a mission cannot switch off. The designer's answer: a valley of one's own is not lost through ma'at; give a mission a way to say so. (done, rules package)
- Rules (rules package): mission 8's mastery goal of four homes of the fifth rank is never met by the test player, and in a trial the homes used the incense and jewellery that the great works needed. Show that a player can meet it, or change it. (done, rules package)
- Rules (rules package): in mission 8 the obelisks waited more than four years for granite. Find out why. (done, rules package)
- Rules (rules package): in the small valley on hard a flood of 18.3 cubits destroys 33 of 38 homes and the test player never rebuilds, because every worker left is tied to a workplace. Check that a person can free workers and rebuild; teach the test player to. (done, rules package)
- Texts (the guard and summary package): the note `b.greatTemple.h` should describe Amun's temple at Ipet-sut after ruling 1; mission 8 may show the great temple as "Temple of Amun" through its own names.
- Interface: `ui.size.free-small`, `-medium` and `-large` are no longer read (each valley has its own `.size` text) and can go. How a game with no main goal looks on screen has not been checked (the play-through package).
- Interface (done by the designer): a build category shows its familiar picture wherever the mission offers that building, and otherwise the first thing the mission offers; the interface's own text tables follow a mission's names; `MissionDef.drawAs` may name a good (`good:mudbrick`).
- Mission 1 (left as it is): the rank word "Town" is shown in mission 1 too if the village grows that far.

