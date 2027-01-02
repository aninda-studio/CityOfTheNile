# App layer: notes

The layer under the interface: the running session, saves, settings, progress, the bridge to
Android, touch gestures, the placing and painting controller and the self-test. Written against
`docs/design/03-interface.md`, section 7 of the technical design, `src/app/contract.ts` and
`src/render/types.ts`, 24 December 2026.

Files: `src/app/session.ts`, `storage.ts`, `native.ts`, `settings.ts`, `progress.ts`, `selftest.ts`;
`src/input/gestures.ts`, `placement.ts`. Tests: `tests/unit/app/*.test.ts`,
`tests/unit/input/*.test.ts` (158 tests, no browser needed).

## Putting it together (for `main.tsx` and the play screen)

```ts
const native = getNative();                        // hangs window.__nile, reads the insets
const storage = createStorage(undefined, native);  // the device's localStorage
const settings = createSettings(storage);          // applies itself to the page and the phone
const progress = createProgress(storage);
const session = createSession(CONTENT, { storage, settings, progress, now: () => Date.now() });
saveInBackground(session, native);                 // autosave when the app leaves the screen
native.onPause(() => audio.suspend());
native.onResume(() => audio.resume());
settings.subscribe((s) => audio.setVolumes(s.music, s.sound));
session.onFx((fx) => audio.fx(fx));

// The play screen, every animation frame:
session.advance(dtMs);
renderer.render(s, ctx, { ..., ghost: placement.ghost(), dayFraction: session.dayFraction() });

// The self-test (?selftest=1), once the play screen can draw:
runSelfTest(session, () => drawOneFrame());
```

## What each file offers

| File | Exports | Notes |
|---|---|---|
| `session.ts` | `createSession(content, deps): Session`, `fastForward(session, days)`, `lastProblem(session)`, `saveInBackground(session, native)`, `DAY_MS`, `MAX_DAYS_PER_ADVANCE`, `NOTIFY_MS` | Exactly the contract's `Session`; the extras are functions that take the session |
| `storage.ts` | `createStorage(store?, native?): GameStorage`, `createMemoryStore()`, `deviceStore()`, `saveInfo`, `SAVE_SLOTS`, types `SaveProblem`, `StorageVerdict`, `LoadResult`, `SlotStatus` | `list()`, `slots()`, `info`, `save`, `load`, `remove`, `exportSave`, `importSave`, `exportText`, `importText`, `readJson`, `writeJson` |
| `settings.ts` | `createSettings(storage, apply?): SettingsStore` (`get`, `set(patch)`, `reset`, `subscribe`), `applySettings`, `cleanSettings`, `LARGE_TEXT_CLASS`, `REDUCED_MOTION_CLASS` | |
| `progress.ts` | `createProgress(storage): ProgressStore` (`get`, `recordWin`, `recordGame`, `reset`, `subscribe`), `missionOpen(content, progress, id)`, `bestWin`, `winOf` | |
| `met.ts` | `createMet(storage): MetStore` (`has(kind)`, `meet(kind)`, `subscribe`), `cleanMet` | Which kinds of beasts and birds the player has ever tapped. Kept on the device under `nile.beasts`, not in a saved game: it goes with the player from valley to valley |
| `native.ts` | `getNative()`, `createNative(env?)`, types `Native`, `NativeBridge`, `NileHooks`, `Insets`, `HapticKind` | `pushBack`, `onPause`, `onResume`, `onInsets`, `haptic`, `keepScreenOn`, `exit`, `exportFile`, `importFile` |
| `gestures.ts` | `createRecogniser(options?)`, `attachGestures(element, handlers, options?)`, `dispatchGestures` | Positions are CSS pixels relative to the element, as `MapRenderer.tileAt` and `zoomAt` take them |
| `placement.ts` | `createPlacement(session): PlacementController`, `lineOfTiles`, `PLACING_FLOOD_CUBITS` | `view()`, `ghost()`, `pickBuilding`, `pickPaint`, `aim`, `strokeStart/To/End/Cancel`, `setMoveMode`, `confirm`, `cancel`, `undo` |
| `selftest.ts` | `runSelfTest(session, renderFrame): Promise<SelfTestReport>` | Writes the one `NILE_SELFTEST` line |

## Decisions where the design left room

### The session

