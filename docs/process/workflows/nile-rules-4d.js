export const meta = {
  name: 'nile-rules-4d',
  description: 'The loose ends of the rules (requests that change a rule or a number, each with a test, and every mission proven winnable again), and mission 1 made honest on screen: a store pit and a fishing place under their own names and drawings',
  phases: [
    { title: 'Rules', detail: 'alerts, granaries, flood channels and reach, homes back from the water, water for placing, tutorial steps, the map generator, contract tests' },
    { title: 'Early', detail: 'a mission may show a thing under another name and drawing; the store pit and the fishing place of mission 1' },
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

const XB = `${RULES}
YOUR PACKAGE: the loose ends of the rules. The simulation, the test player (the steward) and all eight missions are written and each mission is proven winnable by a test. The engineers who built on the rules left requests that change a rule or a number; they are yours, and after each change every mission must still be winnable. Historians are checking the history in the text tables and in the mission files at the same time (wording, and what each mission allows), and the interface is being finished: leave src/ui, src/app and the wording of texts alone, and never rewrite a mission file whole (make small edits, re-reading the file just before each).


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
8. The steward builds up to six fisheries although fish is at its limit with three: build what is needed.
8b. The sun temple's altar takes no gold (designer's ruling of 24 December 2026: the research gives an altar and an obelisk of masonry and no metal): take the gold out of that stage's materials in src/content/monuments.ts and make sure every mission that offers the sun temple is still winnable. The obelisks' last stage keeps its gold.
9. Contract tests in tests/unit/content/: the campaign is exactly eight missions in order and none of them is hidden; the content has the three valleys for free building (ids free-small, free-medium, free-large) and the development mission is hidden (the mark is MissionDef.hidden; add it if the interface engineer has not yet); every mission allows only buildings, goods and discoveries that exist; every text key a mission names exists; every label that a tutorial text names from the bottom bar (Homes, Food, Water, Materials, Crafts, Stores, Town, Gods, Works, Tools, More) exists in the interface's table.
10. After all of it: every mission's test passes (the steward wins each of the eight on standard and on gentle, and plays hard without a crash), and the yearly tables in balance.md and missions.md are printed afresh. If a change of yours made a mission unwinnable, fix the rule or the steward; retune a mission's numbers only as a last resort, and say so.

Finish with: npx tsc --noEmit (no error in your files), npx biome check on your files, npx vitest run tests/unit (all of it; say which failures, if any, lie in files of others). In integration-todo.md put "(done, rules package)" at the end of each line you finished, changing nothing else. Then the structured report: be plain about what does not yet work.`

const H2 = `${RULES}
YOUR PACKAGE: mission 1 honest on screen. Mission 1 is set in a farming village of c. 4500 BC, before mud brick, before granaries and before boats, and it is the first thing a new player sees. Yet its screen says "Granary", "mud bricks" and "Fishing wharf", and draws a brick granary and a wharf. The designer has ruled (docs/design/notes/designer-rulings.md, newest section, ruling 5) that a mission may show a thing under another name and another drawing, without any change to the rules. You build that, and the two drawings.

OTHERS AT WORK NOW: one engineer changes rules and numbers (src/core rules, src/content tables, src/bots, tests/unit/core, tests/unit/missions), historians correct wording in the text tables. Never rewrite a shared file whole: make small edits, re-reading the file just before each.

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish a step, add one line under the heading "Progress" in docs/design/notes/art-buildings.md (make the heading if it is not there): the step, what now works and passes, and what is left of it. If you find such lines when you start, they are your predecessor's: begin where they end, after checking that what they claim is true (run the tests they name).

OWN: the two new fields of MissionDef in src/core/types.ts (one small edit); the lookup in src/content/text/index.ts; where the app tells the text tables and the renderer which mission is running (src/app/session.ts or the place that already knows; smallest change); the lookup of a building's drawing (src/render/ or src/art/buildings/index.ts, wherever a building id is turned into its drawing: read first) and the same for its icon in the build sheet; two new drawings in a new file src/art/buildings/early.ts (with its test beside it, following the pattern of the files there); the entries in src/content/missions/m1-village.ts; mission 1's new names in src/content/text/missions-a.en.ts; tests/unit/content/read-as.test.ts (new); a screenshot script scripts/dev/shot-early.mjs (your port: 5251); docs/design/notes/art-buildings.md (a dated section). Nothing else.

DO
1. MissionDef gains two optional tables: readAs (a text key is shown as another key's text: for example "b.granary" as "b.storePit") and drawAs (a building id is drawn as another drawing: "granary" as "storePit"). Say in their comments what they are for and that they change nothing but words and pictures.
2. Text: tr(key, args) looks the key up in the running mission's readAs first (one step, no chains), then in the tables as before. The running mission is told to the text module when a game starts, loads or is left (a small function exported beside tr; the default is none). Everything the player sees goes through tr or the interface's t(), which falls back to tr: check that t() honours it too, and that panels, cards, the build sheet, alerts, the log and the tutorial all show the mission's names (grep how each builds its keys: a key made by string addition such as "b." + id + ".d" must be redirected too, so redirect by exact key and add every form the interface asks for: name, .d, .h, and the good's name in the forms the text tables use).
3. Drawing: the place that turns a building id into its drawing and its icon honours drawAs of the running mission. The cache of drawn buildings must not serve one mission's drawing in another (include the drawing's name in its key).
4. Two drawings in the manner of docs/design/notes/art-direction.md and of the files in src/art/buildings/ (flat warm colours, clear shapes, the palette in src/art/palette.ts, drawn by code, deterministic, with the stages or states the granary and the fishery have: empty and full store; idle and working): a store pit (a round pit on a low rise of dry ground, lined with basketwork, with a cover of reed matting and a few baskets beside it; no brick, no walls) and a fishing place (drying racks with fish, nets hung on poles, basket traps and a fish weir of stakes at the water's edge; no boat, no jetty, no brick). They keep the footprint of the buildings they stand for.
5. Mission 1 uses them: granary as store pit ("Store pit"; "A lined pit on ground that stays dry. It stores food, and gives every food in store to homes within reach."), mud bricks as "dried mud", the fishing wharf as "Fishing place" ("Catches fish all year, most of all during the flood. Set it beside the river."), each with a history note of one or two sentences held to the research (docs/research/egypt/02-origins-to-old-kingdom.md on the first farming villages: what was found, and that the pit rests on standard accounts the research marks unverified). The mission's card no longer needs to ask the player to read the granary as a pit: shorten that sentence to say what the pit and the dried mud stand for in the rules. Look through mission 1's tutorial steps and texts for "granary", "mud brick" and "wharf" and make them agree.
6. Look at it: scripts/dev/shot-early.mjs draws both things in each state at 32 and 64 pixels a tile and mission 1's opening town with them, and the build sheet with their icons; LOOK at the pictures with the Read tool (at most six a round, two rounds at least) and fix what does not read as what it is at phone size.
7. Tests: readAs redirects exactly the keys it names and nothing else, and is cleared when the game is left; mission 1 shows no "Granary", "mud brick" or "wharf" in any text the tests can reach (its allowed buildings' names and descriptions, its goods, its tutorial, its goals, its card); the other missions are unchanged; a drawing asked for under drawAs is the other drawing; the steward still wins mission 1 (npx vitest run tests/unit/missions/m1-4.test.ts).

Finish with npx biome check on your files, npx tsc --noEmit (no error in your files), npx vitest run tests/unit/content tests/unit/missions src/art tests/unit/render, then the structured report.`

// ------------------------------------------------------------------ run
const EFFORT = 'high'
const done = []
const run = (label, phaseName, prompt) =>
  agent(prompt, { label, phase: phaseName, schema: REPORT, effort: EFFORT })
    .then(r => ({ label, ok: !!r, report: r }), e => ({ label, ok: false, error: String((e && e.message) || e) }))
    .then(r => { done.push(r); log(`${label}: ${r.ok ? 'finished' : 'did not finish'}`); return r })

phase('Rules')
const both = await parallel([
  () => run('loose ends of the rules (XB)', 'Rules', XB),
  () => run('mission 1 honest on screen (H2)', 'Early', H2),
])
return { rulesDone: !!(both[0] && both[0].ok), earlyDone: !!(both[1] && both[1].ok), packages: done }
