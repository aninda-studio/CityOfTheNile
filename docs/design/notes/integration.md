# The first integration package: the loose ends of the interface

What fell between the play screen, the panels, the menus and the core's views, gathered in
`integration-todo.md`, and what was done about each. Written on 24 December 2026.

## Progress

One line for each step as it is finished: what works and passes, and what is left of it. Whoever
takes this up after an interruption begins where the lines end, after running the tests they name.

- Start of the second sitting (24 December 2026, 15:30 UTC). The first sitting had been cut off
  without notes. Found standing: `npx tsc --noEmit` with one error (the `Ghost` type imported from
  the wrong file in `tests/unit/ui/placing.test.ts`, put right); the unit tests of app, input, ui
  and core passing but for `c3-text` (texts of missions 5 to 8 and the free valleys, which another
  engineer is writing); 87 of 92 browser tests passing.
- Steps 1 and 2 (the hidden mark, free building): in the code and unit-tested
  (`tests/unit/app/missions.test.ts`, `tests/unit/ui/menus.test.ts`). Nothing left.
- Step 3 (tests start a mission by its id): the hook `window.__nileApp.start(id, difficulty)`, the
  helpers in `tests/e2e/helpers.ts` and the self-test are in place. Left when this line was written:
  the three screenshot scripts still started the first mission by touch.
- Browser tests, first full run of this sitting: 92 of 92 pass with the private configuration (16:05
  UTC), after two repairs to the tests themselves: on a phone held sideways three tests found no
  tile to touch (the map shows a strip five tiles high; `reachTile` in `play.spec.ts` now moves the
  map to the nearest such tile), and the calendar test opens the folded history note before it
  reads it.
- Step 3, the screenshot scripts: `shot-app.mjs`, `shot-panels.mjs` and `shot-menus.mjs` take the
  port (a bare number or `--port`) and the folder (`--out`), and start the development mission by
  its id. Left when this line was written: to run them and look at the pictures (step 5).
