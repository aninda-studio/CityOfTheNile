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
