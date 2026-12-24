export const meta = {
  name: 'nile-missions-4f',
  description: 'Missions 5 to 8 and free building, in two packages so that a cut-off loses less: missions 5 and 6, then missions 7 and 8 with the three free valleys',
  phases: [
    { title: 'Missions 5 and 6', detail: 'Giza under Khufu; Upper Egypt in the lean years' },
    { title: 'Missions 7 and 8, free building', detail: 'the Faiyum under Senusret II; Waset under Hatshepsut; three open valleys' },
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

const M2A = `${RULES}
YOUR PACKAGE: missions 5 and 6. Giza under Khufu c. 2570 BC; Upper Egypt in the lean years c. 2150 BC. Period document: docs/research/egypt/02-origins-to-old-kingdom.md, and 07-monuments-and-construction.md for the great pyramid.

WHERE THIS STANDS. Missions 1 to 4 are finished and proven (src/content/missions/m1-village.ts to m4-saqqara.ts, src/content/text/missions-a.en.ts, tests/unit/missions/m1-4.test.ts, docs/design/notes/missions.md): read one mission, its texts and its test first and follow the same pattern. A first attempt at missions 5 to 8 and free building was cut off by a usage limit after about 25 minutes. It left drafts of m5-giza.ts, m6-lean-years.ts, m7-faiyum.ts, m8-waset.ts and free.ts and listed them in src/content/index.ts, added to src/content/missions/sources.ts and improved the steward (src/bots), but wrote no text table and no test, and nobody has played the drafts. Treat them as unreviewed: read each against the research and the rulings before you keep any of it. The package is now split in two so that less is lost if it is cut off again.

OTHERS AT WORK NOW: one engineer finishes the interface (src/ui, src/app, src/input, tests/e2e; they add an optional \`hidden\` mark to MissionDef in src/core/types.ts and set it on the development mission), one repairs the ground art (src/art). Do not touch their files; expect src/content/text/index.ts to change under you (re-read it just before your one-line edit).

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish a step, add one line under the heading "Progress" in docs/design/notes/missions.md (make the heading if it is not there): the step, what now works and passes, and what is left of it. If you find such lines when you start, they are your predecessor's: begin where they end, after checking that what they claim is true (run the tests they name).

${MISSION_COMMON}

OWN: src/content/missions/m5-giza.ts, m6-lean-years.ts, src/content/missions/sources.ts (add to it), src/content/index.ts (the list of missions: missions 1 to 6 and the development mission; take the drafts of missions 7 and 8 and of the free valleys out of the list until the engineer after you has finished them, leaving their files as they are), src/content/text/missions-b.en.ts (new; add it to src/content/text/index.ts), tests/unit/missions/m5-6.test.ts, docs/design/notes/missions.md (add to it). You may improve src/bots/*. Not yours: m7-faiyum.ts, m8-waset.ts, free.ts (if a draft there stops the type check, make the smallest change that mends it and say so).
${TUNE}

WHAT THE RESEARCH HAS ALREADY CHANGED. The designer's rulings (docs/design/notes/designer-rulings.md) hold the full list; its last two sections, "After the fact-check of the research" and "After the synthesis of the research", are the newest and win over everything older, this summary included. Follow them unless the research documents give you a better-supported choice, and say so if they do.
- Mission 5: c. 2570 BC, inside Khufu's reign on the dates the research uses; no Sphinx and no later pyramids on the plateau; where Khufu's own builders lived has not been found, so the workers' town is inferred from the later one. Copper tools are not new here. New: the great pyramid, granite by expedition from Abu (Elephantine, the island beside modern Aswan), and boat crews bringing fine stone late in the work.
- Mission 6: the briefing does not say that poor floods ended the Old Kingdom. The kingdom has come apart, governors rule their own districts, the causes are argued over, and the game sets a run of poor floods as the test. Do not say Egypt was reunited in a given year. The town stands on its own granaries, and may help or refuse its neighbours.
- The shaduf belongs to no mission of this version.

Finish with the checks named in the rules (npx vitest run tests/unit/missions tests/unit/core tests/unit/bots tests/unit/content must pass), then the report (name each mission's goals in the summary).`

const M2B = `${RULES}
YOUR PACKAGE: missions 7 and 8 and free building. The Faiyum under Senusret II c. 1875 BC; Waset (Thebes) under Hatshepsut c. 1470 BC; three valleys for free building. Period documents: docs/research/egypt/03-middle-and-new-kingdom.md, and 07-monuments-and-construction.md for the great works.

WHERE THIS STANDS. Missions 1 to 4 are finished and proven (src/content/missions/m1-village.ts to m4-saqqara.ts, src/content/text/missions-a.en.ts, tests/unit/missions/m1-4.test.ts, docs/design/notes/missions.md): read one mission, its texts and its test first and follow the same pattern. A first attempt at missions 5 to 8 and free building was cut off by a usage limit after about 25 minutes. It left drafts of m5-giza.ts, m6-lean-years.ts, m7-faiyum.ts, m8-waset.ts and free.ts and listed them in src/content/index.ts, added to src/content/missions/sources.ts and improved the steward (src/bots), but wrote no text table and no test, and nobody has played the drafts. Treat them as unreviewed: read each against the research and the rulings before you keep any of it. The package is now split in two so that less is lost if it is cut off again.

OTHERS AT WORK NOW: one engineer finishes the interface (src/ui, src/app, src/input, tests/e2e; they add an optional \`hidden\` mark to MissionDef in src/core/types.ts and set it on the development mission), one repairs the ground art (src/art). Do not touch their files; expect src/content/text/index.ts to change under you (re-read it just before your one-line edit).
Missions 5 and 6 have just been finished by the engineer before you (m5-giza.ts, m6-lean-years.ts, src/content/text/missions-b.en.ts, tests/unit/missions/m5-6.test.ts): they took the drafts of missions 7 and 8 and of the free valleys out of the list in src/content/index.ts; you put them back when they are finished.

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish a step, add one line under the heading "Progress" in docs/design/notes/missions.md (make the heading if it is not there): the step, what now works and passes, and what is left of it. If you find such lines when you start, they are your predecessor's: begin where they end, after checking that what they claim is true (run the tests they name).

${MISSION_COMMON}

OWN: src/content/missions/m7-faiyum.ts, m8-waset.ts, free.ts, src/content/missions/sources.ts (add to it), src/content/index.ts (the list of missions: all eight in order, the three free valleys, the development mission), src/content/text/missions-c.en.ts (new; add it to src/content/text/index.ts), tests/unit/missions/m7-8.test.ts and free.test.ts, docs/design/notes/missions.md (add to it). You may improve src/bots/*.
${TUNE}

WHAT THE RESEARCH HAS ALREADY CHANGED. The designer's rulings (docs/design/notes/designer-rulings.md) hold the full list; its last two sections, "After the fact-check of the research" and "After the synthesis of the research", are the newest and win over everything older, this summary included. Follow them unless the research documents give you a better-supported choice, and say so if they do.
- Mission 7: the Faiyum under Senusret II, c. 1875 BC; he is "credited with" beginning the works there; the planned town Hetep-Senusret (Lahun) is being founded; Egyptian names, not the later Greek ones; copper, not bronze; none of the later kings' works. The dikes, sluices and area gained are game design, not record: say so in the card. The school of scribes first appears here.
- Mission 8: Hatshepsut's Waset, c. 1470 BC, running to about 1464 BC: the terraced temple under way, then the obelisks while it is building (seven months in the quarry "by the inscription on its base"). No shaduf, none of the later temples and colossi, and nobody says "pharaoh". Bronze is allowed here.
- The shaduf belongs to no mission of this version: allow it in free building only.

FREE BUILDING: three open-ended valleys (ids free-small, free-medium, free-large; \`order\` 101, 102, 103, after the campaign) with everything allowed, no way to lose except by losing all the people, and a ladder of mastery goals to aim at (a town, a city, each great work). The difficulty sets the river's temper. The menus treat every mission that is not hidden and whose id begins with "free" as a valley for free building and offer the three as a choice of size, so each valley has its own text root (not "mission.free", which the development mission still uses) with the usual keys and one more, \`<root>.size\`: one or two words ("Small valley", "Wide valley", "Great valley" or better). A wide bank on the settlement's side matters most here: a player who builds for hours must not run out of dry ground in the first hour (the table in core-land.md says what each width of plain holds).

For each free valley the test shows that the steward reaches a town within ten years on standard difficulty, that nothing crashes on hard over fifteen years, and that the valley has room on its banks for at least 1,500 people by the table in core-land.md.

Finish with the checks named in the rules (npx vitest run tests/unit/missions tests/unit/core tests/unit/bots tests/unit/content must pass), then the report (name each mission's goals in the summary).`

// ------------------------------------------------------------------ run
const EFFORT = 'high'
const done = []
const run = (label, phaseName, prompt) =>
  agent(prompt, { label, phase: phaseName, schema: REPORT, effort: EFFORT })
    .then(r => ({ label, ok: !!r, report: r }), e => ({ label, ok: false, error: String((e && e.message) || e) }))
    .then(r => { done.push(r); log(`${label}: ${r.ok ? 'finished' : 'did not finish'}`); return r })

phase('Missions 5 and 6')
const a = await run('missions 5 and 6 (M2a)', 'Missions 5 and 6', M2A)
if (!a.ok) return { missionsDone: false, packages: done }
phase('Missions 7 and 8, free building')
const b = await run('missions 7 and 8 and free building (M2b)', 'Missions 7 and 8, free building', M2B)
return { missionsDone: b.ok, packages: done }
