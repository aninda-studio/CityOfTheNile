export const meta = {
  name: 'nile-build-3',
  description: 'Build wave 2: the app and its interface, a test player and the eight missions, and generated sound, then one integration pass',
  phases: [
    { title: 'App', detail: 'session, input, play screen, panels, menus' },
    { title: 'Missions', detail: 'rule changes, a rule-following test player, then the eight missions and history notes' },
    { title: 'Sound', detail: 'generated music and sounds' },
    { title: 'Integration', detail: 'everything together, tested as an app' },
  ],
}

const REPO = '/home/user/CityOfTheNile'

const RULES = `
CONTEXT: You are one of several engineers building "Civilization of the Nile", an original open-source city-building game about ancient Egypt for Android phones (TypeScript, a 2D canvas map, a Preact interface, all inside an Android WebView; fully offline; no adverts, no purchases, no data collection). Repository: ${REPO}. Other engineers work in the same checkout at the same time, each on their own files.

WHAT EXISTS: the design (docs/design/01-game-design.md, 02-technical-design.md, 03-interface.md), a finished and tested simulation core (src/core, public surface in src/core/index.ts, views in src/core/views.ts), content tables (src/content), English text tables (src/content/text, with tr(key, args)), a map renderer (src/render, createRenderer in src/render/index.ts, contract in src/render/types.ts) and procedural art (src/art). The app-layer contract is src/app/contract.ts. Engineers' notes are in docs/design/notes/.

READ FIRST: the design documents your task names, then the contract files, then the exports of what you build on (grep "^export" is enough; do not read whole implementations unless you must).

THE WORK MAY HAVE BEEN INTERRUPTED. If files you own already hold real work, read them, keep what is right and finish. Start by checking whether your package is already complete (your checks pass); if it is, report at once.

RULES (follow all):
- Write only the files listed under OWN. Never edit, move or delete any other file. If a file you do not own needs a change, describe it in your notes file and in your report, and work within the contract.
- Save work often: write each file as soon as it is in a reasonable state, then improve it.
- TypeScript strict mode is on, with noUnusedLocals, noUnusedParameters and verbatimModuleSyntax. JSX is Preact (jsxImportSource preact; hooks from 'preact/hooks'). Every source file starts with: // SPDX-License-Identifier: GPL-3.0-or-later
- No new dependencies. Do not touch package.json, lock files, android/, .github/ or the config files at the repository root unless your task says so. No network use at runtime, no external assets (images, fonts, sounds), no copied code, art or text.
- This is the shipped product: clear names, short functions, comments that say why, UK English in comments and in everything shown to players. Plain words on screen: a phone is small and the player may know nothing of the genre or of Egypt.
- Before you finish: npx biome check --write <your files>, then npx biome check <the same> until clean; npx tsc --noEmit shows no errors in files you own (errors in files owned by others may appear while they work: ignore them and say so); your tests pass.
- Do not run git commands that change anything. Do not leave servers or watchers running.
- Be economical: do not print large files or long logs (use head, tail, grep, wc), do not re-read files you have just written, do not explore beyond your task. Think before a large file, then write it in one go.
- Your final answer is the structured report, nothing else.

LEARNED IN THE FIRST WAVE (true of this checkout):
- Several engineers run a Vite development server at once. Vite keeps one lock per checkout: if  npx vite --port <yours> --strictPort  refuses to start because another server is running, add --bypass-lock. Other people's saves trigger live reloads in your page; scripts/dev/shot-render.mjs shows how a screenshot script starts Vite, gives the page a do-nothing Vite client so that reloads do not spoil a shot, and stops the server afterwards. Copy that pattern.
- In the installed fast-check, fc.assert returns a promise: a failing property passes silently unless the test is async and awaits it.
- Text for players lives in tables under src/content/text/ (one file per author, merged in src/content/text/index.ts, which exports TEXT_EN and tr). A test fails on a key defined twice with different text, so prefix your keys as your task says.
- deserialize and newGame throw an Error whose message is a complete plain sentence for the player: show it as written.
`

const REPORT = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' }, description: 'files written or changed' },
    summary: { type: 'string', description: 'what now works, in 80-200 words' },
    tests: {
      type: 'object',
      properties: { files: { type: 'number' }, passed: { type: 'number' }, failed: { type: 'number' } },
      required: ['passed', 'failed'],
    },
    checks: { type: 'string', description: 'result of biome, tsc and the tests on your files, in one or two lines' },
    deviations: { type: 'array', items: { type: 'string' }, description: 'where you departed from the design documents, and why' },
    requests: { type: 'array', items: { type: 'string' }, description: 'changes needed in files you do not own' },
    known_issues: { type: 'array', items: { type: 'string' } },
  },
  required: ['files', 'summary', 'tests', 'checks', 'deviations', 'requests', 'known_issues'],
}

const TUNE = `You may change numeric values in src/core/constants.ts and in the tables under src/content/ when play shows that they are wrong. Do not rename or remove fields, and do not change rules in src/core unless you find a real fault (then fix it, add a test and say so). List every changed number with the reason in your notes file. After any such change the core tests (npx vitest run tests/unit/core) must still pass.`

