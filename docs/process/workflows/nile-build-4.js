export const meta = {
  name: 'nile-build-4',
  description: 'Build wave 2, second part: the land redrawn after the research, then the play screen, panels, menus, test player, eight missions, history notes and one integration pass',
  phases: [
    { title: 'Land', detail: 'the valley redrawn as the research describes it, and the last rule corrections' },
    { title: 'App', detail: 'play screen, panels, menus' },
    { title: 'Missions', detail: 'a rule-following test player, the eight missions, history notes and an accuracy pass' },
    { title: 'Integration', detail: 'everything together, tested as an app' },
  ],
}

const REPO = '/home/user/CityOfTheNile'

const RULES = `
CONTEXT: You are one of several engineers building "Civilization of the Nile", an original open-source city-building game about ancient Egypt for Android phones (TypeScript, a 2D canvas map, a Preact interface, all inside an Android WebView; fully offline; no adverts, no purchases, no data collection). Repository: ${REPO}. Other engineers work in the same checkout at the same time, each on their own files.

WHAT EXISTS: the design (docs/design/01-game-design.md, 02-technical-design.md, 03-interface.md), a finished and tested simulation core (src/core, public surface in src/core/index.ts, views in src/core/views.ts), content tables (src/content), English text tables (src/content/text, with tr(key, args)), a map renderer (src/render, createRenderer in src/render/index.ts, contract in src/render/types.ts), procedural art (src/art), the app layer (src/app: session, storage, settings, native bridge, self-test; src/input: gestures and the placing controller) and generated sound (src/audio, createAudio in src/audio/index.ts). The app-layer contract is src/app/contract.ts. Engineers' notes are in docs/design/notes/.

THE DESIGN WAS CORRECTED ON 24 DECEMBER 2026, after the research was finished and compared with it. The last section of docs/design/notes/designer-rulings.md ("After the synthesis of the research") has every ruling and wins over anything older. In short: the river banks are the highest ground of the plain, where the town stands, and the fields lie in low basins behind them, which the flood enters through old flood channels (technical design 5.2); soil fertility no longer exists (a field's yield depends on the moisture of its soil alone, and the lenses are flood, water and reach); dikes and canals need no discovery; homes hold 5, 7, 9, 12 and 16 people; the word "deben" is never shown to the player (say "worth 12 measures of grain": the numbers are the same); a game day lasts 900 ms at normal speed.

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
- Use only the port named in your task for a development server, and stop only the server you started yourself, by its process id. Never stop a process you did not start: an engineer lost a measuring run that way.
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

// ------------------------------------------------------------------ the land
const L0 = `${RULES}
YOUR PACKAGE: the land redrawn, and the last corrections to the rules. The finished research showed the design wrong in several places. The largest: the real plain of the Nile is highest beside the river and lowest at the desert's foot, the opposite of the map this game generates now. The designer has ruled on every point. Read first: the last section of docs/design/notes/designer-rulings.md ("After the synthesis of the research"); then sections 5.1, 5.2 and 5.5 of docs/design/02-technical-design.md (5.2 is rewritten); then docs/design/notes/core-land.md and core-rules.md (how the present map generator, the flood and the rules were built, and by whom).

