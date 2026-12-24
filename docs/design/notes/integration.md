# The first integration package: the loose ends of the interface

What fell between the play screen, the panels, the menus and the core's views, gathered in
`integration-todo.md`, and what was done about each. Written on 24 December 2026.

## What was done

Each line of `integration-todo.md` that this package finished carries "(done, first integration
package)" there. In short:

**Missions as the player sees them** (`src/app/missions.ts`, read by the menus, the lock rule and
"next mission" alike).
- `MissionDef.hidden` (in `src/core/types.ts`) marks a mission that no player is shown; the
  development mission (`dev`) carries it. It can still be started by its id.
- A valley for free building is any mission that is not hidden and whose id begins with "free".
  The campaign is everything else that is not hidden, in `order`.
- The title shows "Free building" only when the content has such a valley. Its briefing offers the
  valleys as a choice of size beside the difficulty, remembers the last choice on the device
  (`freeChoice` in the storage) and starts the chosen one. With one valley no choice is shown.
- A valley's word for its size is the first of these that has text: `<text root>.size`,
  `mission.<id>.size`, `ui.size.<id>`; otherwise its title. The three shipped valleys share one text
  root, so the interface's own table holds "Small", "Medium" and "Large" under their ids.

**Tests that do not depend on the campaign.**
- `?hooks=1` adds `window.__nileApp.start(missionId, difficulty)`: the same call as the briefing's
  Start button, with the game's sentence as the answer if the mission cannot be made.
- `tests/e2e/helpers.ts` has `startDev` (the development mission by its id) and `sampleMissions`
  (replaces the page's missions by copies of the development mission: three of a campaign and up
  to three free valleys). Every browser test that needs a town uses the first; the tests of the
  menus use the second. One test goes from the title through the first mission card and its
  briefing by touch and asks only for the play screen.
- The self-test plays `dev` by its id. The goal lines on the end screen are counted from the
  mission in play.
- The three screenshot scripts take the port (a bare number or `--port`) and the folder (`--out`),
  start `dev` by its id and let the test player keep the town for two and a half to three years.
  `shot-menus.mjs` replaces the page's missions by samples, three free valleys among them.

**The core's new views** (`tests/unit/core/c4-views.test.ts`; nothing else in the core changed).
- `floodRecord(s, ctx)`: the past floods (year, peak, band, tone); `floodBand(peak)`.
- `logView(s, ctx, limit)`: the newest events first, each with its date, and how many are older.
- `labourView().callUpCost`: hands at the great works, the rations they eat today, hands to a
  ration, and what a call-up all year costs in ma'at.
- `tradeView().partners[].closed` and `.needs`: no dock, dock without workers, or boats not known.
- An expedition refused with `busy` also carries `busyWith: 'away' | 'noHands'`, from
  `checkCommand`, `applyCommand` and the trade view.
- The calendar, log, labour and trade panels read these and no longer work them out.

**History notes where the player meets the thing** (`src/ui/history.tsx`): on a building's card
(the nilometer's also has the note on the forecast), under a discovery, under a good in the stores
panel, and on the calendar panel (the names of the floods, the forecast). Folded away behind
"History" on a phone; open from the start on a screen of 700 by 700 or more. A note that opens is
brought into view, and a card that grows keeps its building in view. About shows the list of
sources and the credit for the music. There is one history sheet: the mission's card, which the
briefing, the pause menu and the register of panels all draw.

**Saves.** A mission that has ended, won or lost, is never written to the automatic save, and what
was written of it before goes when it ends: Continue cannot reopen a finished town. "Save to a file"
and "Load from a file" stand on the pause menu's save and load sheets, through the storage layer
and the native bridge, with the refusal sentences that existed (`ui.save.why.*`).

**Small things.** The placing bar says at what flood the spot goes under and, at the water's edge,
"No room for a dike on the river side."; the flood lens's legend says that pale ground stays dry at
this height; the reach lens's legend says how slowly people cross a flooded road and flooded reeds,
and stands before the list of services; the play screen opens with the town centre in the middle of
the part of the map that nothing covers, on its side as upright (`src/ui/game/clear.ts`); a goal
that is reached loses its "(now 24)" (`src/ui/goals.ts`); a mission's own sources show as a list on
its history card; a unit test checks that every bottom-bar label a guide names exists; the
stand-ins' leftovers and the `fert` filter are gone; a day is 0.9 seconds in the contract's comment
and in `app.md`; `b.sunTemple.d` and `goal.exports` read as the designer asked.

## Decisions

1. **One `busy`, told apart beside it.** The request was two reasons instead of one. A second
   `WhyNot` would have changed what the test player and every existing reader of `busy` sees, and
   this package may only add to the core. So `busy` stays and `busyWith` says which of the two it is.
2. **The size of a valley has three places to come from** (above). The design named one
   (`<text root>.size`); the shipped valleys share a text root, so one more step was needed.
3. **A history note is folded on a phone and open on a large screen.** "Small" is anything under
   700 by 700 CSS pixels.
4. **The reach lens's legend stands above its list of services.** Below it, a phone showed eleven
   buttons and no legend without scrolling.
5. **The play screen's own words stay in `src/ui/game/text.ts`.** The list allowed either; moving
   some 180 keys while the mission texts are being written would have gained nothing.
6. **Lines of the list that the designer had already done** (the back-button test, the two unit
   tests that named `basinIrrigation` or picked a taken tile) are left as the designer marked them.
7. **A refused spot says why and nothing else.** The placing bar's second line (the flood that
   covers the spot, and the dike) shows only for a spot that may be built on.
