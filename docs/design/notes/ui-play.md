# The play screen: notes for the next engineers

Written on 24 December 2026. This covers the frame of the app, the play screen and the stand-ins for
the panels and menus (sections 1, 3 and 4 of `docs/design/03-interface.md`).

## What is where

| File | What it holds |
| --- | --- |
| `index.html`, `src/main.tsx` | The page and the start: builds the services and draws `App`. |
| `src/ui/App.tsx` | The switch between screens. It owns the one `Session`, the settings and the sound. |
| `src/ui/theme.css` | Every colour (from the art palette), the type scale, buttons, chips, sheets, insets, landscape rules. |
| `src/ui/hooks.ts` | `useSession`, `useView`, `useSettings`, `usePlacement`, `useBack`, `useLandscape`, `feedback`. |
| `src/ui/icons.tsx` | `ArtIcon` (a picture from the art cache) and `Glyph` (line drawings for controls). |
| `src/ui/sheet.tsx` | `Sheet`: the one kind of sheet. Bottom sheet upright, side sheet on the right in landscape. |
| `src/ui/game/` | The play screen: `PlayScreen`, `MapCanvas`, `TopStrip`, `Alerts`, `SideColumn`, `BottomBar`, `BuildSheet`, `PlacingBar`, `BuildingCard`, `GroundCard`, `LensMenu`, and the text table `text.ts`. |
| `src/ui/panels/`, `src/ui/menus/` | The registries (`index.ts`) and one small working stand-in per file. |
| `tests/e2e/smoke.spec.ts`, `tests/e2e/play.spec.ts` | The Playwright tests. |
| `scripts/dev/shot-app.mjs` | Screenshots of the play screen at three sizes. |

## For the panels engineer (`src/ui/panels/`)

Rewrite any file in the folder. Keep the component's name and its props, and keep `index.ts` as the
register: the play screen opens a panel by its `PanelId` and knows nothing else about it.

```ts
interface PanelProps {
  services: Services;
  close(): void;                              // closes the panel
  open(panel: PanelId): void;                 // shows another panel in this one's place
  showOnMap(tile: number): void;              // closes, moves the map to the tile, opens its card
  showLens(choice: Partial<LensChoice>): void; // closes and switches a lens on (or off with 'none')
}
interface DecisionCardProps { services: Services; card: CardView }
interface FloodReportProps { services: Services; report: FloodReport; close(): void; showOnMap(): void }
```

- `PANELS: Record<PanelId, FunctionComponent<PanelProps>>` covers calendar, labour, stores, maat,
  knowledge, trade, goals, log and history.
- A panel draws itself as a `Sheet` (`src/ui/sheet.tsx`) and reads the game with
  `useView(services.session, (s, ctx) => …)`. The sheet handles the back button, the close button
  and the scrim; a panel never registers a back handler of its own.
- `DecisionCard` is shown whenever `cardView` gives a card, over everything else on the play
  screen, and cannot be dismissed without an answer (`<Sheet locked>`). It answers with
  `session.command({ t: 'card', uid, option })`.
- `FloodReport` is shown once when a flood report arrives. `showOnMap()` closes it and shows the
  flood lens at the height that flood reached.
- `standin.tsx` holds what the stand-ins share and can be deleted when no stand-in is left.
- `GoalsPanel` already marks each goal as reached, failed or open; `LogPanel` shows log lines
  through `tr`. The others say only what they are for.

## For the menus engineer (`src/ui/menus/`)

```ts
interface MissionChoice { missionId: string; difficulty: Difficulty }
interface ScreenProps {
  services: Services;
  go(screen: ScreenId): void;   // shows another screen
  back(): void;                 // the screen this one was reached from
  choice: MissionChoice | null; // picked on the missions screen, for the briefing
  choose(choice: MissionChoice): void;
  start(missionId: string, difficulty: Difficulty): string | null; // null, or the sentence to show
  resume(slot: SaveSlot): boolean; // false: `lastProblem(session)` says why
}
interface PauseMenuProps {
  services: Services;
  close(): void;                    // the game runs on at the speed it had
  go(screen: ScreenId): void;       // settings; the game is kept, `back()` there returns to it
  openPanel(panel: PanelId): void;  // the history card
  leave(): void;                    // saves to the automatic slot, ends play, shows the title
}
interface TutorialCardProps { services: Services; view: TutorialView }
```

- `SCREENS: Record<Exclude<ScreenId, 'play'>, FunctionComponent<ScreenProps>>` covers title,
  missions, briefing, end, settings and about. `PauseMenu` and `TutorialCard` are exported beside it.
- The app handles the back button on every menu screen (it calls `back()`; from the title it lets
  Android leave). A menu screen never registers a back handler.
- The play screen stops the clock while the pause menu shows and puts the speed back on `close()`.
- The tutorial card sits above the bottom bar. `view.point` names the control to point at; the play
  screen marks every such control with `data-point` (list below) and puts the current one on the
  screen's root as `data-point-at`.