const SEE = `SEE YOUR WORK. Write the screenshot script named in your task with Playwright (import 'playwright'; chromium.launch() needs no options; install nothing; start  npx vite  on your port with --strictPort and stop it afterwards; phone sizes 360 by 740 and 412 by 915 in portrait and 915 by 412 in landscape, deviceScaleFactor 2, hasTouch true). Open the PNGs with the Read tool (at most six a round) and judge them as a demanding designer would: is everything readable, aligned, uncrowded, reachable by a thumb, handsome? Does anything overlap, overflow or get cut off? Then fix and look again. At least three rounds.`

// ------------------------------------------------------------------ app
const A1 = `${RULES}
YOUR PACKAGE: the app layer under the interface. The running session, saving, settings, the bridge to Android, touch gestures, the placing and painting controller, and the self-test. Read docs/design/03-interface.md, section 7 of the technical design, src/app/contract.ts and src/render/types.ts; in docs/design/notes/ read core-play.md and core-integration.md (how a game is started, stepped, saved and loaded, and what the core asks of the app).

OWN: src/app/session.ts, storage.ts, native.ts, settings.ts, progress.ts, selftest.ts; src/input/gestures.ts, placement.ts; tests/unit/app/*.test.ts, tests/unit/input/*.test.ts; docs/design/notes/app.md.
NOT YOURS: src/app/contract.ts (fixed; ask in your notes if it must change), src/ui, src/core, src/render, src/art, src/content, src/main.tsx.

WHAT TO BUILD
1. session.ts: export function createSession(content, deps): Session, exactly the Session interface of the contract. deps gives it the storage, the settings and a clock, so that tests need no browser. The clock: one game day every 800 ms divided by the speed; advance(dtMs) steps at most a few days a call so that a slow frame never snowballs. After each day: hand every effect in s.fx to the onFx listeners, then empty s.fx; save to the automatic slot when a new season starts; when a decision card or one of the most serious alerts (hunger, strike, flood damage) appears and the autoSlow setting is on, drop to speed 1; when the mission is won or lost, stop the clock and record the result in the progress. Listeners of subscribe are called at most about five times a second while the clock runs and at once after a command. undo(): keep a snapshot from just before the last place or paint command and restore it if no day has passed since. Also export a fastForward(days) used by tests and the self-test.
2. storage.ts: saves in localStorage (one JSON record per slot holding a SaveInfo and the serialised game), settings and progress; list, read, write, delete; export a save to a file and import one (through the native bridge when present, otherwise a download and a file picker). Survive a full or missing localStorage and a damaged or too-new save with a clear refusal, never a crash.
3. settings.ts and progress.ts: read, change, persist; apply settings that touch the page (large text and reduced motion as classes on the document element).
4. native.ts: a typed wrapper for window.NileNative (present only inside the Android app; every call is safe when it is absent) and the window.__nile hooks the Android side calls: onBack (a stack of handlers: the top one that returns true wins), onPause (save, silence), onResume, setInsets (written to the CSS variables --inset-top, --inset-right, --inset-bottom, --inset-left), onExportResult, onImportResult.
5. gestures.ts: a recogniser, pure and testable with made-up pointer events, plus attachGestures(element, handlers). One finger drags (pan, or paint when painting is on), two fingers pinch and pan together, a tap is a short touch that barely moves; the mouse wheel zooms. A second finger arriving cancels a tap or a paint stroke in progress without painting anything.
6. placement.ts: the controller behind "Placing a building" and "Painting" in the interface design: what is in hand, where the ghost is, whether it may go there and why not (checkPlacement, checkPaint), the strokes painted so far and their cost, confirm, cancel, undo of a stroke; it gives the renderer its Ghost (src/render/types.ts) and tells listeners when it changes. No drawing and no components here.
7. selftest.ts: export async function runSelfTest(session, renderFrame): plays the first mission in the content (or the dev mission) for two game years with a fixed, simple script of its own (homes, a food source, fields, a granary, placed wherever checkPlacement allows near the start), stepping days as fast as it can while drawing a frame every 30 days through the function it is given; then saves, loads, and compares; checks that nothing is NaN or negative; and writes exactly one console line: NILE_SELFTEST PASS {json} or NILE_SELFTEST FAIL {json} (the json holds people, days, frames, milliseconds, and the reason on failure). It must finish within 60 seconds on a slow phone.

TESTS (Vitest, no browser needed: give the session a fake clock and storage): the clock at each speed; pausing; effects delivered once; autosave at a new season; auto-slow; win and loss recorded; undo allowed and refused; saves written, listed, loaded, refused when damaged or from a newer version; settings and progress round-trip; the back-handler stack; taps, drags, pinches and the cancelled stroke; the placing controller through a whole place, a whole paint and their cancels.

Finish with the checks named in the rules, then the report.`

