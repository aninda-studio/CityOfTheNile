export const meta = {
  name: 'nile-play-4e',
  description: 'Play the first missions through the real interface on a phone-sized screen and fix what a player stumbles on; then measure the game, build it for Android and take its pictures',
  phases: [
    { title: 'Play', detail: 'missions 1 and 2 by touch, in portrait, on a small phone and in landscape' },
    { title: 'Measure', detail: 'the checks of the automatic build, the budgets, the Android build, the self-test and the pictures' },
  ],
}

const REPO = '/home/user/CityOfTheNile'

const RULES = `
CONTEXT: You are one of several engineers building "Civilization of the Nile", an original open-source city-building game about ancient Egypt for Android phones (TypeScript, a 2D canvas map, a Preact interface, all inside an Android WebView; fully offline; no adverts, no purchases, no data collection). Repository: ${REPO}. Other engineers work in the same checkout at the same time, each on their own files.

WHAT EXISTS: the design (docs/design/01-game-design.md, 02-technical-design.md, 03-interface.md), a finished and tested simulation core (src/core, public surface in src/core/index.ts, views in src/core/views.ts), content tables (src/content), English text tables (src/content/text, with tr(key, args)), a map renderer (src/render, createRenderer in src/render/index.ts, contract in src/render/types.ts), procedural art (src/art), the app layer (src/app: session, storage, settings, native bridge, self-test; src/input: gestures and the placing controller) and generated sound (src/audio, createAudio in src/audio/index.ts). The app-layer contract is src/app/contract.ts. Engineers' notes are in docs/design/notes/.

INDEPENDENT REVIEWERS HAVE BEGUN: two reviews (the Android shell and privacy; history and originality) are in and their findings fixed; docs/design/notes/review-fixes-ui.md, review-fixes-shell.md and review-fixes-core.md say what changed. Headings are no longer set in small capitals (25 December 2026).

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

const XC = `${RULES}
YOUR PACKAGE: play it through. Everything is built: the rules, eight missions, three valleys for free building, the play screen, the panels, the menus, the sound and the art; the loose ends between them have been tied in two earlier packages (docs/design/notes/integration.md and integration-todo.md say what was done). Nobody has yet played the game from the title to a won mission through the real interface. You do, as a new player on a phone would, and you put right what such a player stumbles on. You own the whole repository except android/, .github/, src/art/ and the history in the text tables (wording that does not match the screen is yours to change).

BROWSER TESTS WHILE OTHERS WORK. Do not run  npx playwright test  with the repository's own configuration: it empties test-results/ (other people's pictures are there) and uses the shared port 4173 and the shared dist folder. Use a private configuration instead: a copy of playwright.config.ts in /tmp/claude-0/s/069141286365/scratchpad/xc/ whose outputDir is /tmp/claude-0/s/069141286365/scratchpad/xc/pw-out and whose webServer builds to and serves /tmp/claude-0/s/069141286365/scratchpad/xc/dist on port 5231 (npx vite build --outDir <that folder> --emptyOutDir, then npx vite preview --outDir <that folder> --host 127.0.0.1 --port 5231 --strictPort; add --bypass-lock if Vite refuses because another server is running), with testDir pointing at the repository's tests/e2e and baseURL at your port. Screenshot scripts likewise take your port. Stop every server you started, by its process id.


KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish a step, add one line under the heading "Progress" in docs/design/notes/integration.md (make the heading if it is not there): the step, what now works and passes, and what is left of it. If you find such lines when you start, they are your predecessor's: begin where they end, after checking that what they claim is true (run the tests they name).

DO
1. A play-through script of your own (scripts/dev/play-through.mjs: headless Chromium, touch events, your port; a screenshot at each step into /tmp/claude-0/s/069141286365/scratchpad/xc/shots/): mission 1 from the title, by touch alone, following each step of its guide exactly as written, until the mission is won or three game years have passed; then mission 2 for three game years (the steward in src/bots may advise the script where to build, but every action goes through the interface: a tap on the bar, a tap or drag on the map, a tap on Confirm). LOOK at the pictures with the Read tool (at most six a round). Fix what a player would stumble on: a step of the guide that cannot be completed or names a control that is not there; a control that does not respond or lies under another; text that does not fit; a panel that hides what it explains; a number without a meaning; an alert that nags; a refusal without a reason; a moment when nothing tells the player what to do next. At least three rounds for mission 1 and two for mission 2, then one round of each in landscape (915 by 412) and one of mission 1 at 360 by 740.
1b. Two things the designer saw in pictures of 25 December 2026: the guide's card still stands on the screen after the mission is won and play goes on (it should leave with the victory); and on a phone the card covers about a fifth of the map with no way to put it aside: give it a small, clearly named control that folds it to one line, which unfolds again on a touch and by itself when the next step begins. Keep the touch targets of docs/design/03-interface.md and the reading order for a screen reader.
2. While a building is being placed, the placing bar says at how many cubits its ground floods ("This ground floods at 16 cubits"; "Stays dry in all but the highest floods" on the crest), from the core's own figures.
3. Wiring, checked by a test or by your own eyes and listed in your notes with how you checked: the sound starts on the first touch, follows the volumes in the settings, changes with the season and the flood, and falls silent when the app goes to the background; a short buzz on Confirm and on a refusal (through the native bridge; nothing where there is no bridge); the screen stays on while a game runs and not on the menus; the Android back button does what docs/design/03-interface.md says on every screen; a game saved by the app's own automatic save is found by Continue after the page is reloaded, in the middle of a flood, with the same day, people and stores.
4. The self-test (?selftest=1) passes in the built app within 60 seconds and prints its line (build to /tmp/claude-0/s/069141286365/scratchpad/xc/dist, serve it on your port, read the console).
5. Everything passes together: npx tsc --noEmit, npx biome check ., npx vitest run, and the browser tests with your private configuration, all of them, twice over.
6. Add a dated section "Played through" to docs/design/notes/integration.md: what you fixed, round by round; what is still weak; what a person with a real phone should look at first.