- The tests find their way with these marks; keep them or change `startMission` in
  `tests/e2e/play.spec.ts`: `data-mission="<id>"` on the button that picks a mission,
  `data-act="missions"` on the title, `data-act="start"` on the briefing, `data-sheet="pause"` on
  the pause menu (the `name` prop of `Sheet`), `data-act="leave"` in it.

## How the play screen works

- **One open thing at a time.** `PlayScreen` holds one `Open` value: the build sheet of a category,
  the tools, the lens menu, a building card, a ground card, a panel, the pause menu, the flood
  report or the question before clearing. Opening one closes the other.
- **The map.** `MapCanvas` makes the renderer, and on every frame calls `session.advance(dt)` and
  `renderer.render(...)`. Gestures come from `src/input`; `binding.setPaint` follows
  `placement.paintsWithOneFinger()`, and `placement.aim()` is called whenever the camera moves.
  The ghost stands in the middle of the part of the map that no bar or sheet covers, not in the
  middle of the canvas, so that it is never under a control.
- **A tap** on a building opens its card; on empty ground the ground card; with a card open, a tap
  on empty ground closes it. While placing, a tap sends the ghost to that tile.
- **A tap on a person or a beast** opens the card of that one (`BeingCard`): its kind, what it does at this moment and
  why, whose it is, its age and temper, and one thing known of its kind with the work that says so. The card asks three times a
  second what its subject is doing, and a soft mark on the map goes with it. How far a tap may miss a body depends on the
  place (`near.ts`): 6 CSS pixels on a building, 12 on fields and works, 20 on open land. So a house opens its own card though
  the yard before it is full of geese. The sentences are chosen in `being-words.ts` from `src/content/text/life.en.ts`.
- **Back button**, the first that applies: the top sheet closes; placing is cancelled; the pause
  menu opens. `useBack(native, handler, rank)` keeps the interface's handlers in ranks (`'sheet'`
  above `'screen'` above `'frame'`), the newest first within a rank, behind one handler on the
  native stack. Handlers are added and removed in step with the page (a layout effect), so a second
  press straight after the first is never used up by a sheet that has already gone. The Escape key
  stands in for the back button in a browser.
