# For the integration pass: requests gathered from the engineers' reports

The designer keeps this list. Each line is a change that fell between two packages: the engineer who saw the need did not own the file. Whoever integrates the app applies them, or says why not.

## From the play screen (24 December 2026)

- `src/app/contract.ts` (the comment on `Speed`) and `docs/design/notes/app.md` still say a day lasts 0.8 seconds. It lasts 0.9 (`DAY_MS = 900`).
- `tests/unit/app/session.test.ts`, "undo > takes back a painting", fails since the land was redrawn: its helper picks a tile where a road already stands. Find out whether a home is now wrongly allowed on a road tile (a fault in the core) or the test must pick an empty tile, and fix the right one.
- `src/ui/game/GroundCard.tsx` still filters out lines that carry a `fert` argument. The core no longer makes such lines: remove the dead code.
- The play screen's own words are in `src/ui/game/text.ts` under `play.*`. They may stay there; if they move into `src/content/text/`, `t()` becomes plain `tr`.

## From the history notes (24 December 2026)

- Show the notes where the player meets the thing: `b.<id>.h` on a building's card, `disc.<id>.h` on a discovery in the knowledge panel, `good.<id>.h` on a good in the stores panel, `note.forecast` on the nilometer's card, `note.floodNames` on the calendar panel. Folded away by default on a small screen ("History" opens it).
- The About screen shows `SOURCES` from `src/content/sources.ts` as its notes file describes, and `note.music` as the credit for the music.
- `b.sunTemple.d` in `src/content/text/core-land.en.ts` says "An open court and a squat obelisk", which rests on a line the research marks unverified. Use "A court with an altar and an obelisk of masonry".

## From the designer

- The copper icon shows an oxhide ingot, a shape the research knows only from a shipwreck of the late fourteenth century BC. Draw a plain lump or bar of copper (`src/art/icons-goods.ts`).
- Docks, ferries, the fishery and the nilometer should face the river. If the building table has no way to say so, turn the drawing towards the nearest water when it is placed.
- Smoke and pennants should move when motion is not reduced.
- The pictures in `docs/media/` show the old land and must all be retaken.

## From the land engineer (24 December 2026)

- `src/bots/duties.ts`, `src/bots/steward.ts` and `tests/unit/input/placement.test.ts` still named the removed discovery `basinIrrigation` when the land was finished (the test player's engineer may have dealt with the first two).
- `tests/unit/app/session.test.ts`, "takes back a painting": the spot probably lies in a grove on the bank now, and undo rightly restores the trees. Compare with the feature the tile had before the painting.
- A building that must stand by water still accepts a dry canal as water (`isWaterSource` in `src/core/commands.ts`). Designer's ruling: a canal is not water for placing. A fishery, a dock and a ferry need the river; reed cutters and papyrus makers need marsh; the nilometer needs the river.
- `docs/design/notes/core-play.md`, line 46, still says dikes and canals need basin irrigation.
- The fixture of the renderer's development page (`src/dev/fixture.ts`) and `scripts/dev/shot-render.mjs` are being brought up to date by the ground artist (see `art-ground.md`).

## From the panels (24 December 2026)

- Views the panels had to work out for themselves, which belong in the core: the past floods (year, peak, band) and the log; the rations a call-up costs each day (in the labour view); why a trade partner is closed (in the trade view).
- `checkCommand` for an expedition answers `busy` both when it is already away and when too few workers are free: give two reasons.
- The `play.standin.*` keys in `src/ui/game/text.ts` and `.raw-view` in `src/ui/theme.css` are left over from the stand-ins.
- `PANELS.history` is built but nothing opens it; the pause menu has its own history sheet. Keep one.
- In landscape two tests of `tests/e2e/play.spec.ts` find no home a finger can reach, because the first homes lie under the side buttons: start the camera so that the town centre is in the clear part of the map.

## From the menus (24 December 2026)

- `tests/e2e/play.spec.ts`, the back-button test: leaving now asks first, so tap `[data-act="leave-sure"]` after `[data-act="leave"]`.
- `scripts/dev/shot-app.mjs`: after the title's mission button it must also tap `[data-act="start"]`.
- `src/content/text/index.ts`: add the table of `src/content/text/ui.en.ts`, so that the key check sees the `ui.*` keys.
- Leaving a lost game saves it, so Continue on the title reopens a lost town. Do not keep a finished game (won or lost) as the automatic save.
- Goal sentences keep "(now 24)" after the goal is reached.
- Say in `src/core/types.ts` what `MissionDef.historyCards` holds.
- **Export and import of a save are not offered anywhere**, though the storage layer and the Android bridge have them and the design promises them. Add "Save to a file" and "Load from a file" to the pause menu's save and load sheets, with the refusal sentences that already exist.