- **The clock.** A day lasts 900 ms (`DAY_MS`) divided by the speed. `advance(dtMs)` steps at most three days a
  call; days still owed after that are forgiven, so a frame that took seconds (or a return from the
  background) costs three days at most. A frame time that is negative or not a number counts as
  nought.
- **A decision card holds the clock** (interface design, "Things that interrupt"): while
  `state.events.cards` is not empty, `advance` steps no day, whatever the speed. The speed is not
  changed by that, apart from the drop to 1 below. Answering the card (the `card` command) lets the
  days run again. The interface must therefore always show a waiting card.
- **Slowing down.** When a card arrives, or a `hunger`, `strike` or `floodDamage` alert that was not
  showing the day before, the speed drops to 1 if it was 3 or 8 and `autoSlow` is on. An alert that
  stays is not news: the player may speed up again.
- **The end.** When the outcome turns to won or lost the speed becomes 0. A won mission may be
  played on (`setSpeed`), and a mastery goal reached later is noted in the progress too; a lost one
  stays at speed 0. `start` and `load` begin at speed 1, or at 0 if the loaded game is already over.
- **Telling the interface.** `subscribe` listeners are called at once after a command, a change of
  speed, a start, a load, an undo and a leave; at once when a card, a serious alert or the end of the
  mission arrives; and otherwise at most every 200 ms of `advance` time while days pass. `rev()`
  also grows on a change of speed, so that a hook keyed on it redraws the speed control.
- **Effects.** After every day and every command each entry of `s.fx` goes to the `onFx` listeners
  once, in order, and the list is emptied. Effects from before play began (the first flood of
  `newGame`) are dropped without being delivered. A listener that throws is reported with
  `console.error` and does not stop the day.
- **Saving by itself.** To the automatic slot when the season changes (four times a year: the five
  extra days count), on `leave()`, and, with `saveInBackground`, when the app goes to the
  background. A refused autosave is silent; `lastProblem(session)` says why.
- **Undo** keeps the serialised game from just before the last successful `place` or `paint` (about
  1.4 ms on a full-size map on a desktop) and puts it back **into the same state, context, map and
  building objects** and the same typed arrays, so nothing that holds them goes stale: for the
  painted land and for the living town an undo is a change of the map like any other, and
  everybody goes on with what they were at. (Until 30 December 2026 the map was a new object after
  every undo; the whole land was then laid out anew and the town began its day again.) The map's
  three change counters are moved forward, not back, so the renderer redraws. It is refused once a
  day has passed, and also after
  any other successful command (a card answered, an order of work changed), because putting the
  snapshot back would take that back too.
- **Refusals.** `start` lets the `Error` of `newGame` through: its message is a sentence for the
  player. `load` and `save` return false; `lastProblem(session)` then gives `{ why, message }`,
  where `message`, if not null, is the sentence from `deserialize`.
- **`fastForward(session, days)`** steps days at once with everything a day brings (effects, the
  autosave, the end of the mission) but is not held by a card and ignores the speed. It stops at a
  lost mission and returns the days played.

### Saves

- One key per slot, `nile.save.<slot>`, holding `{ app: 'nile', format: 1, info, game }`; the
  settings under `nile.settings`, the progress under `nile.progress`. An exported file is the same
  record as text, named `nile-<mission>-day<day>.json`.
- **A device that keeps nothing** (no localStorage, or one that refuses a trial write): every write
  is refused with `unavailable` and `storage.available` is false. There is no silent stand-in in
  memory: a save that vanishes when the app closes is worse than a refusal, and the self-test fails
  on such a device, which is what the emulator job should see if the WebView's storage is ever
  switched off. The game itself plays on; settings last until the app is closed.
- **Refusals** carry one of `empty`, `damaged`, `tooNew`, `full`, `unavailable`, `cancelled`, and
  the core's own sentence where it gave one. `tooNew` covers both a record of a later app and a game
  of a later save format.
- The save list (`list()`, `slots()`) reads only the record's `info`, not the game, so a save whose
  game is damaged is still listed and can be deleted; loading it is refused.
- **Import** takes an export file or a bare game as `serialize` writes it. The game is rebuilt
  before anything is written, and the list entry is filled from the game itself, not from what the
  file claims. A refused import leaves the slot as it was.

### Settings and progress

- Large text and reduced motion are the classes `large-text` and `reduced-motion` on the document
  element. Vibration and the screen lock go through the bridge. The volumes are for the audio engine
  to follow through `settings.subscribe`.