const A2 = `${RULES}
YOUR PACKAGE: the play screen. The page, the look, and everything the player touches while playing, as sections 1, 3 and 4 of docs/design/03-interface.md describe. Read that document closely; also src/app/contract.ts, src/core/views.ts, src/render/types.ts and the exports of src/app and src/input (finished: session, storage, settings, native bridge, gestures, placing controller, self-test). In docs/design/notes/ read app.md, render.md and art-direction.md: the renderer's and the artists' requests to the app are there (for example: resize() sets only the canvas backing store and the app sets the CSS size; call clamp after every pan or zoom; which simulation effects map to which map effects; drawIcon, drawGoodIcon and drawToolIcon for pictures of buildings, goods and tools; how reduced motion is handled).

OWN: index.html, src/main.tsx (replace the placeholder), src/ui/App.tsx, theme.css, icons.tsx, hooks.ts, sheet.tsx, src/ui/game/* (the map canvas, top strip, alerts, right-hand column with lens menu and speed, bottom bar, build sheet, placing bar, building card, ground card), src/ui/panels/index.ts and src/ui/menus/index.ts (see below), tests/e2e/smoke.spec.ts and tests/e2e/play.spec.ts, scripts/dev/shot-app.mjs (vite port 5187; PNGs to test-results/app/), docs/design/notes/ui-play.md.
NOT YOURS: src/app, src/input, src/core, src/render, src/art, src/content; the real panels and menus (two engineers write them after you, in src/ui/panels/ and src/ui/menus/).

WHAT TO BUILD
1. The frame: App.tsx switches between the screens of the contract (ScreenId) and owns the one Session, the settings and the audio engine slot (an AudioEngine may be absent: call it only if it is there). theme.css holds the whole look as CSS variables taken from the art palette (src/art/palette.ts), the type scale, buttons, chips, sheets and the safe-area insets (the --inset-* variables, falling back to env(safe-area-inset-*)); portrait first, with the landscape rules of the design. hooks.ts: useSession (re-render when the session reports a change), useView (a selector over the state), useSettings. icons.tsx: ArtIcon (a good, building or tool drawn by drawIcon from src/art into a small canvas, cached) and Glyph (the interface signs: pause, play, close, arrows, menu, lens, undo, tick, cross, drawn as simple inline SVG shapes of your own). sheet.tsx: the sheet used everywhere (from the bottom in portrait, at the right in landscape, with a title, a close button, a scrolling body, and the back button closing it).
2. The map canvas: mounts createRenderer on a canvas that fills the screen; each animation frame calls session.advance and renderer.render with the lens, ghost, selection, mark, time, day fraction and reduced-motion setting; wires the gestures to the camera and to the placing controller; a tap picks a building or the ground and opens its card; effects from the session go to the renderer (addEffect if it has one) and to the audio engine.
3. Top strip, alerts, the right-hand column and the bottom bar exactly as designed, from hudView and the other views; every chip opens its panel through the registry below.
4. The build sheet from buildOptions and paintOptions (dimmed tiles say why), the placing bar for buildings and for painting (cancel left, confirm right, the reason beside a disabled confirm, undo, the Move switch), the building card from buildingView and the ground card from tileView, with pause and demolish (demolish asks first).
5. Registries for those who follow: src/ui/panels/index.ts exports PANELS, one component for each PanelId of the contract, and DecisionCard and FloodReport; src/ui/menus/index.ts exports the screens (Title, Missions, Briefing, End, SettingsScreen, About), PauseMenu and TutorialCard. Write each as a small working stand-in in its own file in those folders (a titled sheet that shows the raw view; a title screen with Continue and one button for each mission in the content), so that the whole app can be played now and each stand-in can be replaced without touching your files. Say in your notes what props each takes.
6. Opened with ?selftest=1 the app runs runSelfTest from src/app/selftest.ts with the real renderer and shows the result on the page as well.
7. The Android back button, through the native bridge's handler stack: close the top sheet, cancel placing, open the pause menu, leave from the title.

${SEE}
Shots to take: the play screen at rest; a build sheet open; placing a home (allowed and refused); painting fields; a building card; the ground card; the lens menu with the flood lens on; landscape with a sheet open.

TESTS (Playwright, tests/e2e, run with  npx playwright test --trace off ; the project config already serves the app): the app starts with no console error; from the title a mission starts; a home is placed by touch (tap a category, tap the tile, drag the map, confirm) and the people chip changes within a game month; fields are painted and confirmed; speed buttons work; a building card opens and closes; the back handler order. And an automatic measure on the play screen: every button and control is at least 48 by 48 CSS pixels and none overlap, at 360 by 740 and at 915 by 412.

Finish with the checks named in the rules, then the report.`

