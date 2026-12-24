export const meta = {
  name: 'nile-review-5s',
  description: 'Six independent reviews of the finished game (rules, Android shell and privacy, a new player, accessibility, history and originality, the game as a game), then fixes by area by engineers who check each finding first, the public documents, and a last integration pass',
  phases: [
    { title: 'Review', detail: 'six reviewers in three groups, each with a different lens; they change no product code' },
    { title: 'Fix', detail: 'each finding checked and fixed by area, in two rounds; the public documents written' },
    { title: 'Integration', detail: 'everything together once more; final pictures and checks' },
  ],
}

const REPO = '/home/user/CityOfTheNile'

const CONTEXT = `
CONTEXT: "Civilization of the Nile" is an original open-source city-building game about ancient Egypt for Android phones (TypeScript, a 2D canvas map, a Preact interface, all inside a minimal Android WebView shell; fully offline; no adverts, no purchases, no data collection, no permissions). Repository: ${REPO}. Its design is in docs/design/ (01-game-design.md, 02-technical-design.md, 03-interface.md; docs/design/notes/designer-rulings.md records every later ruling and wins over the older documents; the other files in docs/design/notes/ are the engineers' notes, with integration.md the newest). The research it rests on is in docs/research/ (start with 00-synthesis.md). Code: src/core (the simulation), src/content (tables, missions, English text), src/render and src/art (map and procedural art), src/audio (generated sound), src/app and src/input (session, saving, gestures), src/ui (the interface), src/bots (a rule-following test player), android/ (the shell), tests/ (Vitest unit tests and Playwright end-to-end tests), .github/workflows/ci.yml.

GENERAL RULES: Be economical: do not print large files or long logs (use head, tail, grep, wc). No new dependencies. Do not run git commands that change anything. Stop only servers you started, by process id; use only the port named in your task (if  npx vite --port <yours> --strictPort  refuses because another server is running, add --bypass-lock). UK English, plain words. Your final answer is the structured result, nothing else.
`

const FINDINGS = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'the state of what you reviewed, in 60-150 words, plainly' },
    checked: { type: 'array', items: { type: 'string' }, description: 'what you actually checked and how (commands run, files read, pictures looked at)' },
    not_checked: { type: 'array', items: { type: 'string' }, description: 'what you could not check, and why' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'short unique id, e.g. core-3' },
          severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
          area: { type: 'string', enum: ['core', 'content', 'ui', 'app', 'render', 'audio', 'android', 'ci', 'docs'] },
          title: { type: 'string' },
          evidence: { type: 'string', description: 'file and line, command and output, or picture and what it shows: enough for someone else to see it again' },
          fix: { type: 'string', description: 'the smallest change that would put it right' },
        },
        required: ['id', 'severity', 'area', 'title', 'evidence', 'fix'],
      },
    },
  },
  required: ['summary', 'checked', 'not_checked', 'findings'],
}

const REPORT = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string', description: 'what you did, in 80-200 words' },
    fixed: { type: 'array', items: { type: 'string' }, description: 'ids of findings fixed, each with one line on how' },
    not_fixed: { type: 'array', items: { type: 'string' }, description: 'ids of findings not fixed, each with the reason' },
    checks: { type: 'string', description: 'result of tsc, biome, the unit tests and any other check you ran' },
    known_issues: { type: 'array', items: { type: 'string' } },
  },
  required: ['files', 'summary', 'fixed', 'not_fixed', 'checks', 'known_issues'],
}

const REVIEW_RULES = `You are a reviewer. Change no product code and no documents: you may write only throwaway scripts, tests and notes in your own folder, named below (create it). Report only what you have seen for yourself: every finding needs evidence another person can look at again. Do not report style preferences. Order findings by severity: blocker (the game cannot be released with it: wrong, broken, unsafe, dishonest or unwinnable), major (a player or contributor will be hurt by it), minor (worth fixing if cheap). At most 25 findings: the most important ones.`

