export const meta = {
  name: 'nile-accuracy-4g',
  description: 'The accuracy pass: three historians check every statement of fact in the game against the research and correct it (missions 1 to 4, missions 5 to 8, the things of the game), then a guard test and a summary',
  phases: [
    { title: 'Check', detail: 'three parts, each a table of statements with their support, and the corrections' },
    { title: 'Guard', detail: 'requests applied, a test that keeps it right, the summary' },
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

const M3A = `${RULES}
YOUR PACKAGE: the accuracy pass, part one of three: missions 1 to 4 (a farming village in the north c. 4500 BC; Nekhen c. 3500 BC; the White Walls c. 3100 BC; Saqqara under Djoser c. 2650 BC).

The game promises honest history, and says so on its title page: every statement of fact that a player reads must be supported by the project's own research, say where the evidence is thin, and never present a guess, a tradition or a belief as a fact. Your part of the text was written by engineers working from the research under time pressure; you read it as a critical historian who has the research open beside it.

THE AUTHORITY is the research in docs/research/egypt/ (01-nile-geography-and-flood.md, 02-origins-to-old-kingdom.md, 03-middle-and-new-kingdom.md, 05-economy-labour-technology-trade.md, 06-society-religion-daily-life.md, 07-monuments-and-construction.md, 08-sites-gazetteer-and-pitfalls.md: its list of pitfalls above all) and docs/research/00-synthesis.md. The documents are long: grep their headings, then read the sections you need. Where the research itself marks a statement unverified, disputed or taken from memory, the game's text must say so or leave it out. Your own knowledge is not a source: if the research does not support a statement, soften it or remove it; never add a fact the research does not hold.

THE DESIGNER'S RULINGS (docs/design/notes/designer-rulings.md, the last two sections above all) bind every text: never the word "deben" (say "measures of grain"); never "pharaoh" (say "the king"); never "slaves" for the builders; no date for a first appearance the research could not find; dates before 664 BC carry "c."; the strike is dated only "year 29 of Ramesses III, in the twelfth century BC"; Abu is Elephantine, the island beside modern Aswan; the five days are the days between the years; the market before the Old Kingdom is a guess and its card says so; the cards of missions 1 and 2 say that ma'at, the season names and the flood names are later than the mission; Imhotep is credited with the Step Pyramid, not proven to have designed it; the nilometer's forecast and the named flood heights are the game's own device, labelled as such.

HOW TO WORK. For each file: list every statement of historical fact in your history-check file as a table row (the text key; the statement in a few words; the research document and heading that supports it, or "unsupported", or "research marks it uncertain"; what you did: kept, softened, corrected, removed). Then make the corrections in the text itself, keeping each sentence plain and short enough for a phone. Look for: anachronisms (things the period did not have); belief stated as fact; names in forms the research warns against; numbers the research does not give; "first", "oldest", "invented" without support; modern place names used as ancient ones; and anything a careful reader of the research would wince at. Never rewrite a file whole: make small edits, re-reading the file just before each, because other engineers edit some of these files at the same time.

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. Work through your files one at a time; as soon as one is checked and corrected, add one line under the heading "Progress" at the top of your history-check file: the file, how many statements checked and corrected, what is left. If you find such lines when you start, they are your predecessor's: begin where they end.

OWN: src/content/missions/m1-village.ts, m2-nekhen.ts, m3-white-walls.ts and m4-saqqara.ts (what each mission allows and its history; not its numbers, unless a correction of yours needs one changed), src/content/text/missions-a.en.ts, the entries for missions 1 to 4 in src/content/missions/sources.ts, tests/unit/missions/m1-4.test.ts (only where a correction changes what the test should expect; never loosen a test that proves a mission can be won), docs/design/notes/history-check-missions-1-4.md (new). Nothing else: what is wrong elsewhere goes into your report as a request, with the exact key and the corrected sentence.

ALSO
1. What each mission allows (buildings, goods, paint tools, discoveries, partners, expeditions, cards, requests): is each thing attested for that place and time in the research? Remove or defer what is not, or have the mission's card say plainly that it is early. After any such change run npx vitest run tests/unit/missions: the steward must still win the mission on standard and gentle; if it no longer can, find another honest way (a different building the period did have, a changed goal) rather than putting the anachronism back.
2. Mission 1 starts with 130 mud bricks and builds a "granary", in an age for which the research gives neither mud brick nor granaries (storage pits lined with basketry are what was found); its card asks the player to read them as slabs of dried mud and a store pit. Judge whether that is honest enough. If MissionDef or the text tables allow a mission to give a building or a good its own name and description, use that (a "store pit", "dried mud"); if they do not, say exactly what the core would need, and make the card as plain as it can be.
3. Every mission's sources (MISSION_SOURCES): each is a work the research documents list as opened and read, cited as the research cites it; at least two per mission.

Finish with npx biome check on your files, npx tsc --noEmit (no error in your files) and npx vitest run tests/unit/missions tests/unit/content, then the report: how many statements you checked, how many you corrected, and the most serious, by name.`

const M3C = `${RULES}
YOUR PACKAGE: the accuracy pass, part three of three: the things of the game. Every building, good, discovery, great work and decision card has a name, a description and (most of them) a history note; the general notes explain the flood, the land, homes, labour, value, ma'at and the music; and the list of sources is what the About screen shows.

The game promises honest history, and says so on its title page: every statement of fact that a player reads must be supported by the project's own research, say where the evidence is thin, and never present a guess, a tradition or a belief as a fact. Your part of the text was written by engineers working from the research under time pressure; you read it as a critical historian who has the research open beside it.

THE AUTHORITY is the research in docs/research/egypt/ (01-nile-geography-and-flood.md, 02-origins-to-old-kingdom.md, 03-middle-and-new-kingdom.md, 05-economy-labour-technology-trade.md, 06-society-religion-daily-life.md, 07-monuments-and-construction.md, 08-sites-gazetteer-and-pitfalls.md: its list of pitfalls above all) and docs/research/00-synthesis.md. The documents are long: grep their headings, then read the sections you need. Where the research itself marks a statement unverified, disputed or taken from memory, the game's text must say so or leave it out. Your own knowledge is not a source: if the research does not support a statement, soften it or remove it; never add a fact the research does not hold.

THE DESIGNER'S RULINGS (docs/design/notes/designer-rulings.md, the last two sections above all) bind every text: never the word "deben" (say "measures of grain"); never "pharaoh" (say "the king"); never "slaves" for the builders; no date for a first appearance the research could not find; dates before 664 BC carry "c."; the strike is dated only "year 29 of Ramesses III, in the twelfth century BC"; Abu is Elephantine, the island beside modern Aswan; the five days are the days between the years; the market before the Old Kingdom is a guess and its card says so; the cards of missions 1 and 2 say that ma'at, the season names and the flood names are later than the mission; Imhotep is credited with the Step Pyramid, not proven to have designed it; the nilometer's forecast and the named flood heights are the game's own device, labelled as such.

HOW TO WORK. For each file: list every statement of historical fact in your history-check file as a table row (the text key; the statement in a few words; the research document and heading that supports it, or "unsupported", or "research marks it uncertain"; what you did: kept, softened, corrected, removed). Then make the corrections in the text itself, keeping each sentence plain and short enough for a phone. Look for: anachronisms (things the period did not have); belief stated as fact; names in forms the research warns against; numbers the research does not give; "first", "oldest", "invented" without support; modern place names used as ancient ones; and anything a careful reader of the research would wince at. Never rewrite a file whole: make small edits, re-reading the file just before each, because other engineers edit some of these files at the same time.

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. Work through your files one at a time; as soon as one is checked and corrected, add one line under the heading "Progress" at the top of your history-check file: the file, how many statements checked and corrected, what is left. If you find such lines when you start, they are your predecessor's: begin where they end.

OWN: src/content/text/core-land.en.ts, core-play.en.ts, core-rules.en.ts, core-world.en.ts and history.en.ts; src/content/sources.ts; the names and text keys (never the numbers) in src/content/buildings.ts, goods.ts, houses.ts, monuments.ts, discoveries.ts and cards.ts; tests/unit/content/history.test.ts; docs/design/notes/history-check-things.md (new). READ BUT DO NOT EDIT (another engineer is changing them now): src/content/text/panels.en.ts, ui.en.ts and src/ui/game/text.ts: check them all the same, and put what is wrong there into your report as requests, each with the exact key and the corrected sentence.

ALSO
1. docs/design/notes/history-notes.md marks with "S" about twenty notes that rest on standard books the researchers cited from memory. Check each of those first: if the research's own text does not carry the statement, soften the note to what it does carry.
2. The decision cards (src/content/cards.ts and their texts): each puts a dilemma to the player in the voice of the time. Is the situation one the research attests (a low flood, a neighbour's request, a festival, a strike of workmen only where and when the research has one)? Does any card put modern ideas into ancient mouths?
3. The list of sources (src/content/sources.ts): take twelve works at random across its seven groups and confirm each against the source lists of the research documents (author, title, year as cited there; marked there as opened and read). If more than one of the twelve is wrong, check them all.
4. The house levels, the labour wording and the trade wording against the rulings: the ladder of homes is the game's own simplification and its note says so; "it is thought that many farmers served"; values in measures of grain.

Finish with npx biome check on your files, npx tsc --noEmit (no error in your files) and npx vitest run tests/unit/content tests/unit/core/c3-text.test.ts (or the text-table test under its present name), then the report: how many statements you checked, how many you corrected, and the most serious, by name.`

const M3B1 = `${RULES}
YOUR PACKAGE: the accuracy pass, part two of three, first half: missions 5 and 6 (Giza under Khufu c. 2570 BC; Upper Egypt in the lean years c. 2150 BC). Missions 7 and 8 and free building are being finished by another engineer at this moment and will be checked after you: leave their files alone.

The game promises honest history, and says so on its title page: every statement of fact that a player reads must be supported by the project's own research, say where the evidence is thin, and never present a guess, a tradition or a belief as a fact. Your part of the text was written by engineers working from the research under time pressure; you read it as a critical historian who has the research open beside it.

THE AUTHORITY is the research in docs/research/egypt/ (01-nile-geography-and-flood.md, 02-origins-to-old-kingdom.md, 03-middle-and-new-kingdom.md, 05-economy-labour-technology-trade.md, 06-society-religion-daily-life.md, 07-monuments-and-construction.md, 08-sites-gazetteer-and-pitfalls.md: its list of pitfalls above all) and docs/research/00-synthesis.md. The documents are long: grep their headings, then read the sections you need. Where the research itself marks a statement unverified, disputed or taken from memory, the game's text must say so or leave it out. Your own knowledge is not a source: if the research does not support a statement, soften it or remove it; never add a fact the research does not hold.

THE DESIGNER'S RULINGS (docs/design/notes/designer-rulings.md, the last two sections above all) bind every text: never the word "deben" (say "measures of grain"); never "pharaoh" (say "the king"); never "slaves" for the builders; no date for a first appearance the research could not find; dates before 664 BC carry "c."; the strike is dated only "year 29 of Ramesses III, in the twelfth century BC"; Abu is Elephantine, the island beside modern Aswan; the five days are the days between the years; the market before the Old Kingdom is a guess and its card says so; the cards of missions 1 and 2 say that ma'at, the season names and the flood names are later than the mission; Imhotep is credited with the Step Pyramid, not proven to have designed it; the nilometer's forecast and the named flood heights are the game's own device, labelled as such.

HOW TO WORK. For each file: list every statement of historical fact in your history-check file as a table row (the text key; the statement in a few words; the research document and heading that supports it, or "unsupported", or "research marks it uncertain"; what you did: kept, softened, corrected, removed). Then make the corrections in the text itself, keeping each sentence plain and short enough for a phone. Look for: anachronisms (things the period did not have); belief stated as fact; names in forms the research warns against; numbers the research does not give; "first", "oldest", "invented" without support; modern place names used as ancient ones; and anything a careful reader of the research would wince at. Never rewrite a file whole: make small edits, re-reading the file just before each, because other engineers edit some of these files at the same time.

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. Work through your files one at a time; as soon as one is checked and corrected, add one line under the heading "Progress" at the top of your history-check file: the file, how many statements checked and corrected, what is left. If you find such lines when you start, they are your predecessor's: begin where they end.

OWN: src/content/missions/m5-giza.ts and m6-lean-years.ts (what each allows and its history; not its numbers, unless a correction of yours needs one changed), src/content/text/missions-b.en.ts, the entries for missions 5 and 6 in src/content/missions/sources.ts, tests/unit/missions/m5-6.test.ts (only where a correction changes what the test should expect; never loosen a test that proves a mission can be won), docs/design/notes/history-check-missions-5-8.md (new; the engineer after you adds missions 7 and 8 to it). Nothing else: what is wrong elsewhere goes into your report as a request, with the exact key and the corrected sentence.

ALSO
1. What each mission allows (buildings, goods, paint tools, discoveries, partners, expeditions, cards, requests): is each thing attested for that place and time in the research? Remove or defer what is not, or have the mission's card say plainly that it is early. After any such change run npx vitest run tests/unit/missions: the steward must still win the mission on standard and gentle; if it no longer can, find another honest way rather than putting the anachronism back.
2. The known traps of these two: no Sphinx and no later pyramids at Giza, and where Khufu's builders lived is inferred; the size of the workforce, the rations and the meat supply are reckonings, not records; mission 6 does not say that poor floods ended the Old Kingdom, nor that Egypt was reunited in a given year; its town is not named, and its governor's rock-cut tomb is of the provinces, not of the kings.
3. Every mission's sources (MISSION_SOURCES): each is a work the research documents list as opened and read, cited as the research cites it; at least two per mission.

Finish with npx biome check on your files, npx tsc --noEmit (no error in your files) and npx vitest run tests/unit/missions tests/unit/content, then the report: how many statements you checked, how many you corrected, and the most serious, by name.`

const M3B2 = `${RULES}
YOUR PACKAGE: the accuracy pass, part two of three, second half: missions 7 and 8 and free building (the Faiyum under Senusret II c. 1875 BC; Waset under Hatshepsut c. 1470 BC; three open valleys). Missions 5 and 6 have been checked already (docs/design/notes/history-check-missions-5-8.md holds their table: add yours to it).

The game promises honest history, and says so on its title page: every statement of fact that a player reads must be supported by the project's own research, say where the evidence is thin, and never present a guess, a tradition or a belief as a fact. Your part of the text was written by engineers working from the research under time pressure; you read it as a critical historian who has the research open beside it.

THE AUTHORITY is the research in docs/research/egypt/ (01-nile-geography-and-flood.md, 02-origins-to-old-kingdom.md, 03-middle-and-new-kingdom.md, 05-economy-labour-technology-trade.md, 06-society-religion-daily-life.md, 07-monuments-and-construction.md, 08-sites-gazetteer-and-pitfalls.md: its list of pitfalls above all) and docs/research/00-synthesis.md. The documents are long: grep their headings, then read the sections you need. Where the research itself marks a statement unverified, disputed or taken from memory, the game's text must say so or leave it out. Your own knowledge is not a source: if the research does not support a statement, soften it or remove it; never add a fact the research does not hold.

THE DESIGNER'S RULINGS (docs/design/notes/designer-rulings.md, the last two sections above all) bind every text: never the word "deben" (say "measures of grain"); never "pharaoh" (say "the king"); never "slaves" for the builders; no date for a first appearance the research could not find; dates before 664 BC carry "c."; the strike is dated only "year 29 of Ramesses III, in the twelfth century BC"; Abu is Elephantine, the island beside modern Aswan; the five days are the days between the years; the market before the Old Kingdom is a guess and its card says so; the cards of missions 1 and 2 say that ma'at, the season names and the flood names are later than the mission; Imhotep is credited with the Step Pyramid, not proven to have designed it; the nilometer's forecast and the named flood heights are the game's own device, labelled as such.

HOW TO WORK. For each file: list every statement of historical fact in your history-check file as a table row (the text key; the statement in a few words; the research document and heading that supports it, or "unsupported", or "research marks it uncertain"; what you did: kept, softened, corrected, removed). Then make the corrections in the text itself, keeping each sentence plain and short enough for a phone. Look for: anachronisms (things the period did not have); belief stated as fact; names in forms the research warns against; numbers the research does not give; "first", "oldest", "invented" without support; modern place names used as ancient ones; and anything a careful reader of the research would wince at. Never rewrite a file whole: make small edits, re-reading the file just before each, because other engineers edit some of these files at the same time.

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. Work through your files one at a time; as soon as one is checked and corrected, add one line under the heading "Progress" at the top of your history-check file: the file, how many statements checked and corrected, what is left. If you find such lines when you start, they are your predecessor's: begin where they end.

OWN: src/content/missions/m7-faiyum.ts, m8-waset.ts and free.ts (what each allows and its history; not its numbers, unless a correction of yours needs one changed), src/content/text/missions-c.en.ts, the entries for missions 7 and 8 and the free valleys in src/content/missions/sources.ts, tests/unit/missions/m7-8.test.ts and free.test.ts (only where a correction changes what the test should expect; never loosen a test that proves a mission can be won), docs/design/notes/history-check-missions-5-8.md (add to it). Nothing else: what is wrong elsewhere goes into your report as a request, with the exact key and the corrected sentence.

ALSO
1. What each mission allows (buildings, goods, paint tools, discoveries, partners, expeditions, cards, requests): is each thing attested for that place and time in the research? Remove or defer what is not, or have the mission's card say plainly that it is early. After any such change run npx vitest run tests/unit/missions: the steward must still win the mission on standard and gentle; if it no longer can, find another honest way rather than putting the anachronism back.
2. The known traps of these two: in the Faiyum, Senusret II is "credited with" beginning the works, the names are Egyptian, the metal is copper, and the dikes, sluices and land gained are game design and the card says so; at Waset nobody says "pharaoh", there is no shaduf, none of the later temples and colossi, and the obelisk's seven months are "by the inscription on its base".
3. Free building has no date: its texts must not claim one, and its card says that it mixes the things of many ages.
4. Every mission's sources (MISSION_SOURCES): each is a work the research documents list as opened and read, cited as the research cites it; at least two per mission.
5. Two rulings made today (the newest section of designer-rulings.md, "After the historians' first reports"): mission 8's great temple is Amun's temple at Ipet-sut (Karnak), not Hatshepsut's terraced temple, which stood across the river and is not built in the game; nothing calls the great temple hers, the briefing may say that her terraced temple is rising across the river, and the card says under what the game changed that the temple is drawn as the great temples of later reigns came to look and that Ipet-sut in her day was smaller. And the obelisks' last stage keeps its gold: by one translation of the inscription on the base, their upper parts were of electrum (egypt/03, source 41 and its verification log); the texts say "by the inscription on its base" and never that the whole shaft was gilded. Make mission 8's texts, goals' wording and card follow both. Mission 8 shows the great temple under its own name through the mission's readAs table (src/core/types.ts; src/content/missions/m1-village.ts shows how it is used, with the texts under keys of the mission's own root): b.greatTemple as "Temple of Amun", with a description to match; if tests/unit/content/read-as.test.ts holds every mission but mission 1 to its usual names, change that one expectation to allow mission 8's.

Finish with npx biome check on your files, npx tsc --noEmit (no error in your files) and npx vitest run tests/unit/missions tests/unit/content, then the report: how many statements you checked, how many you corrected, and the most serious, by name.`

const M3D = (requests) => `${RULES}
YOUR PACKAGE: the accuracy pass, closing step. Three historians have checked the game's text against the research and corrected it, each in their own files: docs/design/notes/history-check-missions-1-4.md, history-check-missions-5-8.md and history-check-things.md hold their tables. You finish what they could not reach, set a guard so that it stays right, and write the summary.

Their requests for files they did not own are given below as data. Apply each that is right (wording only), in src/content/text/panels.en.ts, ui.en.ts, src/ui/ (sentences written inside components and in src/ui/game/text.ts) or wherever it points; say which you did not apply and why.

THE DESIGNER HAS RULED on the questions the historians raised (docs/design/notes/designer-rulings.md, its newest section, "After the historians' first reports"); carry these out in every text, whoever owns the file: "Court of elders" becomes "Local court" everywhere (the building's name, the need, the hints, the panel lines), and its history note keeps the research's words, "a council of local notables"; the note b.obelisks.h says "by the inscription on the base, their upper parts were of electrum, a natural mix of gold and silver; the game uses gold", and nothing says the whole shaft was gilded; the About screen's text says in one sentence that the decisions put to the player are invented situations of kinds the sources describe, (leave the words of card.copperTrader alone: the rules engineer is changing what that card gives, and its words with it); where a description states a rule of the game that could be read as history (date palms bearing after two years; fish caught most of all during the flood) the history note says it is the game's own rule, unless the research carries it; b.whiteWalls.h and b.granary.h are corrected as the first historian asked (see the requests). The general note b.greatTemple.h describes the kind of temple the game draws, with Amun's temple at Ipet-sut (Karnak) as its example, as ruling 1 asks; it does not call the game's great temple Hatshepsut's terraced temple. The note b.rockTomb.h speaks only of the kings' tombs of the New Kingdom, and mission 6 offers a rock-cut tomb to a governor of c. 2150 BC: use the corrected text the historian of missions 5 and 6 gives in the requests, and then list the note among mission 6's history notes. Mission 6 shows that tomb under its own name through the mission's readAs table (src/core/types.ts; mission 1 in src/content/missions/m1-village.ts shows how it is used): b.rockTomb as "Governor's tomb", b.rockTomb.d as "The governor's own tomb, cut into the cliff of his district. Build it on rock." Mission 6's tutorial says "This town has nobody to ask for grain" while one of its partners sells grain at a high price: make the sentence true to the game ("Grain from outside is dear" or the like). Mission 1 now shows its things under names and drawings of its own age (a store pit, dried mud, a fishing place, a meeting ground; docs/design/notes/art-buildings.md): say so in the summary and in the section of history-check-missions-1-4.md that asked for it.

REQUESTS: ${JSON.stringify(requests, null, 1)}

OWN: every text table under src/content/text/ and every sentence in src/ui/ (wording only); tests/unit/content/accuracy.test.ts (new); docs/design/notes/history-check.md (new: the summary).

DO
1. Apply the requests.
2. The guard, tests/unit/content/accuracy.test.ts: every campaign mission has the three parts of its history card (known, unsure, changed), its afterword and at least two sources; every date BC before 664 in a text shown to the player carries "c." unless the designer's rulings name an exception; no text shown to the player contains the tell-tale words of the pitfalls (the test lists them: "pharaoh", "deben", "slave" within a sentence that names a pyramid or a great work, "camel", "coin" unless denied, "iron" unless denied, "Sphinx" in mission 5, "Thebes" or "Memphis" used as the name of the time without the Egyptian name beside it, "BCE", "CE", "invented", "the first" or "the oldest" without "known" or "found" or "one of"); the cards of missions 1 and 2 say which words are later than the mission. Where the present text fails the guard, correct the text (or, if the guard asks for something the research does not, the guard: say which).
3. docs/design/notes/history-check.md: one page. How the check was done; the count of statements checked and corrected in each part; the ten most serious corrections; what rests on standard books cited from memory and has not been re-read; what a specialist should look at first.

Finish with npx biome check on your files, npx tsc --noEmit and npx vitest run tests/unit, then the report.`

// ------------------------------------------------------------------ run
const EFFORT = 'high'
const done = []
const run = (label, phaseName, prompt) =>
  agent(prompt, { label, phase: phaseName, schema: REPORT, effort: EFFORT })
    .then(r => ({ label, ok: !!r, report: r }), e => ({ label, ok: false, error: String((e && e.message) || e) }))
    .then(r => { done.push(r); log(`${label}: ${r.ok ? 'finished' : 'did not finish'}`); return r })
const requestsOf = (rs) => rs.filter(r => r && r.ok).flatMap(r => (r.report.requests || []).map(q => `[${r.label}] ${q}`))

phase('Check')
const first = await parallel([
  () => run('missions 1 to 4 checked (M3a)', 'Check', M3A),
  () => run('the things of the game checked (M3c)', 'Check', M3C),
])
const second = await run('missions 5 and 6 checked (M3b1)', 'Check', M3B1)
const third = await run('missions 7 and 8 and free building checked (M3b2)', 'Check', M3B2)
phase('Guard')
const all = [...first, second, third]
const last = await run('the guard and the summary (M3d)', 'Guard', M3D(requestsOf(all)))
return { stage: 3, accuracyDone: all.every(r => r && r.ok) && last.ok, packages: done }