- Progress keeps the best result for a mission: the harder difficulty wins whatever the years; at
  the same difficulty the fewer years are kept; a mastery goal once reached stays reached. `years`
  is the game year in which the mission was won.
- The contract's `Progress` has room for wins only, so a lost mission stops the clock and is not
  written anywhere.

### The bridge

- `window.NileNative` is never declared on the global `Window` type, to avoid clashing with anyone
  else's declaration; the file reads it through its own `NativeHost` type.
- Pause and resume are reported once each even though Android and the page (`visibilitychange`,
  `pagehide`) both report them. In a browser the page's own events stand in for Android's.
- Insets: `setInsets` writes `--inset-top`, `--inset-right`, `--inset-bottom` and `--inset-left` in
  pixels on the document element. In a browser they are not written at all, so the style sheet
  should use `var(--inset-top, env(safe-area-inset-top))`.
- `haptic(kind)` is silent while the vibration setting is off (the settings store switches it). In
  a browser it uses `navigator.vibrate` where there is one.
- There is no call that opens a web address: the game has no links out, and the Android side refuses any address that is not its own (removed on 25 December 2026 after the review of the shell).
- Export and import: one request of each kind at a time; a new request gives up the one before
  (false, or null). An imported file arrives as base64 and is read as UTF-8.

### Gestures

- A tap: one finger, up within 500 ms, never more than 10 CSS pixels from where it came down.
  A touch held longer does nothing.
- A drag begins when the finger passes those 10 pixels; the first `pan` carries the whole distance
  from the start, so the map does not lag behind the finger.
- Any number of fingers: the map moves with their centre and zooms with their mean distance from
  it. A finger added or lifted causes no jump. Once a second finger has come down, the touch is
  never a tap or a stroke, even after one finger lifts.
- Painting on: the first finger sends `paintStart`, `paintMove`, `paintEnd`. A second finger, a
  cancelled pointer, or painting switched off under the finger sends `paintCancel`, and the
  controller drops the stroke whole.
- The wheel zooms about the pointer, by at most a factor of 1.5 an event.
- `attachGestures` sets `touch-action: none` on the element and captures the pointer, so a drag
  that slides onto a bar keeps moving the map. Only the main mouse button counts.

### Placing and painting

- **The ghost follows `aim(tx, ty)`**, the tile at the middle of the map: the play screen calls it
  whenever the camera moves, and after a tap (`renderer.centreOn`, then `aim`). The building is
  centred on that tile; the ghost's `x`, `y` are the north-west tile of the footprint.
- `ghost()` and `view()` work their checks out again only when the session's `rev()` or the hand
  has changed, so both may be called every frame.
- `view().reason` and `view().warning` are text keys (`why.terrain`, `warn.floodRisk`) ready for
  `tr`. Only the first warning is given: the bar has one line.
- After a confirmed building the same building stays in hand; after a confirmed painting the tool
  stays in hand with no marks. `cancel()` puts everything down.
- **Undo**: in painting, the stroke under the finger, else the last finished stroke, else (no marks
  left) the last thing confirmed today through `session.undo()`. In placing, `session.undo()`.
- **A stroke** joins its points with tiles that share an edge, so a fast finger leaves no gaps in a
  road or a dike. A tile is counted once however often it is crossed.
- **Clearing asks first**: `view().asks` counts finished dike and canal tiles among the marks. With
  any, `confirm()` does nothing and returns `ask: true`; the interface asks the player and calls
  `confirm(true)`.
- When the mission is left or another game is loaded, what was in hand is put down.
- `PLACING_FLOOD_CUBITS` (16) is the flood shown faintly while placing; the play screen passes it
  to the renderer.

### The self-test

- Plays the mission with the lowest `order` at standard difficulty for 730 days with its own
  script: four homes, a fishery and a granary on the first day; 60 field tiles on ground an ordinary
  flood waters; more homes, a second fishery and a second granary later; the first payable answer
  to any card. Spots are the nearest to the town centre that `checkPlacement` allows, with ground a
  flood would reach, a spot far from a store and a home without water taken only for want of
  better. A building or tool the mission does not allow is skipped.
- Every 30 days it looks for numbers that are not numbers and counts below nought, draws a frame
  through the function it is given and waits for the browser to show it. At the end it saves to the
  **automatic slot**, loads it and compares the two games as text.
- It begins when the map shows the new game, 60 seconds at most: before its first picture the graphics chip has to
  learn how to paint, for which the old renderer of the Android emulator needs half a minute.