const REVIEWS = [
  {
    key: 'core',
    label: 'the rules against the design',
    port: 5201,
    prompt: `YOUR LENS: the simulation core against its specification. Read docs/design/02-technical-design.md sections 4 to 6 and the three sections of docs/design/notes/designer-rulings.md dated 24 December 2026, then check src/core rule by rule (sections 5.1 to 5.15): is each rule implemented as written? Where code and design differ, which is right? Look hard for: anything that makes two runs with the same seed differ (Math.random, Date, iteration over object keys or Sets whose order depends on history, floating-point sums whose order changes); a saved and reloaded game that then plays differently from the unsaved one (write a test: play 3 years, save, load, play 2 more in both, compare the serialised states byte for byte, on three missions); numbers that can go negative, NaN or infinite (stock, people, labour, moisture); a command the interface can send that the core accepts when it should refuse, or refuses with no reason; a state from which nothing more can be done; the cost of one day (npx vitest bench is not set up: time stepDay yourself over 20 years on the largest free-building valley with the steward bot from src/bots). Run npx vitest run tests/unit/core tests/unit/bots tests/unit/missions and read what fails.`,
  },
  {
    key: 'shell',
    label: 'the Android shell, privacy and the build',
    port: 5202,
    prompt: `YOUR LENS: safety, privacy and the build. Read android/ in full (the manifest, the Gradle files, every Kotlin file, the resources), src/app/native.ts and src/app/storage.ts, index.html, vite.config.ts, package.json, .github/workflows/ci.yml and scripts/. Check: the manifest asks for no permission at all and the app cannot reach the network (no INTERNET permission; the WebView loads only the app's own files through WebViewAssetLoader; navigation to any other address is refused or handed to nothing; no mixed content; no remote debugging in release builds; file and content access off; JavaScript bridge methods take and return only plain strings and cannot be made to read or write outside the app's own export and import flow; a page that is not the app's own can never reach the bridge); what an imported save file can do (it is untrusted text: can a crafted one crash the app, run code, or fill storage? read deserialize and the import path; try three crafted files in a test); backups (allowBackup and data extraction rules) and what they carry; the Content-Security-Policy of index.html; that nothing in the repository holds a key, a token, a password, a personal name or an email address (grep the whole tree, including android/ and .github/; report only the kind and the file, never the value); that every dependency is pinned and comes from the lock file; that the CI workflow gives its jobs the least permissions they need, pins or version-tags every action, and cannot be made to run untrusted code with write access; licences: every source file has its SPDX line, LICENSES/ holds the texts, and nothing is copied from elsewhere. Then build: export ANDROID_HOME=/opt/android-sdk; npm run build and the copy step the workflow uses; in android/  ./gradlew --no-daemon -q --max-workers=2 --offline assembleDebug lintDebug ; report the APK size and every lint warning that matters. Check the release build's settings too (minification, debuggable false, signing only from secrets that are absent here).`,
  },
  {
    key: 'newplayer',
    label: 'a new player on a small phone',
    port: 5203,
    prompt: `YOUR LENS: a person who has never played a city-building game and knows nothing of Egypt, holding a small phone. Build the app into your own folder and serve it on your port (the two commands are given above), then drive it with Playwright from a script of your own (import 'playwright'; chromium.launch() needs no options; install nothing; a context of 360 by 740, deviceScaleFactor 2, hasTouch true, isMobile true; real touch input: page.touchscreen.tap, and pointer events for drags). Start from a fresh install (empty storage). Play the first mission from the title screen for at least four game years doing only what the screen tells you to do, taking a screenshot at every step, and LOOK at the screenshots with the Read tool (at most six a round, many rounds). At every step ask: do I know what to do next? Can I read every word (nothing cut off, overlapping, too small or too pale)? Did the thing I touched respond, and can my thumb reach it? Is anything shown that I cannot understand? When something goes wrong (hunger, a flood, a refusal), does the game say why and what to do? Is there dead time with nothing to do or see? Then: the second mission's first year; the same in landscape (740 by 360) for a few minutes; with the large-text setting on; with reduced motion on; the pause menu, saving, leaving, Continue from the title; the Android back button (call the handler the native bridge registers) from every screen. Also time it: seconds from launch to the title, and from Start to the first thing to do. Findings are what would make this person give up, be misled or be annoyed.`,
  },
  {
    key: 'access',
    label: 'accessibility and the measure of the interface',
    port: 5204,
    prompt: `YOUR LENS: accessibility, measured. Read "Accessibility" and the requirements list in docs/research/genre/05-mobile-builders-and-touch-ux.md and section 15 of the game design. Serve the development app on your port (npx vite --port 5204 --strictPort) and measure with Playwright scripts of your own at 360 by 740, 412 by 915 and 915 by 412 (deviceScaleFactor 2, hasTouch true), on every screen, sheet and panel you can reach (title, missions, briefing, play screen, build sheet, placing bar, each panel, decision card, flood report, pause menu, settings, about, end of mission): every control's size in CSS pixels (at least 48 by 48; confirm, cancel and demolish at least 56) and the gap between neighbours; controls that overlap or sit under the safe-area insets (set --inset-top to 32px and --inset-bottom to 24px and look again); text sizes (nothing under 14 CSS pixels) and whether text still fits with the large-text setting and with the browser's text scaled to 200 per cent; the contrast ratio of every text and icon colour against its background from the computed styles (4.5 to 1 for text, 3 to 1 for large text and meaningful icons), including text drawn over the map; anything that tells the player something by colour alone (the lenses, good and bad numbers, the placing ghost, alerts): is there also a sign, a word or a pattern; with reduced motion on, does anything still move that need not; what a screen reader gets: does every button have a name (aria-label or text), are sheets announced, is the canvas labelled, is focus moved into a sheet when it opens and back when it closes; can the whole game be played without a drag (the research asks for a tap alternative to every drag) and without a two-finger gesture; do sounds carry anything that is not also shown. Look at a few screenshots yourself to catch what numbers miss.`,
  },
  {
    key: 'history',
    label: 'history, honesty and originality',
    port: 5205,
    prompt: `YOUR LENS: the game's promise of honest history, and its originality. Read docs/research/00-synthesis.md, docs/research/egypt/08-sites-gazetteer-and-pitfalls.md (the era table and the list of myths above all), the three sections of docs/design/notes/designer-rulings.md dated 24 December 2026, and docs/design/notes/history-check.md with the tables it points to (what the project's own accuracy pass did: your work is to find what it missed or got wrong, not to do it again). Then read EVERY sentence a player can see: all of src/content/text/*.ts, every mission file under src/content/missions/, src/content/sources.ts, and the sentences written inside src/ui components (grep for quoted text). For each statement of historical fact, find the research section that supports it; report those that are unsupported, wrong, stated more firmly than the research allows, anachronistic for the mission they appear in (check each mission's allowed buildings, goods and discoveries against the era table), or contrary to a ruling. Check each mission's history card: do "known", "uncertain" and "changed" say what the research says, and does "changed" own up to the game's inventions (the ladder of homes, the flood forecast, the flood names, ma'at as a number, the market before the Old Kingdom, the mission's own numbers)? Check that no source in sources.ts is invented: each must appear in a research document's source list. Respect: is anything about Egyptians, Nubians or their religion mocking, exoticising or careless (docs/research/egypt/06, its section on respectful representation)? Originality: read section 11 of docs/research/01-playlist-review.md and the "what not to copy" parts of docs/research/genre/01, 02 and 03, then check that no name, number, layout, text or art idea of the game is taken from the reference game or from another game (building names, the housing ladder, mission structure, interface wording). Finally the name: is "Civilization of the Nile" always written in full, with the statement of no connection where the rulings ask for it?`,
  },
  {
    key: 'play',
    label: 'the game as a game',
    port: 5206,
    prompt: `YOUR LENS: is it a good game? Read the pillars (section 3) and sections 13 and 14 of the game design, the requirements list at the end of docs/research/00-synthesis.md, and docs/design/notes/balance.md and missions.md. Use the steward bot (src/bots/steward.ts; read how the mission tests drive it) in scripts of your own to play every mission and the three free-building valleys on gentle, standard and hard, to the end or for 20 years, and print for each a table by year (people, homes by level, food days at the low point, ma'at, flood peak, what was built, goals met and when). Judge from the tables and from reading the missions: can every mission be won on standard by a sensible player, and is none won by doing nothing? Is any too long (over about 50 minutes at a day of 900 ms, counting waiting) or too short? Is there dead time: years in which nothing changes and nothing needs deciding? Does each new mission really add something new to do? Does a poor flood hurt without ending the game, and a high flood threaten a town on the river bank with fair warning? Is any building, good or discovery never used by the bot or never worth using? Is any goal a bare count of people or homes? Does the first mission teach everything the second assumes? Then go through the numbered requirements of the synthesis one by one and say for each: met, not met or cannot tell, with the evidence. Also play ten minutes of the first mission yourself in the built app (built into your own folder and served on your port, as given above; Playwright at 412 by 915 with touch) to see whether the tables match what a person meets, looking at a few screenshots.`,
  },
]