const A3 = `${RULES}
YOUR PACKAGE: the panels. The eight panels of the play screen, the decision card and the flood report, as "Panels" and "Things that interrupt" in docs/design/03-interface.md describe. Read that document, src/core/views.ts, and docs/design/notes/ui-play.md (the play-screen engineer's notes on how panels are mounted and what props they get).

OWN: every file under src/ui/panels/ except index.ts (the stand-ins there are yours to replace; keep each component's name and props; put your styles in src/ui/panels/panels.css and import it from your components), tests/e2e/panels.spec.ts, scripts/dev/shot-panels.mjs (vite port 5189; PNGs to test-results/panels/), docs/design/notes/ui-panels.md.
NOT YOURS: everything else, including src/ui/panels/index.ts, theme.css and the play screen (use the classes and components they offer: sheet.tsx, icons.tsx, hooks.ts). Another engineer is writing the menus in src/ui/menus/ now.

WHAT TO BUILD: calendar and river (the year ring, today's level and the forecast, the last five floods, the last report); labour (today by category: wanted, given, short; free hands; the five priorities with up and down buttons; the call-up choice with its cost in words); stores (three classes, each good with amount and trend, store room, days of food); ma'at (value, target, each part in plain words, the festival button with its cost and why not); knowledge (points, what the scribes can run against what is asked, discoveries with cost, effect and a learn button); trade (partners, standing orders with steppers, expeditions with needs and returns; a plain line when there is no dock or office yet); goals (goals, mastery goals, open requests with a hand-over button); log; the decision card (options that cannot be paid are dimmed with the reason); the flood report (with a button that closes it and switches the flood lens to that year's height). Every number has a label; every refusal says why; steppers and buttons are thumb-sized; long lists scroll inside the sheet. Each panel sends commands through the session and reads only views.

${SEE}
Shots to take: every panel, the decision card and the flood report in portrait, and three of them in landscape, on a game some years in (use fastForward and a few commands in the script to get there; if a bot exists in src/bots you may use it).

TESTS (Playwright): each panel opens from its chip or the More menu and closes; a priority moves and the labour table follows; a discovery is learned when affordable and refused with a reason when not; an order is set and shown; a card option is chosen and the clock resumes; controls are at least 48 by 48 CSS pixels.

Finish with the checks named in the rules, then the report.`

const A4 = `${RULES}
YOUR PACKAGE: the menus and the flow of a mission. Title, missions, briefing, pause menu, save and load, settings, about and sources, the history card, the end of a mission and the tutorial card, as sections 2 and 3 of docs/design/03-interface.md describe. Read that document, src/app/contract.ts, and docs/design/notes/ui-play.md (how screens and menus are mounted and what props they get).

OWN: every file under src/ui/menus/ except index.ts (the stand-ins there are yours to replace; keep each component's name and props; styles in src/ui/menus/menus.css), src/content/text/ui.en.ts (English for every key your screens use: ui.*), tests/e2e/menus.spec.ts, scripts/dev/shot-menus.mjs (vite port 5191; PNGs to test-results/menus/), docs/design/notes/ui-menus.md.
NOT YOURS: everything else. Another engineer is writing the panels in src/ui/panels/ now. Missions are still being written: build every screen from the content as data (CONTENT.missions, the text tables), so that new missions simply appear.

WHAT TO BUILD
- Title: the game's name set with care, over a living painted valley (a small generated valley drawn by the real renderer, slowly drifting, still when motion is reduced); Continue if there is an automatic save, Missions, Free building, Settings, About and sources.
- Missions: the missions in order as cards (place, date, one line, won or not, mastery marks); locked ones say what opens them; difficulty (gentle, standard, hard) with one line each on what it changes.
- Briefing: place and date, the situation, the goals, a button to the history card, Start.
- History card: for a mission, three parts under plain headings: what is known, what is uncertain, what the game changed; with its sources. Keys: mission.<id>.known, .unsure, .changed, and a list of sources from the content if present. Reachable from the briefing and the pause menu.
- Pause menu: resume, save (three places, with date, people and when saved), load, settings, history card, leave the mission (asks first; says the game is saved).
- Settings: the seven settings of the contract, each with a label and one line of explanation; changes apply at once.
- About and sources: what the game is; that it is free, has no adverts and sends nothing from the device; licences (code GPL-3.0-or-later; art and text CC BY-SA 4.0); how it was made (drawn and composed by code; written with the help of AI under human direction); that ancient melodies are not known and the music is an evocation; the list of history sources if the content provides one; a note that the game is not connected with any other game of a similar name.
- End of mission: won (what was achieved, years taken, mastery goals, the afterword mission.<id>.after, Next mission) and lost (why in one sentence, two tips drawn from what went wrong, Try again).
- Tutorial card: sits above the bottom bar, shows tutorialView's step (title, text, a Next button when the step waits for a tap), can ring a control named by the step, never blocks the map.

${SEE}
Shots to take: every screen in portrait; title, missions and settings in landscape; the tutorial card over the play screen.

TESTS (Playwright): title to missions to briefing to play and back; a save is made, shown with its details, and loaded; settings persist over a reload; large text changes the size; the history card opens from both places; the end screen appears when a mission ends (force it in the test through the session); controls are at least 48 by 48 CSS pixels.

Finish with the checks named in the rules, then the report.`