- The verdict waits until the loaded game is on the screen with all its pictures, 10 seconds at most: a loaded
  game lies under a veil at first, and the emulator's check, which takes its picture two seconds after the
  verdict, once found nothing but the veil. Pictures still missing then are no fault; an empty map is one.
- It fails, with the reason in the line, on: a thrown error (from the game or from drawing), a
  broken number, a lost mission, a refused save or load, a loaded game that differs, a map that does not show the
  game, or more than 40 seconds of real time for the two years. It always writes exactly one line.
- On the development mission the village grows from 24 to 50 people; in Chromium on the machine
  that ran it, with the real renderer at 412 by 915, the whole test took under a second.

## Requests

- **`src/main.tsx` (its owner):** wire the app as in the first section. For `?selftest=1`, give
  `runSelfTest` the app's real session and a function that draws one frame of the play screen. The
  self-test overwrites the automatic save; on a tester's own device that is the price of testing
  the real storage. If that is not wanted, build its session on
  `createStorage(createMemoryStore())`.
- **Text tables (content):** sentences for `save.why.empty`, `save.why.damaged`, `save.why.tooNew`,
  `save.why.full`, `save.why.unavailable` and `save.why.cancelled`. I own no text file, so the app
  layer returns these codes and never a sentence of its own. Suggested wording: "Nothing is saved
  here.", "This save cannot be read.", "This save was made by a newer version of the game.", "The
  device has no room left for this save.", "This device does not let the game keep saves.", and
  nothing shown for `cancelled`.
- **`src/ui/theme.css` (play):** rules under `html.large-text` (text 20 per cent larger) and
  `html.reduced-motion`; `var(--inset-top, env(safe-area-inset-top))` and the like for the bars.
- **Play screen:** push back handlers in the order sheet, placing, pause menu
  (`native.pushBack(() => { if (placement.view().mode === 'idle') return false; placement.cancel(); return true; })`);
  call `binding.setPaint(placement.paintsWithOneFinger())` when the placement view changes; show a
  notice when `storage.available` is false.
- **Contract (`src/app/contract.ts`):** nothing must change. Two things it has no place for are
  offered beside it: why a save or load was refused (`lastProblem(session)`) and a lost mission in
  `Progress` (not recorded).

## Checked in a real browser

Once, by hand, in Chromium at 412 by 915 with a touch screen (a throw-away script, not in the
repository): saves and settings survive a reload in the real localStorage; an export arrives as a
download and comes back through the file picker; a tap, a drag, a pinch, a cancelled stroke and
the wheel are recognised from real pointer events; the self-test passes with the real renderer and
the placing ghost is drawn.

## Known gaps

- `attachGestures` and the browser's stand-ins for export and import are covered by unit tests with
  made-up elements only; the Playwright tests of the play screen will exercise them for real.
- Undo puts back the whole game as it was before the placement. Building ids are therefore used
  again after an undo; anything that remembers an id across an undo (a selected building) should
  let go of it when `session.rev()` changes.
- With two fingers moving at once the browser reports them one after the other, so a pinch arrives
  as small alternating pans and zooms that cancel out within the frame. Apply them to the camera as
  they come and draw once a frame.

## After the first integration package (24 December 2026)

See `integration.md`. What changed in the app layer:

- **`missions.ts`** (new): `isHidden`, `isFreeValley`, `campaign`, `freeValleys`, `nextMission`,
  and the free-building choice that is kept on the device (`freeChoice`, `readFreeChoice`,
  `rememberFreeChoice`). `progress.ts` asks it which missions count for the lock rule.
- **The automatic save holds a mission in progress only.** `save('auto')` answers false for a
  mission that has ended, and the automatic save of that same game is removed when it ends or is
  left; another game's automatic save is left alone.
- **Files.** `saveToFile(session)` and `loadFromFile(session)` beside the contract, on
  `exportGame` and `importGame` of the storage layer (the game in play, in no slot). A refusal is
  read with `lastProblem(session)`; `cancelled` means the player chose no file.
- **The self-test** plays the development mission by its id (`SELF_TEST_MISSION`).
- **The hook** `window.__nileApp.start(missionId, difficulty)` is set up in `main.tsx` and answered
  by `App.tsx` with the same call as the briefing's Start button.
- The sentences for `save.why.*` asked for under "Requests" exist as `ui.save.why.*` in
  `src/content/text/ui.en.ts`.