const SCRATCH = '/tmp/claude-0/s/069141286365/scratchpad'

const reviewPrompt = (r) => `${CONTEXT}
${REVIEW_RULES}
Your folder: ${SCRATCH}/review/${r.key} . Your port, if you need a server: ${r.port}.
OTHER REVIEWERS, AND SOMETIMES ENGINEERS, WORK IN THE SAME TREE NOW (a test that fails in a file somebody is changing at this moment is not a finding: look at git status and the file's time, and try again later). Never run the repository's own Playwright configuration (it empties a shared folder and serves a shared build): drive the browser from scripts of your own. If you need the built app, build it into your own folder and serve that:  npx vite build --outDir ${SCRATCH}/review/${r.key}/dist --emptyOutDir  then  npx vite preview --outDir ${SCRATCH}/review/${r.key}/dist --port ${r.port} --strictPort . Leave the shared dist/ folder alone unless your lens is the Android build.
KEEP A LOG. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you finish one part of your lens, write into ${SCRATCH}/review/${r.key}/notes.md one line on what you checked and every finding of that part in full (id, severity, area, title, evidence, fix). If that file is there when you start, a reviewer before you was cut off: keep its findings (look at two of them again to be sure they are sound), and go on with the parts it has not done.

${r.prompt}`

const AREAS = [
  {
    key: 'core',
    label: 'fixes: rules, content and missions',
    areas: ['core', 'content'],
    own: 'src/core, src/content (tables, missions and text), src/bots, tests/unit (core, bots, missions, content)',
    port: 5231,
  },
  {
    key: 'ui',
    label: 'fixes: interface, app, map and sound',
    areas: ['ui', 'app', 'render', 'audio'],
    own: 'src/ui, src/app, src/input, src/render, src/art, src/audio, src/main.tsx, index.html, src/content/text/ui.en.ts (the words of the menus and the About screen), tests/unit (app, input, ui, render, audio), tests/e2e, scripts/dev',
    port: 5232,
  },
  {
    key: 'shell',
    label: 'fixes: Android shell and the build',
    areas: ['android', 'ci'],
    own: 'android/, .github/workflows/, scripts/ci, vite.config.ts, playwright.config.ts, package.json scripts (no new dependencies)',
    port: 5233,
  },
]