OWN: everything under src/core/ and tests/unit/core/; src/content/*.ts and src/content/missions/dev.ts; the core's text tables src/content/text/core-*.en.ts; in the renderer and the art only what the removals below force (src/render/types.ts, src/render/lens.ts and their tests, src/dev/fixture.ts, an icon table if one lists a removed name); docs/design/notes/core-land.md and core-rules.md (add a dated section to each: do not rewrite what is there).
NOT YOURS: src/ui and src/app (the play screen is being built now by another engineer, who has been told what you remove), src/bots and tests/unit/bots (the unfinished work of the engineer who follows you: if it stops compiling because of your changes, leave it and say so in your report), src/audio, src/content/text/history.en.ts (being written now).

DO, in this order. Finish and test each before the next, and save as you go.
1. THE LAND (technical design 5.2). Rewrite the bands in src/core/mapgen.ts: the river bank with its level crest, the basin sloping down away from the river, the back marsh at the desert's foot, the flood channels through the bank and across the basin, then desert and rock as now. Keep the names of the map parameters, the three shapes (valley, lake, delta), the rises, groves and stone, and the mound of the first settlement, which now stands on the bank. The flood itself (src/core/flood.ts: every tile's sill, dikes, canals) needs no new rule: check that this is true on the new land, and that newGame still finds dry places for the first homes beside the town centre. Tests: every property under "What the land must do" in 5.2, on at least twenty seeds and on narrow, default and wide plains; each side with a plain three or more tiles wide has a flood channel; the lake and the delta still work (the lake basin stays dry until a canal is cut; the land between a delta's branches floods in an ordinary year); the mound is dry and beside the river. Rewrite the old tests of the old bands for the new ones; do not simply delete them. Then LOOK: scripts/dev/shot-render.mjs draws the development valley (give it vite port 5195 if it takes a port; read it first); open two or three of its pictures with the Read tool, with the flood lens at 13 and at 16 if the script can show a lens, and judge whether the new valley reads as one: a bank beside the river, wide fields behind it, reeds at the desert's foot, channels crossing. Fix what the generator gets wrong. If the bank cannot be told from the basin by eye, say so in your report (the art is not yours to change).
2. PLACING BY THE WATER (a ruling of the fact-check, in the rulings file): a flood-proof building may be placed on its bank or marsh while the flood stands over it. With a test.
3. NO SOIL FERTILITY (5.1 and 5.5). Remove it everywhere: the map state and its saving and loading (raise SAVE_VERSION; an older save is refused with the existing sentence), mapgen, the flood's silt, canal seepage, sowing and yield (moisture alone), fallow recovery, the constants, the tile view, the selectors, the text, the 'fertility' lens in src/render/types.ts and src/render/lens.ts, the development fixture, and every test. Nothing named fertility or fert may remain in src/core, src/content or src/render. Prove with tests: land the flood covered bears the same full crop year after year; land the water did not reach cannot be sown; land covered only briefly bears less.
4. HOMES hold 5, 7, 9, 12 and 16 people (src/content/houses.ts), with tests adjusted.
5. DIKES AND CANALS NEED NO DISCOVERY. Remove the discovery basinIrrigation altogether (the type, the table and its order, the shaduf's dependence on it, the check in the commands, the text, the development mission, an icon if one is listed, the tests). Sixteen discoveries remain.
6. WORDS AND WATER. No sentence shown to the player may contain the word deben: reword those in the core's text tables to "measures of grain" (for example "Sell goods worth {n} measures of grain"; "Costs {n} measures of grain"); keep the keys, the internal names and the numbers. Check that a canal counts as a home's water only while it carries water, and that a home beside flood water has water (with a test for each; fix the rule if it is otherwise).
7. THE WHOLE-GAME TOWN (the integrator's scripted town in tests/unit/core) must succeed on the new land with the new capacities and no fertility: move its buildings to where a sensible player would now put them (homes and workshops on the bank, fields in the basin, a well for homes away from the river). Adjust numbers, not rulings, and record every changed number with its reason. Print its yearly table (people, homes by level, food days at the low point, ma'at, flood peak) and put it in your notes.
8. NOTES: a dated section in core-land.md (the new bands with their numbers, how channels are placed, what the tests prove, what a mission author must know: how wide the crest is for each plain width, how many people it holds) and in core-rules.md (what was removed and changed, and the town's new table).

Finish with: npx vitest run tests/unit/core tests/unit/render src/art (all must pass), npx tsc --noEmit (no errors outside src/ui, src/bots and their tests), npx biome check on your files, then the report. Put the town's yearly table in the summary.`

const H1 = `${RULES}
YOUR PACKAGE: the history notes. The game promises honest history: give every building, discovery, great work and good a short note of what is known, and gather the sources. (The missions are not written yet; another engineer will check all text against the research when they are.)

Read the research as the authority, the sections you need (grep the headings first): docs/research/00-synthesis.md (short: start here), docs/research/egypt/05-economy-labour-technology-trade.md, 06-society-religion-daily-life.md, 07-monuments-and-construction.md, 08-sites-gazetteer-and-pitfalls.md (its list of pitfalls above all), 01-nile-geography-and-flood.md, and the period documents 02 and 03 where needed. Each document ends with a verification log: a point it marks uncertain or corrected must be worded with that in mind. Then read docs/design/notes/designer-rulings.md from "After the fact-check of the research" to the end: it lists what the game must not state as fact and how certain things are to be worded.

OWN: src/content/text/history.en.ts (new; add it to src/content/text/index.ts, the one line that merges it), src/content/sources.ts (new), tests/unit/content/history.test.ts, docs/design/notes/history-notes.md.
NOT YOURS: everything else. The lists of buildings, goods, discoveries and great works are in src/content (buildings.ts, goods.ts, discoveries.ts, monuments.ts) and src/core/types.ts; another engineer is removing the discovery basinIrrigation now, so write no note for it.

DO
1. History notes, one to three plain sentences each, for a reader who knows nothing of Egypt: every building (key b.<id>.h), every discovery (disc.<id>.h), every great work (b.<id>.h for its building), every good that needs one (good.<id>.h), and these general notes: note.flood (how the flood worked, and that the river did not answer prayer: the Egyptians believed it did), note.floodNames (the names of the flood heights follow Pliny, a Roman writer of the first century AD, whose gauge is not known; the game uses them as its own scale), note.forecast (the forecast is the game's own device; nilometer readings were used to reckon the harvest and the tax), note.land (the banks are the highest ground; most people expect the opposite), note.homes (the ladder of homes is the game's simplification; standing came from office and the king's favour), note.labour (crews of paid and fed Egyptians built the great works, never slaves; it is thought that many farmers served while their fields lay under water; the duty was a burden), note.value (no coins; the game reckons goods against grain), note.maat (what ma'at meant, and that the game's number is its own measure), note.music (no melody of ancient Egypt survives: the music is an evocation). Say what is known and, where it matters, what is uncertain or simplified. Only what the research supports; where it marks a point unverified, either leave the point out or say that it is uncertain. No dates for first appearances that the research could not find (the potter's wheel, the plough, plank boats). The market: scenes of barter are first carved in Old Kingdom tombs; earlier it is a guess.
2. src/content/sources.ts: export const SOURCES: the works the game's history rests on, grouped by subject, as short citations taken from the research documents' own source lists (author, title, year; no links), for the About screen. Take only works the documents list as opened and read; do not add from memory.
3. A test: every building, discovery and great work in the content has a history note; every note is between 40 and 420 characters; no note contains the tell-tale words of the pitfalls (the test lists them: for example "slave" near "pyramid", "camel", "coin" unless preceded by "no", "pharaoh", "deben", "aliens", "curse").
4. Notes file: for each history note, the research section it rests on (a table: key, document and section), and anything you left out because the research did not support it.

Finish with the checks named in the rules, then the report (say how many notes you wrote and name anything the research could not support).`

// ------------------------------------------------------------------ app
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

SINCE THIS PACKAGE WAS BEGUN (it was interrupted: most of your files exist; read them, keep what is right and finish):
- No fertility: the lens menu offers none, flood, water and reach, and the ground card says nothing of fertility. Another engineer is removing 'fertility' from Lens (src/render/types.ts) and from the tile view while you work: use neither. If tsc shows errors inside src/core, src/render, src/bots or tests that are not yours, they are work in progress: ignore them and say so.
- The app-layer engineer left requests for you in docs/design/notes/app.md: apply them (how src/main.tsx wires the session, storage, settings and native bridge; theme.css rules for html.large-text and html.reduced-motion, and insets read as var(--inset-top, env(safe-area-inset-top)); the order of the back handlers; binding.setPaint(placement.paintsWithOneFinger()); placement.aim() whenever the camera moves; a waiting decision card is always shown, because it holds the clock; a plain notice when storage.available is false; the self-test must not overwrite the player's automatic save: give its session createStorage(createMemoryStore())).
- Sound exists now: docs/design/notes/audio.md says what the app must call. Wire it in App.tsx: createAudio() from src/audio; unlock() on the first touch; suspend() and resume() when the page is hidden and shown and from the native bridge's pause and resume; setVolumes from the settings; every Session.onFx effect to audio.fx; setScene from the play screen whenever season, flood, zoom or ma'at changes; play(soundId) for taps, sheets, placing, refusals.
- "Showing what the core says" in docs/design/03-interface.md: alerts through alertLine, a lost mission through lossReason, failed goals marked.
- One edit outside your files is yours: in src/app/session.ts change DAY_MS from 800 to 900 (the designer's ruling: a year of about five and a half minutes) and adjust any test in tests/unit/app that assumed 800.
- Placement warnings matter more on the new land: when the ghost stands on ground that a flood can cover, the placing bar says at what height ("Under water in a flood of 17 cubits or more"), from the views.

Finish with the checks named in the rules, then the report.`

const A3 = `${RULES}
YOUR PACKAGE: the panels. The eight panels of the play screen, the decision card and the flood report, as "Panels" and "Things that interrupt" in docs/design/03-interface.md describe. Read that document, src/core/views.ts, and docs/design/notes/ui-play.md (the play-screen engineer's notes on how panels are mounted and what props they get).

OWN: every file under src/ui/panels/ except index.ts (the stand-ins there are yours to replace; keep each component's name and props; put your styles in src/ui/panels/panels.css and import it from your components), tests/e2e/panels.spec.ts, scripts/dev/shot-panels.mjs (vite port 5189; PNGs to test-results/panels/), docs/design/notes/ui-panels.md.
NOT YOURS: everything else, including src/ui/panels/index.ts, theme.css and the play screen (use the classes and components they offer: sheet.tsx, icons.tsx, hooks.ts). Another engineer is writing the menus in src/ui/menus/ now.

WHAT TO BUILD: calendar and river (the year ring, today's level and the forecast, the last five floods, the last report); labour (today by category: wanted, given, short; free hands; the five priorities with up and down buttons; the call-up choice with its cost in words); stores (three classes, each good with amount and trend, store room, days of food); ma'at (value, target, each part in plain words, the festival button with its cost and why not); knowledge (points, what the scribes can run against what is asked, discoveries with cost, effect and a learn button); trade (partners, standing orders with steppers, expeditions with needs and returns; a plain line when there is no dock or office yet); goals (goals, mastery goals, open requests with a hand-over button); log; the decision card (options that cannot be paid are dimmed with the reason); the flood report (with a button that closes it and switches the flood lens to that year's height). Every number has a label; every refusal says why; steppers and buttons are thumb-sized; long lists scroll inside the sheet. Each panel sends commands through the session and reads only views.

${SEE}
Shots to take: every panel, the decision card and the flood report in portrait, and three of them in landscape, on a game some years in (use fastForward and a few commands in the script to get there; if a bot exists in src/bots you may use it).

TESTS (Playwright): each panel opens from its chip or the More menu and closes; a priority moves and the labour table follows; a discovery is learned when affordable and refused with a reason when not; an order is set and shown; a card option is chosen and the clock resumes; controls are at least 48 by 48 CSS pixels.

THE DESIGNER'S LATER RULINGS FOR THE PANELS:
- Calendar and river: one quiet line says that the names of the flood heights follow Pliny, a Roman writer of the first century AD, and are used here as the game's own scale; another that the forecast is the game's own device (in history the readings were used to reckon the harvest and the tax). Use the keys note.floodNames and note.forecast if the text tables have them (an engineer is writing them now in src/content/text/history.en.ts); otherwise write your own short lines under your own keys.
- Labour: the call-up choice says what it costs in words: the rations the crews eat each day, and for "all year" the ma'at it costs. If no view carries the number of rations, show the sentence without a number and say so in your notes.
- Trade: never show the word deben. Values read "worth 12 measures of grain"; the treasury is "credit with the traders, in measures of grain".
- Nothing anywhere mentions soil fertility. Alerts come through alertLine (see "Showing what the core says" in the interface design).
- Your English goes in src/content/text/panels.en.ts (yours; keys panel.*; add it to src/content/text/index.ts) unless the play-screen engineer's notes name another place for panel text.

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

THE DESIGNER'S LATER RULINGS FOR THE MENUS:
- Saving and loading can be refused with a reason code from src/app/storage.ts (empty, damaged, tooNew, full, unavailable, cancelled): give each a plain sentence (keys ui.save.why.<code>) that says what happened and what the player can do, and show it where the save or load was asked for.
- About: the game's name is always written in full, "Civilization of the Nile", never shortened. One sentence says that the game is an independent, free project with no connection with any other game or publisher. The music line: "The music is made by the game itself as it plays. No melody of ancient Egypt has survived, so it is an evocation with the instruments the paintings show, not a reconstruction." The sources come from SOURCES in src/content/sources.ts if it exists (being written now), grouped by subject.
- The history card's three parts and the general notes (keys note.*, in src/content/text/history.en.ts, being written now) may be shown under "About the history" in the About screen if they exist.
- Difficulty lines: gentle, standard and hard change the river's temper (how far floods stray from the ordinary), the starting stores and how patient the people are: read K.diff* in src/core/constants.ts and say only what is true.
- The title screen's living valley uses the real renderer on a small generated valley: on the new land that is a bank beside the river with fields behind it.

Finish with the checks named in the rules, then the report.`

// ------------------------------------------------------------------ test player and missions
const T1 = `${RULES}
YOUR PACKAGE: a rule-following player for tests, and the balance of the game. Read the game design and the engineers' notes in docs/design/notes/ (core-integration.md has a table of a scripted town by year; designer-rulings.md and core-rules.md say which rules were changed after it and why), then the exports of src/core/index.ts and the views.

OWN: src/bots/* (steward.ts and helpers), tests/unit/bots/*.test.ts, docs/design/notes/balance.md.
${TUNE}

WHAT TO BUILD
1. src/bots/steward.ts: export function createSteward(options?): { step(s, ctx): Command[] }, called once a game day; the caller applies the commands. It plays as a sensible, unhurried person would, from what a player can see: the views (hud, goals, alerts, building advice, labour, stores) and the map through checkPlacement and checkPaint. It should: keep food well ahead (fields on black land the flood reaches, near a granary; fish, gardens and more as they open); keep water within reach; add homes when there is food and work; meet the needs of each home level in turn (pottery, a second food, linen, bread and beer, a shrine, a market, and so on); add store room before stores fill; keep buildings off ground that floods, or dike it; mend what alerts name (no workers, no materials, far from a store); learn discoveries when it can; open trade when there is a dock; answer cards with a reasonable affordable option; meet requests it can afford; and work towards the mission's goals, including a great work with its quarry, bricks, rations and call-up. Options set how careful or greedy it is, so that tests can play well and badly. It must be deterministic.
2. Tests that play: the dev mission on gentle, standard and hard for 15 years each (print a table by year: people, homes by level, food days at the low point, ma'at, rank, flood peak; and when each milestone was reached). On standard the steward reaches the standing of a town and finishes a mastaba; on gentle it never has a hunger year; on hard it survives. A careless steward (homes first, food late) suffers but the game stays winnable afterwards. No run throws, and none ends in a state from which nothing can be done.
3. Balance. Use the runs to judge the game as a designer: Is the first year too hard or too slow? Does a poor flood hurt without ending the game? Is any building never worth placing, or any good always short or always piled up? Do homes climb at a satisfying pace (first level 2 within a year or so, level 3 within three or four)? Is a year of five minutes full enough, with something to decide each season? Change numbers until the answers are good, keep the core tests passing, and write what you found and changed in balance.md, with the tables before and after.

SINCE THIS PACKAGE WAS BEGUN (it was interrupted, and then the land was redrawn): src/bots holds your earlier, unfinished work, written for the old land. Read it, keep what is right and change what assumed the old land. Read the last section of designer-rulings.md, technical design 5.2 and 5.5, and the newest sections of core-land.md and core-rules.md (the engineer who redrew the land says there how wide the crest is, how many people it holds and how the scripted town now fares).
- On the new land a sensible player puts homes and workshops on the crest of the river bank; paints fields in the basin behind it, lowest ground first (it is watered in every flood); uses the desert edge with a well when the bank is full; digs a canal through the bank to water gardens and fields beside the town; and rings low buildings, or the town, with a dike when the upper end of the forecast is above the ground they stand on. The steward must do the same, from what a player can see.
- There is no soil fertility; homes hold 5, 7, 9, 12 and 16; dikes and canals need no discovery.
- More questions for the balance: how often is a home on the crest flooded in 15 years on each difficulty, and does the warning (the forecast and its alert) come early enough to dike in time? Does a low flood (13, then 12) hurt without ending the game, as the research says it did (about a quarter, then two fifths, of the basin left dry)? Is the bank of the development valley wide enough for a town? You may change the heights and widths in the map generator (src/core/mapgen.ts) within the properties of 5.2 if play shows they are wrong; keep its tests passing and say what you changed.

Finish with the checks named in the rules, then the report (put the standard-difficulty table in the summary).`

const MISSION_COMMON = `Read the game design (sections 13 and 14 above all), src/core/types.ts for MissionDef and its parts (map parameters, starting stores and buildings, what is allowed, flood, partners, expeditions, requests, cards, goals, mastery goals, tutorial steps), src/content/missions/dev.ts as an example, docs/design/notes/balance.md and designer-rulings.md, and the research that is the authority for all history: docs/research/egypt/08-sites-gazetteer-and-pitfalls.md (the places, their ancient names and the mistakes to avoid), 01-nile-geography-and-flood.md, and the period document named below. Read the sections you need (grep the headings first), not whole documents.

HISTORY IS HELD TO THE RESEARCH. Every statement of fact in a briefing, a history card or an afterword must be supported by the research documents; where they say the evidence is thin or disputed, say so in the card. If the research contradicts the design's idea for a mission (a date, a name, something that did not yet exist), follow the research, adjust the mission and record the change in your notes. Never invent a person, a quotation, a figure or a find. No myths as fact. Dates carry "c." where approximate. Never the word deben (say "measures of grain"); never "pharaoh" (say "the king"); no date for a first appearance the research could not find.

EACH MISSION HAS
- A map: generation parameters that make a valley with the character of the real place (width of the plain, where the desert and the stone lie, both banks or one), and a start. The land was redrawn (technical design 5.2; the newest section of docs/design/notes/core-land.md says how wide the crest of the bank is for each width of plain and how many people it holds): the town stands on the river bank, the fields lie in the basin behind it, and a mission that asks for a large town needs a wide plain, a second bank with a ferry, rises, or homes on the desert edge with wells. Check in the test that the valley can hold what the goals ask.
- What is allowed: only buildings, goods and discoveries the period had; each mission adds the new things the design table lists for it. Dikes and canals need no discovery (list the paint tools); the scribes' office from mission 3; the school of scribes from mission 7; granite from mission 5, by expedition from Abu (Elephantine); stone, copper, gold, cedar and incense come by expedition wherever the mission can offer one, and river partners deal in everyday goods; mission 1 has no market, and the cards of missions 2 and 3 list the market as uncertain.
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

WHAT THE RESEARCH HAS ALREADY CHANGED. The designer's rulings (docs/design/notes/designer-rulings.md) hold the full list; its last two sections, "After the fact-check of the research" and "After the synthesis of the research", are the newest and win over everything older, this summary included. Follow them unless the research documents give you a better-supported choice, and say so if they do.
- Mission 1: the first farming villages lived mainly on fish, with crops adding food that can be stored; no mud brick, no metal, no named gods, no boats (people arrive on foot), no cemetery, no market, no dikes or canals to dig, no discoveries. Fishing comes first and fields second; grain goes into storage pits or a simple granary; homes stay reed huts (a reasoned guess: the sites have hearths and storage pits, and the card says so); the flood reaches the basin through its channels by itself. The goal is to come through three floods, one of them poor, on what was stored.
- Mission 2: no writing and no named ruler yet; the brewery, the oval ceremonial court (without detail) and the leaders' cemetery are the well-evidenced things. The goal is "raise the town's great shrine", not the shrine of a named god: that the falcon god was worshipped here this early is inferred from later evidence, and the card says so. Dikes and canals are allowed. Say "one of the largest settlements", not the largest.
- Mission 3: worded "White Walls (Inebu-hedj, later Memphis), c. 3100 BC". Tradition supplies the founding by Menes ("it is said that..."); the date is the modern estimate for the start of the First Dynasty; the early city has not been found. Copper tools belong here already. The scribes' office is allowed, and the card says that writing at this date means labels, seals and the names of years, and that the oldest written papyri yet found are about five centuries later.
- Mission 4: the Step Pyramid grew in stages from a square mastaba; Imhotep is credited with it, not proven to have designed it; his attested title is chancellor.
- The history cards of missions 1 and 2 say, under what the game changed, that ma'at, the season names Akhet, Peret and Shemu and the names of the flood heights are later than the mission and are used throughout for the sake of one clear set of words.

The first mission is a new player's first ten minutes: its tutorial steps must take someone who has never played a city-builder from an empty riverbank to a village that has come through a flood, one clear instruction at a time, each step complete when the thing is done (a home placed, a field painted, a granary built, the first flood watched, the first harvest in). Keep every step to two short sentences. Later missions introduce each new thing with one or two steps, then leave the player alone.

Finish with the checks named in the rules, then the report (name each mission's goals in the summary).`

const M2 = `${RULES}
YOUR PACKAGE: missions 5 to 8 and free building. Giza under Khufu c. 2570 BC; Upper Egypt in the lean years c. 2150 BC; the Faiyum under Senusret II c. 1875 BC; Waset (Thebes) under Hatshepsut c. 1470 BC. Period documents: docs/research/egypt/02-origins-to-old-kingdom.md (missions 5 and 6), 03-middle-and-new-kingdom.md (missions 7 and 8), and 07-monuments-and-construction.md for the great works. Missions 1 to 4 are written (src/content/missions/, docs/design/notes/missions.md): read one of them and its test first and follow the same pattern.
${MISSION_COMMON}

OWN: src/content/missions/m5-giza.ts, m6-lean-years.ts, m7-faiyum.ts, m8-waset.ts, free.ts, src/content/missions/sources.ts (add to it), src/content/index.ts (register them), src/content/text/missions-b.en.ts (and add it to src/content/text/index.ts), tests/unit/missions/m5-8.test.ts, docs/design/notes/missions.md (add to it). You may improve src/bots/*.
${TUNE}

WHAT THE RESEARCH HAS ALREADY CHANGED. The designer's rulings (docs/design/notes/designer-rulings.md) hold the full list; its last two sections, "After the fact-check of the research" and "After the synthesis of the research", are the newest and win over everything older, this summary included. Follow them unless the research documents give you a better-supported choice, and say so if they do.
- Mission 5: c. 2570 BC, inside Khufu's reign on the dates the research uses; no Sphinx and no later pyramids on the plateau; where Khufu's own builders lived has not been found, so the workers' town is inferred from the later one. Copper tools are not new here. New: the great pyramid, granite by expedition from Abu (Elephantine, the island beside modern Aswan), and boat crews bringing fine stone late in the work.
- Mission 6: the briefing does not say that poor floods ended the Old Kingdom. The kingdom has come apart, governors rule their own districts, the causes are argued over, and the game sets a run of poor floods as the test. Do not say Egypt was reunited in a given year. The town stands on its own granaries, and may help or refuse its neighbours.
- Mission 7: the Faiyum under Senusret II, c. 1875 BC; he is "credited with" beginning the works there; the planned town Hetep-Senusret (Lahun) is being founded; Egyptian names, not the later Greek ones; copper, not bronze; none of the later kings' works. The dikes, sluices and area gained are game design, not record: say so in the card. The school of scribes first appears here.
- Mission 8: Hatshepsut's Waset, c. 1470 BC, running to about 1464 BC: the terraced temple under way, then the obelisks while it is building (seven months in the quarry "by the inscription on its base"). No shaduf, none of the later temples and colossi, and nobody says "pharaoh". Bronze is allowed here.
- The shaduf belongs to no mission of this version: allow it in free building only.

Free building: three open-ended valleys (small, medium, large; ids free-small, free-medium, free-large) with everything allowed, no way to lose except by losing all the people, and a ladder of mastery goals to aim at (a town, a city, each great work). The difficulty sets the river's temper.

Finish with the checks named in the rules, then the report (name each mission's goals in the summary).`

const M3 = `${RULES}
YOUR PACKAGE: the accuracy pass. The game promises honest history: check that it keeps the promise. The history notes for buildings, discoveries and goods and the list of sources are already written (src/content/text/history.en.ts, src/content/sources.ts, docs/design/notes/history-notes.md): check them with everything else, and add any note that is missing.

Read the research documents as the authority: docs/research/egypt/05-economy-labour-technology-trade.md, 06-society-religion-daily-life.md, 07-monuments-and-construction.md, 08-sites-gazetteer-and-pitfalls.md (its list of pitfalls above all), and the period documents 02 and 03 where needed. Read the sections you need (grep the headings first).

OWN: every file under src/content/text/ and src/content/missions/ and src/content/sources.ts for corrections of fact and wording, src/ui for wording only (sentences written inside components), tests/unit/content/*.test.ts, docs/design/notes/history-check.md.

DO
1. The accuracy pass: read every English text table and every mission file as a critical historian. List each statement of historical fact in history-check.md with the research section that supports it, or mark it unsupported; then correct or soften every unsupported or wrong statement in the text itself. Look for anachronisms in what each mission allows (things the period did not have) and fix them. Look for anything that states belief as fact, and for names in forms the research warns against.
2. Hold every text to the designer's rulings (docs/design/notes/designer-rulings.md, the last two sections above all): no "deben", no "pharaoh", no date for a first appearance the research could not find, the strike dated only "year 29 of Ramesses III, in the twelfth century BC", Abu as Elephantine, the five days as the days between the years, the market before the Old Kingdom as a guess, the cards of missions 1 and 2 saying which words are later than the mission.
3. A test that every mission has the three parts of its history card, its afterword and at least two sources, that every date in a mission's text before 664 BC carries "c.", and that no text shown to the player contains the pitfalls' tell-tale words (the test lists them; for example "slave" beside "pyramid", "camel", "coin" unless preceded by "no", "pharaoh", "deben").

Finish with the checks named in the rules, then the report (say how many statements you checked, how many you corrected, and name the most serious).`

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
7. Write docs/design/notes/integration.md: what you fixed, what is still weak, the budget numbers, and a list of every screenshot worth showing on the project page. The pictures now in docs/media/ show the old land (the valley was redrawn after they were taken): replace them all with new ones from the finished game (six to eight, PNG, at most 1200 pixels on the long side, each under 600 KB: the title, a town on the river bank in portrait and in landscape, the flood standing in the basins, the flood lens, a great work, a panel, the briefing with its history card), and list them with one line each in docs/media/README.md.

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

// The land comes first on its track: the test player and the missions are built on it.
const trackLand = chain([
  ['the land redrawn (L0)', 'Land', L0],
  ['test player and balance (T1)', 'Missions', T1],
  ['missions 1 to 4 (M1)', 'Missions', M1],
  ['missions 5 to 8 (M2)', 'Missions', M2],
  ['accuracy pass (M3)', 'Missions', M3],
])

const trackApp = (async () => {
  const a2 = await run('play screen (A2)', 'App', A2)
  if (!a2.ok) return false
  const both = await Promise.all([run('panels (A3)', 'App', A3), run('menus (A4)', 'App', A4)])
  return both[0].ok && both[1].ok
})()

const trackNotes = chain([['history notes (H1)', 'Missions', H1]])

const ok = await Promise.all([trackLand, trackApp, trackNotes])
let whole = false
if (ok[0] && ok[1] && ok[2]) {
  const r = await run('the whole app (X3)', 'Integration', X3)
  whole = r.ok
}
return { landAndMissionsDone: ok[0], appDone: ok[1], notesDone: ok[2], wholeDone: whole, packages: done }