// ------------------------------------------------------------------ rule changes
const T0 = `${RULES}
YOUR PACKAGE: the designer's rule changes in the simulation core. The first whole-game tests showed traps a new player would fall into; the designer has ruled on each. The rules are written into the technical design (docs/design/02-technical-design.md, sections 5.1 to 5.10 and 5.14, already updated) and listed, with the reason for each, in docs/design/notes/designer-rulings.md under "Rule changes for the core": the part "Accepted as the integrator built them" is done (check that code and design agree, nothing more); the nine numbered rulings under "Still to make" are your work. Read that list first, then docs/design/notes/core-integration.md (what the integrator changed and why, and the yearly tables of its scripted town).

OWN: everything under src/core/ and tests/unit/core/, src/content/buildings.ts (only the flags the rulings name), src/content/text/* (English for new keys in a new file core-rules.en.ts, added to src/content/text/index.ts; correct an existing sentence where a ruling makes it untrue), docs/design/notes/core-rules.md.
NOT YOURS: src/app, src/ui, src/render, src/art, src/bots (others are working there). Do not change the names or shapes of anything exported from src/core/index.ts, src/core/views.ts or src/core/types.ts except by adding what a ruling names: the interface is being built against them now.

DO
1. For each ruling: find the code, make the change as the technical design words it, and add or adjust tests so that the new rule is proved and the old trap is shown to be gone (for example: a village whose stores hold only fish eats; with grain plentiful and fish scarce, the fish lasts as long as the grain and no home falls back for want of a second food while both are in store; four made foods at their limit still leave a quarter of the stores for the harvest; a granary site waiting for bricks is paid before a home improves; a great work with nothing to haul or build asks for nobody and eats nothing; a failed main goal ends the mission with its reason, and the goal's view says failed; the decline alert appears before homes fall back and names what they lack; people turned out wait thirty days; a second temple that is switched off does not lower ma'at; a dock placed in the flood is built).
2. Keep every existing test passing, changing an expectation only where a ruling changes the rule (say which in your notes). The whole-game town test of the integrator must still succeed; if a ruling makes it fail, find out why and adjust numbers (not the ruling), and record it.
3. English for every new key (reasons, lines, log entries); the text coverage test must pass.
4. Notes: one short paragraph per ruling on what changed and where, and anything the designer should know.

Finish with the checks named in the rules (npx vitest run tests/unit/core must pass in full), then the report.`

// ------------------------------------------------------------------ test player and missions
const T1 = `${RULES}
YOUR PACKAGE: a rule-following player for tests, and the balance of the game. Read the game design and the engineers' notes in docs/design/notes/ (core-integration.md has a table of a scripted town by year; designer-rulings.md and core-rules.md say which rules were changed after it and why), then the exports of src/core/index.ts and the views.

OWN: src/bots/* (steward.ts and helpers), tests/unit/bots/*.test.ts, docs/design/notes/balance.md.
${TUNE}

WHAT TO BUILD
1. src/bots/steward.ts: export function createSteward(options?): { step(s, ctx): Command[] }, called once a game day; the caller applies the commands. It plays as a sensible, unhurried person would, from what a player can see: the views (hud, goals, alerts, building advice, labour, stores) and the map through checkPlacement and checkPaint. It should: keep food well ahead (fields on black land the flood reaches, near a granary; fish, gardens and more as they open); keep water within reach; add homes when there is food and work; meet the needs of each home level in turn (pottery, a second food, linen, bread and beer, a shrine, a market, and so on); add store room before stores fill; keep buildings off ground that floods, or dike it; mend what alerts name (no workers, no materials, far from a store); learn discoveries when it can; open trade when there is a dock; answer cards with a reasonable affordable option; meet requests it can afford; and work towards the mission's goals, including a great work with its quarry, bricks, rations and call-up. Options set how careful or greedy it is, so that tests can play well and badly. It must be deterministic.
2. Tests that play: the dev mission on gentle, standard and hard for 15 years each (print a table by year: people, homes by level, food days at the low point, ma'at, rank, flood peak; and when each milestone was reached). On standard the steward reaches the standing of a town and finishes a mastaba; on gentle it never has a hunger year; on hard it survives. A careless steward (homes first, food late) suffers but the game stays winnable afterwards. No run throws, and none ends in a state from which nothing can be done.
3. Balance. Use the runs to judge the game as a designer: Is the first year too hard or too slow? Does a poor flood hurt without ending the game? Is any building never worth placing, or any good always short or always piled up? Do homes climb at a satisfying pace (first level 2 within a year or so, level 3 within three or four)? Is a year of five minutes full enough, with something to decide each season? Change numbers until the answers are good, keep the core tests passing, and write what you found and changed in balance.md, with the tables before and after.

Finish with the checks named in the rules, then the report (put the standard-difficulty table in the summary).`