const fixPrompt = (a, list) => `${CONTEXT}
YOUR PACKAGE: fix the confirmed findings of the reviews in your area. Independent reviewers examined the game, each through one lens, and reported the findings below. Nobody has checked them yet: you are the second pair of eyes. THE DESIGNER HAS ANSWERED SOME FINDINGS: before you start, read the sections of docs/design/notes/designer-rulings.md that begin "After the first two reviews" and any section after it, and follow those answers; an answer that falls in your files is yours to carry out even where its finding was filed under another area (the About screen's part on open-source licences, a renamed building in a text you own). Other engineers are working in other areas at the same time, each in their own files: a test that fails in a file somebody else is changing at this moment is not yours to fix (look at git status and the file's time); never rewrite a shared file whole, make small edits and read the file again just before each.

OWN: ${a.own}. Never edit anything else: if a finding needs a change outside your files, say so under not_fixed.
Development server port, if you need one: ${a.port}.

HOW: take the findings in order of severity. For each: see it for yourself first, make the smallest change that puts it right, add or adjust a test that would have caught it, and move on. Do not redesign; do not fix what is not on the list unless it blocks a fix. Never weaken or remove a check or a test to make something pass. If a finding turns out to be wrong, or its fix would break a rule of the design or a designer's ruling, leave it and say why, with what you saw. Blockers and majors first, all of them; minor ones only while they are cheap, and list the rest under not_fixed as left. Text shown to players: plain UK English, no "deben", no "pharaoh", honest about uncertainty. Every source file keeps its SPDX line. Before you finish: npx biome check --write on your files; npx tsc --noEmit clean in your files; the unit tests of your area pass (npx vitest run <your test folders>); for interface changes, look at a screenshot of each changed screen at 360 by 740.

KEEP A LOG OF PROGRESS. This work has been cut off before by a usage limit, without warning, and it may happen to you. As soon as you have dealt with a finding, add one line under the heading "Progress" in docs/design/notes/review-fixes-${a.key}.md (make the file and the heading if they are not there): its id, fixed or left and why, and the test that proves it. If you find such lines when you start, they are your predecessor's: begin where they end, after running the tests they name. At the end that file is also your account of the round.

FINDINGS (${list.length}):
${JSON.stringify(list, null, 1)}

Your final answer is the structured report.`