- **Sound** is made in `App.tsx` (`useAudio`): unlocked on the first touch, silent when the app is
  hidden, volumes from the settings, every `Session.onFx` to `audio.fx`, the scene from the play
  screen (season, how high the flood stands, how close the camera is, ma'at, paused or not), and `feedback(services, sound, haptic)` for taps,
  sheets, placing and refusals.
- **Settings** put `large-text` and `reduced-motion` on `<html>`; `theme.css` answers both.
  `--inset-*` are set by the native bridge and fall back to `env(safe-area-inset-*)`.
- **No fertility anywhere.** The lens menu offers none, flood, water and reach. The ground card has
  one meter, for how moist the soil is.
- **Reach lens.** It offers only the kinds of reach the mission has: those of buildings that are
  offered or standing, and water.
- **Placing bar.** Cancel on the left, confirm on the right, the reason beside a confirm that is
  switched off, undo, and the Move switch while painting. A second line says at what flood height
  the ghost's ground goes under water ("Under water in a flood of 17 cubits or more."); it takes
  the place of the general flood warning, which says less.
- **Notices.** A lost mission shows the sentence of `hud.lossReason`; a failed goal is marked in the
  goals panel; alerts go through `alertLine`; a plain notice says when the game cannot be saved
  (`storage.available` is false).

## Text

Every sentence of the play screen and the stand-ins is in `src/ui/game/text.ts`, under keys that
begin with `play.`. `t(key, args)` looks there first and otherwise calls `tr`. No key of the shared
tables begins with `play.` (checked on 24 December 2026), so the table can be moved into
`src/content/text` as it stands.

## Marks the tests and the tutorial rely on

- `data-screen="play"` on the play screen's root, with `data-mode` (idle, building, painting) and
  `data-point-at`.
- `data-sheet="<name>"` on every sheet: `build`, `tools`, `lens`, `building`, `ground`, `more`,
  `pause`, `ask-clear`, `decision`, `flood-report`, `being`, `panel-<id>`.
- `data-bar="build"` and `data-bar="placing"` on the two bottom bars.
- `data-point`: `chip.season`, `chip.river`, `chip.people`, `chip.food`, `chip.maat`, `chip.goals`,
  `cat.<category>`, `tools`, `more`, `lens`, `menu`, `speed`, `confirm`.
- `data-building="<id>"`, `data-tool="<tool>"`, `data-lens="<lens>"`, `data-speed="0|1|3|8"`,
  `data-panel="<id>"`, `data-option="<n>"`.
- `data-act`: `cancel`, `confirm`, `undo`, `move`, `demolish`, `demolish-sure`, `keep`, `pause`,
  `link`, `show-flood`, and those of the menus.
- `data-status="good|warn|bad"` on the placing bar's line; `data-flood-at` on its flood line.
- `data-being="<kind>"` inside the card of a person or a beast.
- `data-selftest="running|pass|fail"` on the self-test line.

## Test hooks

- `?hooks=1` puts `window.__nileApp = { services, map }` on the page. `map()` gives the map's handle:
  `screenOf(tx, ty)`, `showTile`, `aim`, `drawFrame` and `renderer`. Only the tests use it.
- `?selftest=1` runs `runSelfTest` with the real renderer and writes the result on the page. It
  keeps its saves in memory (`createStorage(createMemoryStore())`), so the player's automatic save
  is left alone; a test checks that.
- `window.__nile.onBack()` is the native back button.

## Running the checks

```
npx vite build                      # the tests run against dist/, so build first
npx playwright test --trace off     # both projects: upright and landscape
node scripts/dev/shot-app.mjs       # PNGs in test-results/app/ (--size small|portrait|landscape, --only a,b)
```

- Playwright empties `test-results/` when it starts, the screenshots included. Take them afterwards.
- If a Playwright run is cut short, its preview server (`vite preview` on port 4173) can be left
  running and the next run will then test the old build. Look for it before blaming a test.
- Touches in the tests go through the browser's own touch handling. A finger is blunt: the browser
  gives a touch that lands a few pixels from a button to that button. `findTiles` therefore only
  returns tiles with nothing but the map for 24 pixels around.
- The measure test opens nine states at 360x740 and at 915x412 and checks that every control is at
  least 48 by 48 CSS pixels, that none overlap and that none leave the screen. It does not check
  the 8 dp gap between targets.

## Decisions, and where this departs from the design

1. The sound engine is made in `App.tsx`, not `main.tsx`, so that one component owns its whole life.
   `AppParts` is `Services` without `audio`.
2. The text lives beside the play screen (see Text above) because `src/content/text` is not this
   package's to write.
3. The ghost is aimed at the middle of the uncovered part of the map (see above).
4. In upright, the lens and menu buttons and the speed control are hidden while a sheet is open:
   they would lie half under it. In landscape the sheet is at the side and they stay.
5. The people chip shows the number of people with "12 free" beneath it; at 360 px there is no room
   for both numbers in full.
6. The flood-height line takes the place of the general flood warning on the placing bar.
7. A day now lasts 900 ms (`DAY_MS` in `src/app/session.ts`, the designer's ruling of
   24 December 2026). The clock tests in `tests/unit/app/session.test.ts` are written in terms of
   `DAY_MS` and no longer assume a figure.
8. `useBack` orders handlers by rank rather than by the order of drawing. Preact runs the effects
   of an inner component before those of the one that holds it, so the plain native stack would
   have put a sheet drawn together with its screen below the screen.

## Asked of others

- **App**: the comment on `Speed` in `src/app/contract.ts` says "days per 0.8 seconds", and
  `docs/design/notes/app.md` says a day lasts 800 ms. Both are 900 now.
- **Content**: take the `play.*` table of `src/ui/game/text.ts` into the shared tables when
  convenient. The About screen still needs the credits line for sound that
  `docs/design/notes/audio.md` asks for, and the `save.why.*` sentences that
  `docs/design/notes/app.md` names.
- **Core**: dikes and canals are refused with `why.needsDiscovery` ("You need a discovery first"),
  which does not say which discovery. A sentence that names it would serve the player better.
- **Panels and menus**: keep the marks listed above, or change the tests with them.

## Known limits

- None of those listed here before remain: the `fert` filter in `GroundCard` and the stand-ins
  with their words and styles were removed by the first integration package.

## After the first integration package (24 December 2026)

See `integration.md`. What changed on the play screen:

- **Test hook.** `window.__nileApp.start(missionId, difficulty)` starts a mission by its id and shows
  the play screen, as the briefing's Start button does; the answer is null or the game's sentence.
  The tests and `scripts/dev/shot-app.mjs` start the development mission (`dev`) that way.
- **Where the map opens.** `meet()` in `MapCanvas.tsx` puts the town centre in the middle of the
  largest part of the map that nothing of the interface covers (`clear.ts`: the strip, the alerts,
  the side buttons, the speed control, the guide's card and the bar are cut away one after another).
- **The placing bar** has a second line: "Under water in a flood of N cubits or more", with "No
  room for a dike on the river side." when the building would touch the river (`floodUnder`,
  `touchesRiver` in `PlacingBar.tsx`). The marks are `[data-flood-at]` and `[data-no-dike]`.
- **History notes** (`src/ui/history.tsx`, `[data-history-note]`, button `[data-act="history-note"]`)
  stand at the foot of a building's card. When one opens, the card grows and the map is asked again
  to keep the building in view.
- **The lens menu** shows the legend before the reach lens's list of services.
- **Checks while others work:** use a private copy of the Playwright configuration (own port, own
  `dist`, own output folder), and give the screenshot script a port and `--out`.
- The requests under "Asked of others" that concerned the app, the panels and the menus are done;
  the one to the core (a refusal that names the discovery) no longer applies, since dikes and canals
  need no discovery.