Finish with the structured report: be plain about what does not yet work.`

const XD = `${RULES}
YOUR PACKAGE: measure it, build it for Android, and take its pictures. The game is built, integrated and played through (docs/design/notes/integration.md). You own the whole repository except android/ and .github/ (if either needs a change, describe it exactly in your report: the designer makes it). Nobody else is working in the checkout now, so you may use the repository's own Playwright configuration, port 4173 and the dist folder; for a development server use port 5241.


KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish a step, add one line under the heading "Progress" in docs/design/notes/integration.md (make the heading if it is not there): the step, what now works and passes, and what is left of it. If you find such lines when you start, they are your predecessor's: begin where they end, after checking that what they claim is true (run the tests they name).

DO
1. The checks the automatic build on GitHub will run, in its order (.github/workflows/ci.yml): npm run typecheck, npm run lint, npm test, npm run build, npm run test:e2e -- --trace off. All must pass. Fix what fails at its cause; never weaken or skip a check.
2. The budgets of section 9 of docs/design/02-technical-design.md: the size of the bundle, the time to the title screen, the time of one day's step in a large town, the frame time on mission 3 after the steward has played ten years, the memory of the page if you can read it. Print them in a table against the budget. If one is over, fix the worst cause and measure again; say what you could not bring under.
3. Android: export ANDROID_HOME=/opt/android-sdk; npm run build:android-assets; then in android/:  ./gradlew --no-daemon -q --max-workers=2 --offline :app:lintDebug :app:assembleDebug :app:assembleRelease  must pass, and  bash scripts/ci/check-apk.sh  on the release APK must pass (run it as ci.yml does). Do not edit android/. The build now checks every library against android/gradle/verification-metadata.xml: if it stops there, report it, do not switch the check off. If the build fails because of the web side, fix the web side. Say the size of each APK.
4. The self-test in the built app (serve dist, open ?selftest=1): its line, and how long it took. The automatic build ran the real game on an Android emulator for the first time on 24 December 2026 (commit 3d16908): the self-test passed there in 15.9 seconds (730 days, 41 people, 24 frames). Its last picture shows the map and the self-test's line but no top strip and no build bar, and a dialog of the emulator's own launcher ("Quickstep isn't responding") lies over the game. Find out whether the self-test hides the interface on purpose, and say so in your notes. The same picture (kept at /tmp/claude-0/s/069141286365/scratchpad/ci/emulator-final.png; look at it) also shows, in its lower right quarter, a large plain brown field with straight edges where the ground should have its drawing: a piece of the map that had not been painted two seconds after the last frame. Find out why (a limit on the pieces painted in one frame, and no further frame asked for while the game stands still?) and put it right, so that a map that is not moving always finishes painting itself, also on a slow phone; prove it with a test that allows one piece a frame. Then change scripts/ci/emulator-smoke.sh (check it with bash -n; you cannot run an emulator here, so keep the change small and plain): after the verdict it dismisses system dialogs, starts the game once more without the self-test, waits some seconds for the title screen and takes a second picture, of the game as a player first sees it. Failing to take that picture must not fail the test; a crash of the game, or a "not responding" report that names the game's own package, must. The Android emulator test waits 60 seconds for it on a slower machine than this one: if it takes more than 15 seconds here, find out why and make it quicker without testing less.
5. Pictures for the project page. The ones in docs/media/ show the old land: replace them all. Eight PNGs from the finished game, at most 1200 pixels on the long side, each under 600 KB, taken by a script of yours (scripts/dev/shot-media.mjs) so that they can be retaken: the title; a town on the river bank in portrait; the same in landscape; the flood standing in the basins with the bank dry; the flood lens; a great work being built; a panel (calendar and river); a briefing with its history card. LOOK at each with the Read tool before you keep it: a picture with a fault in it is a fault to fix or report, not to publish. List them with one line each in docs/media/README.md.
6. Add a dated section "Measured and built" to docs/design/notes/integration.md with the table of budgets, the APK sizes, the self-test's line, and what is still weak.

Finish with the checks of step 1 once more, then the structured report: be plain about what does not yet work.`

// ------------------------------------------------------------------ run
const EFFORT = 'high'
const done = []
const run = (label, phaseName, prompt) =>
  agent(prompt, { label, phase: phaseName, schema: REPORT, effort: EFFORT })
    .then(r => ({ label, ok: !!r, report: r }), e => ({ label, ok: false, error: String((e && e.message) || e) }))
    .then(r => { done.push(r); log(`${label}: ${r.ok ? 'finished' : 'did not finish'}`); return r })

phase('Play')
const xc = await run('played through (XC)', 'Play', XC)
if (!xc.ok) return { playDone: false, measureDone: false, packages: done }
phase('Measure')
const xd = await run('measured, built and pictured (XD)', 'Measure', XD)
return { playDone: true, measureDone: xd.ok, packages: done }