const DOCS = `${CONTEXT}
YOUR PACKAGE: the project's public documents. The repository is public and is how people will find, judge, install and join the project. Write for a reader with no technical background first, and for contributors second. Plain UK English, UK dates, short sentences, no boasting, nothing claimed that the repository does not show. Never write a personal name or an email address anywhere; the project's owner is "the project owner" and the organisation is "aninda-studio".

OWN: README.md, CONTRIBUTING.md, CHANGELOG.md, CREDITS.md, docs/README.md (an index of the docs folder), docs/PLAYING.md (how to play: a short manual), docs/BUILDING.md (how to build and test it yourself), docs/PRIVACY.md, fastlane/metadata/android/en-GB/ (title.txt, short_description.txt of at most 80 characters, full_description.txt, changelogs/1.txt; pictures are added by someone else), docs/design/notes/docs.md; and, only where a finding listed at the end names it, the smallest correction to a file under docs/design or docs/research. Change nothing else. KEEP A LOG OF PROGRESS in docs/design/notes/docs.md under a heading "Progress" (one line for each document as you finish it), because this work may be cut off without warning; if you find such lines when you start, go on from where they end.

READ FIRST: docs/design/01-game-design.md (sections 1 to 3, 14, 18, 19), docs/research/README.md and 00-synthesis.md, docs/process/README.md (how the project was made), docs/design/notes/integration.md and designer-rulings.md (section 9 of its last part: the name), package.json, .github/workflows/ci.yml, android/app/build.gradle.kts, LICENSES/, docs/media/README.md (the pictures available), src/content/sources.ts.

WRITE
- README.md: what the game is in three sentences; two or three pictures from docs/media/ (relative links); how to get it (the "preview" pre-release on the repository's Releases page: https://github.com/aninda-studio/CityOfTheNile/releases/tag/preview ; say plainly that it is a debug-signed test build, that Android will warn about installing from outside a shop, and how to install an APK in numbered steps a non-technical person can follow; the web version on GitHub Pages only if docs/design/notes/integration.md says it is live, otherwise say it needs the owner to switch Pages on); what is in the game (missions, free building); what makes it different (the river as clock, the real shape of the valley, no money, honest history with a card that says what is known, uncertain and changed); what it is not (no adverts, purchases, accounts, tracking or network use: it asks for no permission); the state of the project, honestly (what works, what has not been tested on real phones, what nobody has listened to); how it was made (by AI agents under one person's direction, from 23 December 2026: one paragraph and a link to docs/process/README.md); the research (one paragraph and a link); licences (code GPL-3.0-or-later; art, text and documents CC BY-SA 4.0); the name: one sentence that the game is an independent, free project with no connection with any other game or publisher of a similar name, including the Civilization series of Take-Two Interactive, 2K and Firaxis Games, and that the name is always written in full.
- docs/PLAYING.md: the first ten minutes in numbered steps; the screen explained; the year and the flood; the land (bank, basin, back marsh, desert) and where to build; homes and their needs; labour; stores; ma'at; great works; saving. Take every fact from the game's own text tables and design, not from memory of other games.
- docs/BUILDING.md: what you need (versions from package.json and the Gradle files), the commands to run the checks and build the web app and the Android app, how the continuous-integration workflow tests it on an emulator, how to sign a release with your own key through repository secrets (names of the secrets from the workflow; no values).
- docs/PRIVACY.md: what the app stores (saves and settings on the device), what it sends (nothing), what permissions it asks for (none): check the manifest before you write it.
- CONTRIBUTING.md: how to report a problem, how to propose a change, the checks a change must pass, the house rules (plain words on screen, honest history with sources, no copied work, no new dependencies without a reason, SPDX lines), how to add a translation (the text tables), how to correct a point of history (cite a source).
- CREDITS.md: tools and libraries used (from package.json and the Gradle files, with their licences as their own packages state them: check node_modules/<name>/package.json), the sources of the history (point to src/content/sources.ts and docs/research), and that all art, music and text were made for this project.
- CHANGELOG.md: version 0.1.0, dated with today's date (run  date -u ): what the first version contains.
- fastlane metadata in the form F-Droid reads.
Check every link you write (the file exists), every command (run it, or say that you could not), and every number. Your final answer: files written, and anything you could not verify.`