8. **A browser test moves the map when it must.** A phone on its side shows a strip of the valley
   about five tiles high, so a test that needs a field or a spot at the river first brings one into
   view (`reachTile` in `play.spec.ts`), as a player would.

## Left, and why

- **The second half of one line of the list:** "Homes that lose a physician or a court" asks for a
  test, a road across the channel and a sentence in the reach lens. The sentence is in; the rest is
  rules and the test player, for a later package, so the line is not marked.
- **Rules, numbers, missions, the test player, art, sound and the pictures in `docs/media/`:** not
  this package's (the "no workers" alert, the granary's room, `isWaterSource`, a tutorial step that
  waits for a building site, the copper icon, buildings facing the river, moving smoke).
  `docs/design/notes/core-play.md` line 46 (dikes and canals needing a discovery) is not this
  package's file either.
- **`tests/unit/core/c3-text.test.ts`** failed at the start of this sitting on the texts of missions
  5 to 8 and of the free valleys' partners and expeditions, which another engineer was writing. It
  passed at the end (925 of 925 unit tests in app, input, ui and core, 15:53 UTC); nothing was done
  about it here.
- **An alert can lie over the building a card is about.** The card brings its building into the
  part of the map between the bars, and the alerts hang over the top of that part. The building is
  seen beside or below the alert in every picture taken, so it was left.
- **The side sheet in landscape is short**: every panel scrolls there.
  Unchanged from the panels' notes.
- **Not checked on an Android device.** Everything here was seen in Chromium at phone sizes.

## How to check

```
npx tsc --noEmit
npx vitest run tests/unit/app tests/unit/input tests/unit/ui tests/unit/core
npx playwright test -c <a private copy of playwright.config.ts with its own port, dist and outputDir>
node scripts/dev/shot-app.mjs 5221 --out <folder>      # also shot-panels.mjs and shot-menus.mjs
```

The repository's own Playwright configuration empties `test-results/` and uses port 4173 and
`dist/`; while others work in the same checkout, use a private copy.

## Progress

One line for each step as it is finished: what works and passes, and what is left of it. Whoever
takes this up after an interruption begins where the lines end, after running the tests they name.

- Start of the second sitting (24 December 2026, 15:25 UTC). The first sitting had been cut off
  without notes. Found standing: `npx tsc --noEmit` with one error (the `Ghost` type imported from
  the wrong file in `tests/unit/ui/placing.test.ts`, put right); the unit tests of app, input, ui
  and core passing but for `c3-text` (texts of missions 5 to 8 and the free valleys, which another
  engineer is writing); 87 of 92 browser tests passing.
- Steps 1 and 2 (the hidden mark, free building): in the code and unit-tested
  (`tests/unit/app/missions.test.ts`, `tests/unit/ui/menus.test.ts`). Nothing left.
- Step 3 (tests start a mission by its id): the hook `window.__nileApp.start(id, difficulty)`, the
  helpers in `tests/e2e/helpers.ts` and the self-test are in place. Left when this line was written:
  the three screenshot scripts still started the first mission by touch.
- Browser tests: 92 of 92 pass with the private configuration (the second run, 15:37 UTC; the
  first had 87), after two repairs to the tests themselves: on a phone held sideways three tests found no
  tile to touch (the map shows a strip five tiles high; `reachTile` in `play.spec.ts` now moves the
  map to the nearest such tile), and the calendar test opens the folded history note before it
  reads it.
- Step 3, the screenshot scripts: `shot-app.mjs`, `shot-panels.mjs` and `shot-menus.mjs` take the
  port (a bare number or `--port`) and the folder (`--out`), and start the development mission by
  its id. Left when this line was written: to run them and look at the pictures (step 5).
- Step 5 (looking at it): all three scripts run on port 5221 with the development mission after
  two and a half to three years; 54 pictures of the play screen, 51 of the panels and 90 of the
  menus were taken, and 29 of them looked at in three rounds. Put right: a card's building slipped
  under the card when its history note was opened; a note opened at the foot of a sheet opened out of
  sight; the reach lens's legend lay under eleven buttons; a refused spot also told of floods and
  dikes. Left when this line was written: the last
  full run of every check (step 6), the notes and the marks in the list.
- Step 4 (the list): every line that concerns the interface, the app layer, the browser tests or
  the core's views is done and marked in `integration-todo.md` (25 lines). Left: the lines named
  under "Left, and why" above.
- Notes: this file, and a section "After the first integration package" at the end of `app.md`,
  `ui-play.md`, `ui-panels.md` and `ui-menus.md`.
- Step 6 (everything together, on the last state of the code, 16:05 UTC): `npx tsc --noEmit` shows
  no error in any file; `npx biome check` is clean on the 90 files of this package; 925 of 925 unit
  tests pass in app, input, ui and core; the browser tests pass 92 of 92 twice over with the private
  configuration. Nothing of this package is left open; what was left on purpose is under "Left, and
  why".