const MISSION_COMMON = `Read the game design (sections 13 and 14 above all), src/core/types.ts for MissionDef and its parts (map parameters, starting stores and buildings, what is allowed, flood, partners, expeditions, requests, cards, goals, mastery goals, tutorial steps), src/content/missions/dev.ts as an example, docs/design/notes/balance.md and designer-rulings.md, and the research that is the authority for all history: docs/research/egypt/08-sites-gazetteer-and-pitfalls.md (the places, their ancient names and the mistakes to avoid), 01-nile-geography-and-flood.md, and the period document named below. Read the sections you need (grep the headings first), not whole documents.

HISTORY IS HELD TO THE RESEARCH. Every statement of fact in a briefing, a history card or an afterword must be supported by the research documents; where they say the evidence is thin or disputed, say so in the card. If the research contradicts the design's idea for a mission (a date, a name, something that did not yet exist), follow the research, adjust the mission and record the change in your notes. Never invent a person, a quotation, a figure or a find. No myths as fact. Dates carry "c." where approximate.

EACH MISSION HAS
- A map: generation parameters that make a valley with the character of the real place (width of the plain, where the desert and the stone lie, both banks or one), and a start.
- What is allowed: only buildings, goods and discoveries the period had; each mission adds the new things the design table lists for it.
- Three to five goals of different kinds (never only "N people"), two or three optional mastery goals, a time limit only where the story needs one.
- Requests, partners, expeditions and a few decision cards of its own where they fit the place and time.
- Text: mission.<id>.title, .place, .date, .brief (the situation in three or four sentences, addressed to the player as the settlement's leader), .known, .unsure, .changed (the three parts of the history card: what is known, what is uncertain, what the game changed, two to four sentences each, plain and honest), .after (what happened next in history, three or four sentences), text for its own goals, requests, cards, partners and tutorial steps; and MISSION_SOURCES[id]: the works behind its history card, as short citations taken from the research documents' source lists.
- A proof that it can be won: a test in which the steward (src/bots/steward.ts) wins it on standard difficulty within its time, wins on gentle, and does not crash on hard; print the yearly table. If the steward cannot win, find out whether the mission or the steward is at fault and fix the right one (you may improve src/bots).
A mission should take a player 20 to 50 minutes and offer real choices of where and when to build.`

const M1 = `${RULES}
YOUR PACKAGE: missions 1 to 4. A farming village in the north c. 4500 BC (guided: it teaches homes, fields, the flood and storing grain, step by step); Nekhen c. 3500 BC; Inebu-hedj, the White Walls, c. 3100 BC by tradition; Saqqara under Djoser c. 2650 BC. Period document: docs/research/egypt/02-origins-to-old-kingdom.md.
${MISSION_COMMON}

OWN: src/content/missions/m1-village.ts, m2-nekhen.ts, m3-white-walls.ts, m4-saqqara.ts, src/content/missions/sources.ts (MISSION_SOURCES), src/content/index.ts (register the missions after the dev mission; keep everything else), src/content/text/missions-a.en.ts (and add it to src/content/text/index.ts), tests/unit/missions/m1-4.test.ts, docs/design/notes/missions.md. You may improve src/bots/*.
${TUNE}

WHAT THE RESEARCH HAS ALREADY CHANGED (the designer's rulings; docs/design/notes/designer-rulings.md has the full and latest list, including what the fact-check of the research changed: it wins over this summary; follow the rulings unless the documents give you a better-supported choice, and say so if they do):
- Mission 1: the first farming villages lived mainly on fish, with crops adding food that can be stored; there was no mud brick, no metal and no named gods. So fishing comes first and fields second, grain goes into storage pits or a simple granary, homes stay reed huts, and the goal is to come through three floods, one of them poor, on what was stored.
- Mission 2: no writing and no named ruler yet; the brewery, the oval ceremonial court and the leaders' cemetery are the well-evidenced things.
- Mission 3: the founding of Memphis as Inebu-hedj rests on later tradition, not on contemporary record: tell it as tradition ("it is said that..."), and take the date from the research (it suggests c. 3100 BC).
- Mission 4: the Step Pyramid grew in stages from a mastaba; Imhotep is credited with it, not proven to have designed it.

The first mission is a new player's first ten minutes: its tutorial steps must take someone who has never played a city-builder from an empty riverbank to a village that has come through a flood, one clear instruction at a time, each step complete when the thing is done (a home placed, a field painted, a granary built, the first flood watched, the first harvest in). Keep every step to two short sentences. Later missions introduce each new thing with one or two steps, then leave the player alone.

Finish with the checks named in the rules, then the report (name each mission's goals in the summary).`

const M2 = `${RULES}
YOUR PACKAGE: missions 5 to 8 and free building. Giza under Khufu c. 2570 BC; Upper Egypt in the lean years c. 2150 BC; the Faiyum under Senusret II c. 1875 BC; Waset (Thebes) under Hatshepsut c. 1470 BC. Period documents: docs/research/egypt/02-origins-to-old-kingdom.md (missions 5 and 6), 03-middle-and-new-kingdom.md (missions 7 and 8), and 07-monuments-and-construction.md for the great works. Missions 1 to 4 are written (src/content/missions/, docs/design/notes/missions.md): read one of them and its test first and follow the same pattern.
${MISSION_COMMON}

OWN: src/content/missions/m5-giza.ts, m6-lean-years.ts, m7-faiyum.ts, m8-waset.ts, free.ts, src/content/missions/sources.ts (add to it), src/content/index.ts (register them), src/content/text/missions-b.en.ts (and add it to src/content/text/index.ts), tests/unit/missions/m5-8.test.ts, docs/design/notes/missions.md (add to it). You may improve src/bots/*.
${TUNE}

WHAT THE RESEARCH HAS ALREADY CHANGED (the designer's rulings; docs/design/notes/designer-rulings.md has the full and latest list, including what the fact-check of the research changed: it wins over this summary; follow the rulings unless the documents give you a better-supported choice, and say so if they do):
- Mission 5: date it c. 2570 BC, inside Khufu's reign on the chronology the research uses; no Sphinx and no later pyramids on the plateau; where Khufu's own builders lived has not been found, so the workers' town is inferred from the later one.
- Mission 6: the end of the Old Kingdom was a loosening of central rule with several causes; poor floods are one strain among others, never the whole story. The town stands on its own granaries, and may help or refuse its neighbours.
- Mission 7: the research ties the Faiyum works to Senusret II and Amenemhat III, not to the king of c. 1850 BC. Set it under Senusret II (c. 1875 BC), with the planned town Hetep-Senusret (Lahun) as the town to found, and use Egyptian names, not the later Greek ones. The dikes, sluices and area gained are game design, not record: say so in the card.
- Mission 8: Hatshepsut's Waset has no shaduf (it is first shown more than a century later) and none of the later temples and colossi; the goals follow the record: the terraced temple under way, then the obelisks.
- The shaduf therefore belongs to no mission of this version: allow it in free building only.

Free building: three open-ended valleys (small, medium, large; ids free-small, free-medium, free-large) with everything allowed, no way to lose except by losing all the people, and a ladder of mastery goals to aim at (a town, a city, each great work). The difficulty sets the river's temper.

Finish with the checks named in the rules, then the report (name each mission's goals in the summary).`