const X4 = `${CONTEXT}
YOUR PACKAGE: the last integration pass. Reviewers found faults and three engineers have fixed them in their own areas; the project documents were written. Put it all together and prove the result. You own the whole repository (never weaken or remove a check or a test; never edit LICENSES/).

DO
0. KEEP A LOG OF PROGRESS under a heading "Progress" in docs/design/notes/integration.md, one line for each step as you finish it, because this work may be cut off without warning; if you find such lines of this round when you start, go on from where they end.
1. Everything passes together: npx tsc --noEmit; npx biome check . ; npx vitest run ; npm run build ; npx playwright test --trace off . Fix what the fixes broke between areas. Read the engineers' not_fixed lists below: do the ones that only needed a change across areas, and for every blocker or major finding that an engineer declined or left, look again yourself and either fix it or say why it stands.
2. The self-test: build, serve dist/ (npx vite preview --port 5241 --strictPort), open ?selftest=1 in headless Chromium and confirm the console line NILE_SELFTEST PASS within 60 seconds.
3. Android: export ANDROID_HOME=/opt/android-sdk; the copy step of the workflow; in android/  ./gradlew --no-daemon -q --max-workers=2 --offline assembleDebug lintDebug  passes; report the APK size.
4. Play once more as a player: the first mission for three game years by touch at 412 by 915 in headless Chromium (your own script; look at six to twelve screenshots with the Read tool), and say plainly whether a new player would get through it.
5. Pictures: retake docs/media/ from the finished game if the fixes changed how anything looks (six to eight PNGs, at most 1200 pixels on the long side, under 600 KB each; update docs/media/README.md), and copy three phone screenshots (portrait, 1080 by 1920 or close) to fastlane/metadata/android/en-GB/images/phoneScreenshots/ as 1.png, 2.png, 3.png.
6. docs/design/notes/integration.md: add a dated section: what was fixed in this round, what remains weak, the budgets (bundle size, time to title, day step time, APK size), and the honest list of what nobody has checked (real phones, real ears, a screen reader).

THE FIX ENGINEERS' REPORTS:
`

// ------------------------------------------------------------------ run
const EFFORT = 'high'
const byKey = {}
for (const r of REVIEWS) byKey[r.key] = r
const areaByKey = {}
for (const a of AREAS) areaByKey[a.key] = a
const review = (key) => () =>
  agent(reviewPrompt(byKey[key]), { label: `review: ${byKey[key].label}`, phase: 'Review', schema: FINDINGS, effort: EFFORT })
    .then(f => (f ? { key, found: f } : null), () => null)
