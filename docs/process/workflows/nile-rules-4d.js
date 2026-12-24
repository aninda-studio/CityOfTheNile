export const meta = {
  name: 'nile-rules-4d',
  description: 'The loose ends of the rules: requests that change a rule or a number, each with a test, and every mission proven winnable again',
  phases: [{ title: 'Rules', detail: 'alerts, granaries, flood channels and reach, homes back from the water, water for placing, tutorial steps, the map generator, contract tests' }],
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

const XB1 = `${RULES}
YOUR PACKAGE: the loose ends of the rules, first half: the rules of the simulation itself. (A second engineer takes the test player, the content tables, the contract tests and the last proof after you.) The simulation, the test player (the steward) and all eight missions are written and each mission is proven winnable by a test. The engineers who built on the rules left requests that change a rule or a number; they are yours, and after each change every mission must still be winnable. Historians are checking the history in the text tables and in the mission files at the same time (wording, and what each mission allows), and the interface is being finished: leave src/ui, src/app and the wording of texts alone, and never rewrite a mission file whole (make small edits, re-reading the file just before each).


KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish a step, add one line under the heading "Progress" in docs/design/notes/core-rules.md (make the heading if it is not there): the step, what now works and passes, and what is left of it. If you find such lines when you start, they are your predecessor's: begin where they end, after checking that what they claim is true (run the tests they name).

OWN: src/core/ (rules, numbers, views where a rule needs one), the tables under src/content/ (buildings, goods, houses, monuments, discoveries, cards; in src/content/missions/ numbers, map parameters, starting stores and tutorial step kinds only, never the history), src/bots/, tests/unit/core/, tests/unit/bots/, tests/unit/missions/ and tests/unit/content/ (new contract tests), docs/design/notes/core-rules.md, core-land.md, balance.md and missions.md (add dated sections), docs/design/notes/integration-todo.md (mark what you finish) and, where a number or rule you change is printed in docs/design/01-game-design.md or 02-technical-design.md, that line. NOT yours: src/ui/, src/app/, src/input/, src/art/, src/render/, src/audio/, tests/e2e/, the wording of any text table, android/, .github/.

READ FIRST: docs/design/notes/integration-todo.md from top to bottom (the designer's list; the newest sections hold rulings and win), then balance.md and the newest sections of core-rules.md, core-land.md and missions.md, then the code as you need it.

DO, each with a test that fails before and passes after:
1. The "no workers" alert shows on about half the days of the first two years. Raise it only when a workplace has stood short of hands for ten days running, and clear it as soon as it is staffed.
2. Granaries: a town of 500 needs ten. Raise the granary's store room from 600 to 900 and adjust the tests that assume 600.
3. Homes that lose a physician or a court for some weeks each year. Find the cause with a test (the suspicion: old flood channels under water cut the river bank into islands, because a flooded reed tile costs twelve steps and a flooded road three). If that is it, keep the rule (it is a real choice for the player: lay a road across the channel) and make the game say and do it: the first street that newGame lays crosses a channel that divides the first homes from the town centre; the steward lays a road across any channel inside its town; if the cause is something else, fix that.
4. Homes at the water's edge cannot be ringed by a dike, and in a high flood the steward loses about 22 buildings there. The first homes that newGame lays and the steward's homes stand at least one tile back from the river wherever the bank is wide enough, leaving room for a dike on the river side.
5. Water for placing: a building that must stand by the river (fishery, dock, ferry landing, nilometer) does not accept a canal; reed cutters and papyrus makers need marsh; a shaduf may stand by a canal and lifts only while the canal carries water. Check every building's rule against the research where in doubt (docs/research/egypt/05-economy-labour-technology-trade.md), and say what you decided.
6. A tutorial step that is complete when a building site is placed (today a step can wait only for a finished building); use it for the steps of the White Walls and the Step Pyramid and wherever else a mission's tutorial says "read and continue" about something the player is to place.
7. The map generator: tests/unit/core/c1-mapgen.test.ts, "give a playable map", failed once in about forty runs of 150 random valleys and could not be repeated. Run that property over many more valleys in a scratch test (several thousand, varying the seed of the test itself), find the valley that fails, and fix the generator (or the test, if the test asks for something the design does not). Leave a fixed test for the valley you found.
7b. A valley of one's own is not lost through ma'at. Today any game is lost when ma'at stays at 3 or less for 90 days, a rule of the core that a mission cannot switch off, and free building has no other way to end. Give MissionDef a way to say that low ma'at does not end the game (one optional field; say in its comment what it is for), set it for the three free valleys in src/content/missions/free.ts (one small edit each; correct the sentence of their briefing that names two ways to lose only if the text file's owner has not: leave a request instead), and keep the rule for every mission. People still leave a town whose ma'at is low: only the ending goes.
7c. After each change above: npx vitest run tests/unit/missions (the steward must still win each of the eight missions on standard and on gentle). If a change of yours made a mission unwinnable, fix the rule or the steward; retune a mission's numbers only as a last resort, and say so.

Finish with: npx tsc --noEmit (no error in your files), npx biome check on your files, npx vitest run tests/unit (all of it; say which failures, if any, lie in files of others). In integration-todo.md put "(done, rules package)" at the end of each line you finished, changing nothing else. Then the structured report: be plain about what does not yet work.`

const XB2 = `${RULES}
YOUR PACKAGE: the loose ends of the rules, second half: the test player, the content tables, the contract tests and the last proof. (An engineer before you did the first half, the rules of the simulation itself: the newest sections of docs/design/notes/core-rules.md and core-land.md and the lines marked done in integration-todo.md say what changed. Do not do them again.) The simulation, the test player (the steward) and all eight missions are written and each mission is proven winnable by a test. The engineers who built on the rules left requests that change a rule or a number; they are yours, and after each change every mission must still be winnable. Historians are checking the history in the text tables and in the mission files at the same time (wording, and what each mission allows), and the interface is being finished: leave src/ui, src/app and the wording of texts alone, and never rewrite a mission file whole (make small edits, re-reading the file just before each).


KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish a step, add one line under the heading "Progress" in docs/design/notes/core-rules.md (make the heading if it is not there): the step, what now works and passes, and what is left of it. If you find such lines when you start, they are your predecessor's: begin where they end, after checking that what they claim is true (run the tests they name).

OWN: src/core/ (rules, numbers, views where a rule needs one), the tables under src/content/ (buildings, goods, houses, monuments, discoveries, cards; in src/content/missions/ numbers, map parameters, starting stores and tutorial step kinds only, never the history), src/bots/, tests/unit/core/, tests/unit/bots/, tests/unit/missions/ and tests/unit/content/ (new contract tests), docs/design/notes/core-rules.md, core-land.md, balance.md and missions.md (add dated sections), docs/design/notes/integration-todo.md (mark what you finish) and, where a number or rule you change is printed in docs/design/01-game-design.md or 02-technical-design.md, that line. NOT yours: src/ui/, src/app/, src/input/, src/art/, src/render/, src/audio/, tests/e2e/, the wording of any text table, android/, .github/.

READ FIRST: docs/design/notes/integration-todo.md from top to bottom (the designer's list; the newest sections hold rulings and win), then balance.md and the newest sections of core-rules.md, core-land.md and missions.md, then the code as you need it.

DO, each with a test that fails before and passes after:
1. The steward builds up to six fisheries although fish is at its limit with three: build what is needed.
2. The sun temple's altar takes no gold (designer's ruling of 24 December 2026: the research gives an altar and an obelisk of masonry and no metal): take the gold out of that stage's materials in src/content/monuments.ts and make sure every mission that offers the sun temple is still winnable. The obelisks' last stage keeps its gold.
3. The common card "Copper for grain" (copperTrader in src/content/cards.ts) breaks the ruling on trade: copper comes only by expedition, and the research attests traders in the service of a temple or great household, not private ones. The card stays as a trader in a temple's service who offers an everyday good the mission has (linen, oil or pottery: choose by what the missions that can draw it allow) for grain; change what it gives and, for this one card, its words too (its title, text and answers in the text table), so that the two agree. No card that mission 1 can draw brings a boat or a trader.
4. Mission 6 is easier for the steward on hard than on standard (never under 109 days of food on hard, against 29 on standard): find the cause (the town stays smaller on hard) and, if a difficulty setting works the wrong way round, put it right.
5. Only if it is small: an expedition can be held back only by a discovery today. Let one also wait for a stage of a great work (the boats from Tura in mission 5 should come with the casing stones, late in the work; today they are held back by "plank boats", which the steward has by year 3). If it is not small, leave it and say so.
6. Mission 8. Its mastery goal of four homes of the fifth rank is never met by the steward, and in a trial the homes used up the incense and jewellery that the great works needed. Show with a scripted game that a player can meet it without losing the mission, or change the goal to one that can be met (and say which). And the obelisks waited more than four years for granite on standard: find out why (the journey to Abu, the order of the works, the store room) and put it right if it is a fault and not the mission's design.
7. After a great flood. In the small free valley on hard a flood of 18.3 cubits destroys 33 of 38 homes (334 people fall to 35) and the steward never rebuilds, because every worker left is tied to a workplace. First make sure that a person is not stuck there: homes can be laid again, and workers can be freed (by closing or removing a workplace, or by the labour priorities) so that building goes on; if the rules leave a town in a state from which nothing more can be done, that is a fault of the rules: fix it with a test. Then teach the steward to free workers and rebuild.
8. Contract tests in tests/unit/content/: the campaign is exactly eight missions in order and none of them is hidden; the content has the three valleys for free building (ids free-small, free-medium, free-large) and the development mission is hidden (the mark is MissionDef.hidden; add it if the interface engineer has not yet); every mission allows only buildings, goods and discoveries that exist; every text key a mission names exists; every label that a tutorial text names from the bottom bar (Homes, Food, Water, Materials, Crafts, Stores, Town, Gods, Works, Tools, More) exists in the interface's table.
9. After all of it: every mission's test passes (the steward wins each of the eight on standard and on gentle, and plays hard without a crash), and the yearly tables in balance.md and missions.md are printed afresh. If a change of yours made a mission unwinnable, fix the rule or the steward; retune a mission's numbers only as a last resort, and say so.

Finish with: npx tsc --noEmit (no error in your files), npx biome check on your files, npx vitest run tests/unit (all of it; say which failures, if any, lie in files of others). In integration-todo.md put "(done, rules package)" at the end of each line you finished, changing nothing else. Then the structured report: be plain about what does not yet work.`

// ------------------------------------------------------------------ run
const EFFORT = 'high'
const done = []
const run = (label, phaseName, prompt) =>
  agent(prompt, { label, phase: phaseName, schema: REPORT, effort: EFFORT })
    .then(r => ({ label, ok: !!r, report: r }), e => ({ label, ok: false, error: String((e && e.message) || e) }))
    .then(r => { done.push(r); log(`${label}: ${r.ok ? 'finished' : 'did not finish'}`); return r })

phase('Rules')
const xb1 = await run('loose ends of the rules, first half (XB1)', 'Rules', XB1)
const xb2 = await run('loose ends of the rules, second half (XB2)', 'Rules', XB2)
return { rulesDone: xb1.ok && xb2.ok, packages: done }