const M3 = `${RULES}
YOUR PACKAGE: history notes and an accuracy pass. The game promises honest history: check that it keeps the promise, and give every building and discovery a short note of what is known.

Read the research documents as the authority: docs/research/egypt/05-economy-labour-technology-trade.md, 06-society-religion-daily-life.md, 07-monuments-and-construction.md, 08-sites-gazetteer-and-pitfalls.md (its list of pitfalls above all), and the period documents 02 and 03 where needed. Read the sections you need (grep the headings first).

OWN: src/content/text/history.en.ts (new; add it to src/content/text/index.ts), src/content/sources.ts (new), every file under src/content/text/ and src/content/missions/ for corrections of fact and wording, tests/unit/content/*.test.ts, docs/design/notes/history-check.md.

DO
1. History notes: for each building (b.<id>.h), each discovery (disc.<id>.h), each good that needs one (good.<id>.h) and each great work, one to three plain sentences on what is known and, where it matters, what is uncertain or simplified in the game (for example: when the shaduf appears; that pyramid builders were paid and fed crews of Egyptians, not slaves; that "deben" is a measure of value, not a coin; that ancient melodies are lost). Only what the research supports.
2. src/content/sources.ts: export const SOURCES: the works the game's history rests on, grouped by subject, as short citations taken from the research documents' source lists (author, title, year; no links needed), for the About screen.
3. The accuracy pass: read every English text table and every mission file as a critical historian. List each statement of historical fact in history-check.md with the research section that supports it, or mark it unsupported; then correct or soften every unsupported or wrong statement in the text itself. Look for anachronisms in what each mission allows (things the period did not have) and fix them. Look for anything that states belief as fact, and for names in forms the research warns against.
4. A test that every building and discovery has a history note, that every mission has the three parts of its history card, its afterword and at least two sources, and that no text contains the pitfalls' tell-tale words (the test lists them; for example "slave" beside "pyramid", "camel", "coin", "pharaoh" in any mission's text). Read docs/design/notes/designer-rulings.md first: its last section lists what the fact-check of the research changed and what the game must not state as fact.

Finish with the checks named in the rules, then the report (say how many statements you checked, how many you corrected, and name the most serious).`

// ------------------------------------------------------------------ sound
const S1 = `${RULES}
YOUR PACKAGE: sound. Music and sounds made entirely in code with the Web Audio API: no sound files. Read section 16 of the game design, and AudioEngine, AudioScene and SoundId in src/app/contract.ts.

OWN: src/audio/* (index.ts exports createAudio(): AudioEngine; split into music, background and effects modules), dev-audio.html and src/dev/audio-page.ts (a development page with buttons to hear each sound and to move the scene's dials), scripts/dev/check-audio.mjs, tests/unit/audio/*.test.ts, docs/design/notes/audio.md.

WHAT TO BUILD
1. Music: a quiet, slow, generated accompaniment that never repeats exactly and never tires: plucked strings (a harp or lute-like voice made from short filtered tones), an end-blown flute voice (a breathy tone with a soft attack), a frame drum (a low filtered thump) and now and then a sistrum-like shimmer. Use a five-note or modal scale and short phrases that answer one another, with long rests. The seasons colour it: the flood wide and slow, the growing season lighter, the harvest a little busier and warmer; low ma'at thins it out and darkens it. Honest framing: no ancient Egyptian melody survives, so this is an evocation, not a reconstruction; say so in your notes.
2. Background: the river (filtered noise, fuller as the flood rises), reeds and wind, a few birds, and, when the view is close, faint sounds of work. All very low in the mix.
3. Effects: one short, pleasant, distinct sound for each SoundId (a soft tap; a sheet opening and closing; a building set down; a stroke painted; a gentle refusal; a building finished; a home improved; a harvest; the flood arriving; a card; a goal met; a mission won; a mission lost; an alert). None harsh, none longer than a second or so except won and lost. fx(fx) maps the simulation's effects to them, with a limit so that many at once do not pile up.
4. The engine: nothing sounds before unlock(); volumes follow setVolumes smoothly; setScene changes are eased over seconds; suspend and resume are clean; no clicks at starts and stops; the whole runs cheaply (few voices, no per-sample script processing on the main thread).
5. Hear it by measuring: scripts/dev/check-audio.mjs opens the dev page in headless Chromium (Playwright; install nothing; vite port 5193), renders 20 seconds of each season's scene and each effect through an OfflineAudioContext, and prints for each: peak level (must stay under 0.9, no clipping), loudness (music clearly quieter than effects; nothing silent), and the share of energy in low, middle and high bands (nothing shrill: most energy under 4 kHz). Adjust until the numbers are good, and record them in your notes.

TESTS (Vitest, pure parts only): the phrase generator is deterministic for a seed, keeps to the scale and leaves rests; the scene dials map to parameters within range; fx throttling.

Finish with the checks named in the rules, then the report.`