const brief = (list) => list.filter(Boolean).map(i => ({ lens: i.key, summary: i.found.summary, checked: i.found.checked, not_checked: i.found.not_checked, findings: i.found.findings }))
const missing = (keys, list) => keys.filter((k, n) => !list[n])
const rank = { blocker: 0, major: 1, minor: 2 }
const findingsOf = (list) => {
  const out = []
  for (const item of list) for (const f of item.found.findings) out.push({ ...f, lens: item.key })
  out.sort((a, b) => rank[a.severity] - rank[b.severity])
  return out
}
// One engineer for each area that has findings; an area with none is passed over.
const fixes = (list, keys, round) => keys.map(k => {
  const a = areaByKey[k]
  const mine = list.filter(f => a.areas.includes(f.area))
  return () => mine.length
    ? agent(fixPrompt(a, mine), { label: `${a.label} (${round})`, phase: 'Fix', schema: REPORT, effort: EFFORT })
        .then(r => ({ area: a.key, round, asked: mine.length, report: r }), () => ({ area: a.key, round, asked: mine.length, report: null }))
    : Promise.resolve({ area: a.key, round, asked: 0, report: null })
})
const unfinishedOf = (list) => list.filter(f => f && f.asked && !f.report).map(f => `${f.area} (${f.round})`)

phase('Review')
// The order of the groups follows what was ready to be reviewed first.
const KEYS1 = ['shell', 'history']
const first = await parallel(KEYS1.map(review))
if (missing(KEYS1, first).length) {
  log(`reviews that did not finish: ${missing(KEYS1, first).join(', ')}; run this stage again`)
  return { stage: 2, missing: missing(KEYS1, first) }
}
const firstFindings = findingsOf(first)
phase('Fix')
const fixA1 = await parallel(fixes(firstFindings, ['ui', 'shell'], 'first round'))
const fixA2 = await parallel(fixes(firstFindings, ['core'], 'first round'))
const fixA = fixA1.concat(fixA2)
if (unfinishedOf(fixA).length) {
  log(`fix packages that did not finish: ${unfinishedOf(fixA).join(', ')}; run this stage again`)
  return { stage: 4, unfinished: unfinishedOf(fixA) }
}
phase('Review')
const KEYS2 = ['core']
const second = await parallel(KEYS2.map(review))
const KEYS3 = ['newplayer', 'access', 'play']
const third = await parallel(KEYS3.map(review))
const later = second.concat(third)
const gone = missing(KEYS2, second).concat(missing(KEYS3, third))
if (gone.length) {
  log(`reviews that did not finish: ${gone.join(', ')}; run this stage again to finish them before anything is fixed`)
  return { stage: 6, missing: gone, reviews: brief(later) }
}
const laterFindings = findingsOf(later)
log(`findings of the second group: ${laterFindings.length} (${laterFindings.filter(f => f.severity === 'blocker').length} blockers, ${laterFindings.filter(f => f.severity === 'major').length} major)`)
phase('Fix')
const docFindings = firstFindings.concat(laterFindings).filter(f => f.area === 'docs')
const docsJob = () => agent(DOCS + '\n\nFINDINGS ABOUT DOCUMENTS from the reviewers (' + docFindings.length + '); see each for yourself first, then put it right or say why not:\n' + JSON.stringify(docFindings, null, 1), { label: 'project documents', phase: 'Fix', effort: EFFORT })
  .then(t => ({ area: 'docs', round: 'second round', asked: docFindings.length || 1, report: t }), () => ({ area: 'docs', round: 'second round', asked: docFindings.length || 1, report: null }))
const fixB = await parallel(fixes(laterFindings, ['core', 'ui', 'shell'], 'second round').concat([docsJob]))
if (unfinishedOf(fixB).length) {
  log(`fix packages that did not finish: ${unfinishedOf(fixB).join(', ')}; run this stage again to finish them before the last pass`)
  return { stage: 7, unfinished: unfinishedOf(fixB), fixes: fixB }
}
phase('Integration')
const fixReports = fixA.concat(fixB).filter(Boolean).filter(f => f.area !== 'docs')
const last = await agent(X4 + JSON.stringify(fixReports, null, 1) + '\n\nYour final answer is the structured report: be plain about what does not yet work.', { label: 'last integration pass', phase: 'Integration', schema: REPORT, effort: EFFORT })
  .then(r => r, () => null)
return { stage: 7, reviews: brief(first.concat(later)).map(r => ({ lens: r.lens, summary: r.summary, findings: r.findings.length })), fixes: fixA.concat(fixB), integration: last }
