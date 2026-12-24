export const meta = {
  name: 'nile-early-4i',
  description: 'Mission 1 honest on screen, part two: a meeting ground in place of a brick hall, no boats on the river of the first village, the right pictures on its buttons, and words that fit its age',
  phases: [{ title: 'Early', detail: 'one more stand-in drawing, the river traffic rule, button pictures, words, tests and pictures' }],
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

const H3 = `${RULES}
YOUR PACKAGE: mission 1 honest on screen, part two. Mission 1 is a farming village of c. 4500 BC, before mud brick, granaries and boats, and it is the first thing a new player sees. An engineer before you gave missions two tables, readAs (a text key shown as another) and drawAs (a building drawn as another drawing), and mission 1 a store pit and a fishing place (docs/design/notes/art-buildings.md, its newest section; src/art/buildings/early.ts; src/content/missions/m1-village.ts; tests/unit/content/read-as.test.ts; pictures in test-results/early/). Four things on mission 1's screen are still of a later age. You put them right, in the same manner.

OTHERS AT WORK NOW: one engineer changes rules and numbers (src/core rules, src/content tables, src/bots, tests/unit/core, tests/unit/missions; he may touch a number in a mission file), and historians correct wording in the text tables. Never rewrite a shared file whole: make small edits, re-reading the file just before each.

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish a step, add one line under the heading "Progress" in docs/design/notes/art-buildings.md (make the heading if it is not there): the step, what now works and passes, and what is left of it. If you find such lines when you start, they are your predecessor's: begin where they end, after checking that what they claim is true (run the tests they name).

OWN: src/art/buildings/early.ts and its test; the lookups of a drawing and an icon in src/art/index.ts and src/ui/icons.tsx; the build bar's choice of a category's picture (src/ui/game/BottomBar.tsx or where it is made: read first); src/render/actors.ts (the river's traffic only); the readAs and drawAs entries of src/content/missions/m1-village.ts; mission 1's own texts in src/content/text/missions-a.en.ts (keys beginning mission.m1.); tests/unit/content/read-as.test.ts; one new test under tests/unit/render/; scripts/dev/shot-early.mjs (your port: 5251; it writes to test-results/early/); docs/design/notes/art-buildings.md (a dated section). Nothing else.

DO
1. The town centre. In mission 1 it is drawn as a plastered brick hall inside white walls with a pennant. Give it a stand-in drawing on the same footprint, in the manner of the store pit: a "meeting ground": an open yard of trodden earth with a shade of reed mats on posts, a hearth, a few baskets and jars, a low fence of reeds on two sides; no brick, no plaster, no walls, no pennant; with the states the town centre has (read how the town centre is drawn and staged, and keep every state it needs: at work, idle, building site, damaged, in flood). Mission 1 shows it as "Meeting ground", with a description that says what it does in the rules (the heart of the village: a small store, and food shared out to homes within reach) and a history note of one or two sentences that owns up: no such place has been found in villages of this age (docs/research/egypt/02-origins-to-old-kingdom.md on the first farming villages: clusters of huts, hearths and store pits); it is the game's own device.
2. The river. One to four skiffs always travel the river (planRiver in src/render/actors.ts), in mission 1 too, which has no boats (a ruling). River traffic is drawn only in a mission that offers a dock, a ferry, or a fishing wharf that is drawn as itself. Find the smallest honest way for the renderer to know (it already learns the mission's drawAs through showDrawingsOf; what the mission offers is in its allowed list, which the session knows): no new dependency of the renderer on the rules beyond what it has.
3. Pictures on buttons. In mission 1 the Homes button of the build bar shows a brick house of the second rank, and the good "dried mud" shows a stack of moulded bricks. A category's button shows the picture of the first thing the running mission offers in that category (so mission 1 shows its reed hut), if that is how the bar can be told with a small change; and goods get the same stand-in as buildings (a drawAs entry for a good, under a key that cannot be mistaken for a building, e.g. "good:mudbrick"), with one small drawing: a heap of lumps of dried mud, no moulded bricks.
4. Words. In mission 1 the lines panel.stores.noRoom.goods and panel.stores.noRoom.bulk advise building a storehouse, which the mission does not offer: give mission 1 its own lines through readAs (what a player of this mission can do: use what is in store before gathering more). Then grep every text mission 1 can show (the helper of tests/unit/content/read-as.test.ts shows how the test reaches them) once more for storehouse, wharf, boat, brick, granary, plaster, wall and town, and deal with each that is out of its age ("town" is allowed where it is the game's general word for the settlement's rank and cannot be redirected cheaply: say which you left).
5. A test under tests/unit/render/ that a stand-in drawing gets a sprite key of its own, so that one mission's kept picture can never be shown in another (make the smallest thing testable: export the pure function that numbers the pictures, if it is private today); and add the new things to tests/unit/content/read-as.test.ts (the meeting ground under its name; no skiff planned in mission 1 and skiffs planned in mission 2; the Homes button's picture in mission 1).
6. Look at it: extend scripts/dev/shot-early.mjs to draw the meeting ground in each state at 32 and 64 pixels a tile beside the town centre, the heap of dried mud beside the bricks, mission 1's opening village (no skiff on the river, however long you wait: let 30 game days pass) and its build bar and Homes sheet; LOOK at the pictures with the Read tool (at most six a round, two rounds at least) and fix what does not read as what it is at phone size. The village must read at a glance as huts, a yard, pits and racks: nothing built of brick.
7. The steward still wins mission 1: npx vitest run tests/unit/missions/m1-4.test.ts.

Finish with npx biome check on your files, npx tsc --noEmit (no error in your files), npx vitest run tests/unit/content tests/unit/missions/m1-4.test.ts src/art tests/unit/render tests/unit/ui, then the structured report.`

// ------------------------------------------------------------------ run
const EFFORT = 'high'
const done = []
const run = (label, phaseName, prompt) =>
  agent(prompt, { label, phase: phaseName, schema: REPORT, effort: EFFORT })
    .then(r => ({ label, ok: !!r, report: r }), e => ({ label, ok: false, error: String((e && e.message) || e) }))
    .then(r => { done.push(r); log(`${label}: ${r.ok ? 'finished' : 'did not finish'}`); return r })

phase('Early')
const h3 = await run('mission 1 honest on screen, part two (H3)', 'Early', H3)
return { earlyDone: h3.ok, packages: done }