// ------------------------------------------------------------------ integration
const X3 = `${RULES}
YOUR PACKAGE: the whole app. The interface, the missions, the sound, the art and the core were built by different people. Put them together, play the game as a player would on a phone, and make it work end to end. You own the whole repository except android/ (you may change scripts/ci, .github/workflows/ci.yml, playwright.config.ts, vite.config.ts and package.json scripts if a check needs it, but never weaken a check).

Read docs/design/03-interface.md and every file in docs/design/notes/ first: the engineers left requests there for changes outside their own files. Apply the ones that are right.

DO
1. Everything builds and passes together: npx tsc --noEmit, npx biome check ., npx vitest run, npm run build (see package.json), npx playwright test --trace off. Remove dead stand-ins and placeholders.
2. Wire what is not yet wired: the audio engine into the app (unlock on the first touch, volumes from settings, scene from the game, effects, silence in the background); the tutorial card; the history card and the sources in About; free building on the title; the steward bot as the self-test's player if that is more robust than the fixed script; haptics on confirm and refusal; keep-screen-on while playing.
3. Play each of the first two missions for at least three game years through the real interface in headless Chromium at 412 by 915, driven by touch events in a script of your own (scripts/dev/play-through.mjs), taking a screenshot at each step; LOOK at the pictures with the Read tool (at most six a round) and fix what a player would stumble on: a control that does not respond, text that does not fit, a panel that hides what it explains, a step of the tutorial that cannot be completed, a number that makes no sense. Do the same once in landscape. At least three rounds.
4. The self-test (?selftest=1) passes in the built app (npm run build, then serve the dist folder) within 60 seconds and prints its line.
5. Budgets of section 9 of the technical design: bundle size, time to the title screen, day step time, frame time on mission 3 after ten years by the steward. Print them; fix the worst if over.
6. Android: export ANDROID_HOME=/opt/android-sdk; npm run build and the copy script, then in android/:  ./gradlew --no-daemon -q --max-workers=2 --offline assembleDebug lintDebug  must pass (do not edit android/; if it fails because of the web side, fix the web side; if it needs a change in android/, describe it in your report).
7. Write docs/design/notes/integration.md: what you fixed, what is still weak, the budget numbers, and a list of every screenshot worth showing on the project page (copy the six best to docs/media/, PNG, at most 1200 pixels on the long side, each under 600 KB).

Finish with the checks of step 1, then the report: be plain about what does not yet work.`

// ------------------------------------------------------------------ run
const EFFORT = 'high'
const done = []

const run = (label, phaseName, prompt) =>
  agent(prompt, { label, phase: phaseName, schema: REPORT, effort: EFFORT })
    .then(r => ({ label, ok: !!r, report: r }), e => ({ label, ok: false, error: String((e && e.message) || e) }))
    .then(r => { done.push(r); log(`${label}: ${r.ok ? 'finished' : 'did not finish'}`); return r })

const chain = async (steps) => {
  for (const s of steps) {
    const r = await run(s[0], s[1], s[2])
    if (!r.ok) return false
  }
  return true
}

const trackApp = (async () => {
  const ok = await chain([['app layer (A1)', 'App', A1], ['play screen (A2)', 'App', A2]])
  if (!ok) return false
  const both = await Promise.all([run('panels (A3)', 'App', A3), run('menus (A4)', 'App', A4)])
  return both[0].ok && both[1].ok
})()

const trackMissions = chain([
  ['rule changes (T0)', 'Missions', T0],
  ['test player and balance (T1)', 'Missions', T1],
  ['missions 1 to 4 (M1)', 'Missions', M1],
  ['missions 5 to 8 (M2)', 'Missions', M2],
  ['history notes and check (M3)', 'Missions', M3],
])

const trackSound = chain([['sound (S1)', 'Sound', S1]])

const ok = await Promise.all([trackApp, trackMissions, trackSound])
let whole = false
if (ok[0] && ok[1] && ok[2]) {
  const r = await run('the whole app (X3)', 'Integration', X3)
  whole = r.ok
}
return { appDone: ok[0], missionsDone: ok[1], soundDone: ok[2], wholeDone: whole, packages: done }
