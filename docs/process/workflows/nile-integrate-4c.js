export const meta = {
  name: 'nile-integrate-4c',
  description: 'Put the finished parts together in small packages: the loose ends of the interface, then the loose ends of the rules, a play-through on a phone-sized screen, and the measurements, Android build and pictures',
  phases: [
    { title: 'Interface', detail: 'requests that fell between the play screen, the panels, the menus and the core views' },
    { title: 'Rules', detail: 'requests that change a rule or a number, with every mission played again' },
    { title: 'Play', detail: 'the first missions played through the real interface, and what a player stumbles on put right' },
    { title: 'Measure', detail: 'budgets, the Android build, the pictures and the notes' },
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

// ------------------------------------------------------------------ packages
const XA = `${RULES}
YOUR PACKAGE: the loose ends of the interface. The play screen, the panels and the menus were built by three engineers, each within their own files; what fell between them, and between them and the core's views, is yours. Missions 1 to 4 are being written at this moment by another engineer, and missions 5 to 8 and three valleys for free building follow: do not touch their files, and expect src/content/index.ts and src/content/text/index.ts to change under you.

BROWSER TESTS WHILE OTHERS WORK. Do not run  npx playwright test  with the repository's own configuration: it empties test-results/ (other people's pictures are there) and uses the shared port 4173 and the shared dist folder. Use a private configuration instead: a copy of playwright.config.ts in /tmp/claude-0/s/069141286365/scratchpad/xa/ whose outputDir is /tmp/claude-0/s/069141286365/scratchpad/xa/pw-out and whose webServer builds to and serves /tmp/claude-0/s/069141286365/scratchpad/xa/dist on port 5221 (npx vite build --outDir <that folder> --emptyOutDir, then npx vite preview --outDir <that folder> --host 127.0.0.1 --port 5221 --strictPort; add --bypass-lock if Vite refuses because another server is running), with testDir pointing at the repository's tests/e2e and baseURL at your port. Screenshot scripts likewise take your port. Stop every server you started, by its process id.

OWN: everything under src/ui/, src/app/ and src/input/; src/main.tsx; tests/e2e/, tests/unit/app/, tests/unit/input/ and tests/unit/ui/; scripts/dev/shot-app.mjs, shot-panels.mjs and shot-menus.mjs; src/content/text/ui.en.ts; docs/design/notes/integration.md (new: your notes), integration-todo.md (mark what you finish), app.md, ui-play.md, ui-panels.md and ui-menus.md. In the core you may ADD views and reasons and nothing else: src/core/views.ts, selectors.ts (or the selector files beside it), types.ts, index.ts and commands.ts, with tests in a new file tests/unit/core/c4-views.test.ts. One-line edits, re-reading the file just before each: src/content/missions/dev.ts (the hidden mark), src/content/text/index.ts (add the ui table) and the two sentences named below in the core's text tables. NOT yours: any rule or number in src/core (constants.ts, the flood, fields, labour, homes, trade), src/content/missions/ apart from dev.ts, src/bots/, tests/unit/missions/, tests/unit/bots/, src/art/, src/render/, src/dev/, src/audio/, android/, .github/.

WHERE THIS STANDS. A first attempt at this package was cut off by a usage limit after about 27 minutes. It had begun on every step and changed 63 files (the core's new views with tests/unit/core/c4-views.test.ts; tests/e2e/helpers.ts and the four browser test files; src/ui/menus, panels and game; src/ui/history.tsx, goals.ts and game/clear.ts; tests/unit/ui/ and tests/unit/app/missions.test.ts), but wrote no notes and marked nothing done, and it left at least one thing broken: tests/unit/ui/placing.test.ts imports a type, Ghost, that src/input/placement does not export. Trust the code and the tests, not an impression: start with npx tsc --noEmit and npx vitest run tests/unit/app tests/unit/input tests/unit/ui tests/unit/core to see what stands, read what was written for each step, then finish each step and check it. Missions 1 to 4 are now finished; missions 5 to 8 and the three free valleys are being finished at this moment (their files and src/content/index.ts change under you).

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish a step, add one line under the heading "Progress" in docs/design/notes/integration.md (make the heading if it is not there): the step, what now works and passes, and what is left of it. If you find such lines when you start, they are your predecessor's: begin where they end, after checking that what they claim is true (run the tests they name).

READ FIRST: docs/design/notes/integration-todo.md from top to bottom (the designer's list of requests; the newest sections hold rulings), then ui-play.md, ui-panels.md, ui-menus.md and app.md (the last part of each: what each engineer asked of the others), then the code as you need it.

DO
1. The development mission is a test fixture and is never shown to a player. Give MissionDef an optional \`hidden\` mark (say in its comment what it means), set it on the development mission, and let no menu, list, title picture, campaign order, lock rule or "next mission" show or count a hidden mission. The campaign is every mission that is neither hidden nor a valley for free building, in \`order\`.
2. Free building. A valley for free building is any mission that is not hidden and whose id begins with "free" (three are being written: free-small, free-medium, free-large; today the content has none, so the development mission must stop playing that part). The title shows "Free building" only when the content has such a valley; its briefing offers the valleys as a choice of size beside the difficulty (each valley's own \`<text root>.size\` if the text exists, otherwise its title), remembers the last choice, and starts the chosen one. With one valley there is no choice to show. Unit-test the selection with sample content (none, one, three, a hidden one among them); do not make a test depend on the shipped content having them yet.
3. No test may depend on which mission comes first. Add to the test hook (?hooks=1, window.__nileApp) a way to start a mission by its id at a difficulty and show the play screen, as if the player had chosen it. The browser tests (play.spec.ts, panels.spec.ts, smoke.spec.ts, menus.spec.ts) and the screenshot scripts start the development mission ("dev") that way wherever they need a town to work on; one test keeps going from the title through the first mission card and its briefing by touch, and asserts only that the play screen appears and the page reports no error. The self-test (src/app/selftest.ts) plays the development mission by id (it must keep passing: it is what the Android emulator test waits for). Counts that came from one mission's data (the goal lines on the end screen) are read from that mission.
4. Every request in integration-todo.md that concerns the interface, the app layer, the browser tests or the core's views. That is the sections "From the play screen", "From the history notes" (the notes shown where the player meets the thing, folded away by default on a small screen; About shows the sources and the credit for the music), "From the panels" (add to the core the views they had to work out for themselves: past floods, the log, the rations a call-up costs each day, why a partner is closed; two reasons instead of one "busy" for an expedition; then let the panels read those views), "From the menus" (a finished game, won or lost, is not kept as the automatic save and is not offered by Continue; "Save to a file" and "Load from a file" on the pause menu's save and load sheets, through the storage layer and the native bridge that already carry export and import, with the refusal sentences that exist; goal sentences without "(now 24)" once the goal is reached; say what MissionDef.historyCards holds), and from the other sections: the placing bar says "No room for a dike on the river side" when the chosen spot can flood and touches the river; the flood lens's legend says what the pale ground is ("stays dry at this height"); the reach lens's hint says that people cross a flooded road slowly and flooded reeds hardly at all; the play screen opens with the town centre in the clear part of the map in landscape as in portrait (nothing of the interface over it); one history sheet, not two; the leftovers of the stand-ins removed. Two sentences in the core's text: b.sunTemple.d becomes "A court with an altar and an obelisk of masonry", and goal.exports must not say "deben" (say "worth {n} measures of grain"). Items about rules, numbers, missions, the test player, art, sound and pictures are for later packages: leave them, unmarked.
5. Look at it. Take the screenshots again with the three scripts on your port (the development mission after two or three years: the play screen in portrait at 360 by 740 and 412 by 915 and in landscape at 915 by 412; each panel; the menus with sample missions in the page, three free valleys among them). LOOK at the pictures with the Read tool (at most six a round, two rounds at least) and fix what a player would stumble on: text that does not fit, a control under another, a history note that pushes the thing it explains off the screen.
6. Everything of yours passes together: npx tsc --noEmit with no error in your files (say which files of others have errors, if any); npx biome check on your files; npx vitest run tests/unit/app tests/unit/input tests/unit/ui tests/unit/core; the browser tests with your private configuration, all of them, twice over. In integration-todo.md put "(done, first integration package)" at the end of each line you finished, changing nothing else in the file; in integration.md write what you did, what you decided and what you left, with the reason.

Finish with the structured report: be plain about what does not yet work.`

// ------------------------------------------------------------------ run
const EFFORT = 'high'
const done = []
const run = (label, phaseName, prompt) =>
  agent(prompt, { label, phase: phaseName, schema: REPORT, effort: EFFORT })
    .then(r => ({ label, ok: !!r, report: r }), e => ({ label, ok: false, error: String((e && e.message) || e) }))
    .then(r => { done.push(r); log(`${label}: ${r.ok ? 'finished' : 'did not finish'}`); return r })

phase('Interface')
const xa = await run('loose ends of the interface (XA)', 'Interface', XA)
return { interfaceDone: xa.ok, packages: done }
