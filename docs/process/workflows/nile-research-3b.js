export const meta = {
  name: 'nile-research-3b',
  description: 'Finish the research: complete three documents, fact-check every document against independent sources, then write the synthesis and the index',
  phases: [
    { title: 'Complete', detail: 'late Egypt; modern builders; mobile builders and touch' },
    { title: 'Verify', detail: 'adversarial fact-checks, two documents to a checker' },
    { title: 'Synthesis', detail: 'what the research means for the game; index; conflicts with the design' },
  ],
}

const REPO = '/home/user/CityOfTheNile'
const SCRATCH = '/tmp/claude-0/s/069141286365/scratchpad'
const DOCS = REPO + '/docs/research/'
const EFFORT = 'high'

const RULES = `
CONTEXT: You are a research agent on a public, open-source project: an ORIGINAL Android city-building game called "Civilization of the Nile" (ancient Egypt along the Nile, for phones, free and open source, no adverts, no purchases, fully offline). The research documents are published in a public GitHub repository and are the authority for every statement of history in the game.

RULES (follow all):
- Web access: curl through Bash works for many sites. A WebSearch tool may be available: call ToolSearch with query "select:WebSearch" to load it. Good open sources for Egypt: the UCLA Encyclopedia of Egyptology (escholarship.org), Digital Egypt for Universities (ucl.ac.uk/museums-static/digitalegypt), museum sites (metmuseum.org, britishmuseum.org, mfa.org), the Giza Project at Harvard, aeraweb.org, and Wikipedia (https://en.wikipedia.org/w/index.php?title=TITLE&action=raw gives the text; the API is rate-limited). Wait two seconds between requests. If a site answers 403, 429 or a captcha, do NOT work round it and do not retry it more than once: use another source.
- EFFORT BUDGET (strict: the project runs under a usage limit that has cut work off three times). Keep to the number of web requests your task gives. Keep tool output small: never print a whole page into your context; filter with python3 or grep to the passage you need (at most about 80 lines a request). Do not re-read files you have just written.
- SAVE OFTEN: write to the file as you go, so that an interruption loses little. If a file already holds work, continue it; do not start again.
- Accuracy is paramount: never invent a fact, figure, name, quotation, version number or source. Cite inline as [n]. Under "Sources" list only what was actually opened (by you or, where the document says so, by its earlier author); standard works relied on from memory go under "Standard references (not re-read for this document)". If sources disagree, show both. Mark what could not be checked "(unverified)". Write "not found" rather than guess.
- Today's date is 24 December 2026. Your training knowledge may be stale: check anything time-sensitive (releases, versions, reception).
- Privacy: no personal or internal details in any web request or document. Do not name private persons or individual commenters.
- Copyright: paraphrase. A direct quotation is at most 25 words and attributed. No copied images or long passages.
- Style: UK English, plain language, concise, well-structured Markdown with a short summary at the top. Define each technical term in one sentence on first use. Dates as "24 December 2026"; BC/AD for ancient dates, with "c." where approximate. Metric units. Tables for comparisons and lists of facts.
- Be critical, specific and concrete. No filler and no praise.
- Write ONLY the files your task names. Do not run git commands.
`

const DIGEST = {
  type: 'object',
  properties: {
    file: { type: 'string' },
    summary: { type: 'string', description: 'summary of the document in 100-200 words' },
    key_findings: { type: 'array', items: { type: 'string' }, description: '8-15 most important findings, one sentence each' },
    design_implications: { type: 'array', items: { type: 'string' }, description: '6-12 concrete implications for the game' },
    open_questions: { type: 'array', items: { type: 'string' } },
    sources_count: { type: 'number' },
    web_requests: { type: 'number' },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
  },
  required: ['file', 'summary', 'key_findings', 'design_implications', 'confidence'],
}

const VERDICT = {
  type: 'object',
  properties: {
    documents: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          file: { type: 'string' },
          claims_checked: { type: 'number' },
          confirmed: { type: 'number' },
          corrected: { type: 'number' },
          uncertain: { type: 'number' },
          corrections: { type: 'array', items: { type: 'string' }, description: 'each correction: what was wrong and what the document now says' },
          affects_the_game: { type: 'array', items: { type: 'string' }, description: 'corrections or doubts that change something the game states or does (a date, a name, a number, what a period had)' },
          remaining_concerns: { type: 'array', items: { type: 'string' } },
        },
        required: ['file', 'claims_checked', 'corrections', 'affects_the_game'],
      },
    },
  },
  required: ['documents'],
}

const complete = (file, title, brief, state, words, requests) => agent(`${RULES}
TASK: Finish the research document "${title}" at ${DOCS}${file}. ${state} Target ${words} words: cover every topic of the brief, concisely (tables and tight paragraphs), with depth only where it changes a decision about the game. At most ${requests} web requests.

BRIEF:
${brief}

Method: read what is there; complete each section from your own knowledge, saving as you go; spend the web requests on the facts that matter most or that you are least sure of, and on finding citable sources; remove every TODO; re-read once to cut unsupported claims and padding. The closing section on what this means for the game matters most: make it concrete, and label every game abstraction as ours, not as history. Then return the digest.`,
  { label: 'complete: ' + file.split('/').pop().replace('.md', ''), phase: 'Complete', schema: DIGEST, effort: EFFORT })

const verify = (files, label, extra) => agent(`${RULES}
TASK: Adversarially fact-check these research documents:
${files.map(f => '- ' + DOCS + f).join('\n')}
Assume they contain errors: research agents state plausible but wrong dates, numbers, names, attributions and "first, oldest, largest" claims, and cite sources that do not say what is claimed. Passages marked "(unverified)" are the authors' own doubts: check the important ones.

Method, for EACH document:
1. Read it (it is long: read once, steadily, and note candidates as you go).
2. Choose the 8 to 10 claims to check. FIRST those the game now rests on: read ${REPO}/docs/design/notes/designer-rulings.md and take every ruling whose evidence lies in your documents. THEN the claims most likely to be wrong, and anything in the closing section that states history (or another game's workings) as fact.
3. Check each against a reputable source, if possible one the document did not use. At most 10 web requests a document.
4. Fix errors in the file with minimal edits; soften overclaims; add the source you used; mark what stays uncertain "(unverified)" or give both positions. Do not remove correct content and do not restructure.
5. Append "## Verification log": one line of method (date, number of claims) and a table: claim | verdict (confirmed, corrected, uncertain, removed) | source checked.
${extra || ''}
Return one entry per document. In affects_the_game list every correction or doubt that changes something the game states or does.`,
  { label: 'verify: ' + label, phase: 'Verify', schema: VERDICT, effort: EFFORT })
  .then(v => v || { documents: [], error: 'did not finish' }, e => ({ documents: [], error: String((e && e.message) || e) }))

const PLAYLIST_VERIFY = `${RULES}
TASK: Adversarially check the playlist review at ${DOCS}01-playlist-review.md against its evidence. Assume it contains errors: wrong timestamps, mechanics described more confidently than the evidence allows, numbers that drifted from the notes, inference stated as fact, and judgements with no evidence.
Evidence: the five analyst notes in ${DOCS}playlist/ and the caption transcripts in ${SCRATCH}/yt/<id>.transcript.txt (ids Zl5M_VwMQTo, rpyVk4kQYbs, oNZ_V4fnlLM, U56nFyIHVkw; if the transcripts are missing, use the notes alone and say so). At most five web requests, only for public facts (release date, platforms).
Method: read the review; pick the 25 most important factual statements about the videos and the game; trace each to the notes or a transcript (grep for the words; do not read whole transcripts); fix what is wrong with minimal edits; soften what is overclaimed; make sure no quotation exceeds 25 words and no individual commenter is named. Append "## Verification log": one line of method and a table: claim | verdict | evidence (note file and section, or transcript time).
Return the verdict as one entry in "documents".`

log('Research, last part: 3 documents to finish, 6 fact-checks, then the synthesis')

const e12 = verify(['egypt/01-nile-geography-and-flood.md', 'egypt/02-origins-to-old-kingdom.md'], 'Nile and flood; origins to Old Kingdom')
const e56 = verify(['egypt/05-economy-labour-technology-trade.md', 'egypt/06-society-religion-daily-life.md'], 'economy and labour; society and religion')
const e78 = verify(['egypt/07-monuments-and-construction.md', 'egypt/08-sites-gazetteer-and-pitfalls.md'], 'monuments; sites and pitfalls')
const e34 = complete('egypt/04-late-ptolemaic-roman.md', "Third Intermediate Period to Roman Egypt (c. 1069 BC - AD 395), and the afterlife of ancient Egypt", "Research with a consistent, cited chronology. Cover: the Third Intermediate Period (Tanis and its royal tombs, the High Priests of Amun at Thebes, Libyan dynasties 22-24, Shoshenq I); the Kushite (Nubian) 25th Dynasty (Piye's conquest and victory stela, Shabaka, Taharqa, Napata and later Meroe with its many pyramids, the Kushites as restorers of Egyptian tradition) and the Assyrian invasions (sack of Thebes 663 BC); the Saite 26th Dynasty (Psamtik I, Greek mercenaries and the trading port of Naukratis, Necho II's canal and the reported Phoenician circumnavigation, archaism in art, Demotic script); the two Persian periods (Cambyses 525 BC, Darius I completing the canal, the 27th Dynasty; revolts; Dynasties 28-30, Nectanebo I and II as the last native pharaohs; second Persian period 343-332 BC); Alexander the Great (332 BC, foundation of Alexandria, Siwa); the Ptolemies (Ptolemy I Soter to Cleopatra VII: Alexandria with the Pharos lighthouse, the Mouseion and Library, the Serapeum and the cult of Serapis; the introduction of coinage and a monetised, heavily taxed economy; royal monopolies such as oil; Greek settlers (cleruchs) and the Faiyum land reclamation with the Zenon archive; new crops and technology (durum wheat, the saqiya, the Archimedes screw); the great temples built in Egyptian style (Edfu, Dendera, Kom Ombo, Philae); the Rosetta Stone (196 BC) and Memphis decree; native revolts in the Thebaid; dynastic strife; Rome's growing shadow; Cleopatra VII, Caesar, Antony, Actium 31 BC and annexation 30 BC); Roman Egypt as the grain supplier of Rome (the annona), the Red Sea trade with India via Berenike and Myos Hormos, the Mons Claudianus and Mons Porphyrites quarries, Fayum mummy portraits, the spread of Christianity, the last hieroglyphic inscription at Philae (AD 394) and the closure of the temples, the Arab conquest (AD 641) as a postscript.\nAlso: when key things first appear or disappear in Egypt (iron in common use, coinage, camels, cotton, the waterwheel); population estimates over time with sources and their uncertainty; how much grain Egypt exported under Rome; the long continuity of the farming year until the Aswan dams (1902 and 1970) ended the flood.\nEnd with \"Gameplay hooks\" for a possible late-game or later expansion (what a Ptolemaic or Late Period mission could add: coinage, harbour, lighthouse, library, multicultural population) and a frank note on scope: which of these periods are worth including in a first release and which are better left for later.",
  'It holds about 1,700 words drafted from memory without web sources, with TODO marks where sections stop: keep what is right, check it, finish it.', '2,500 to 3,500', 15)
  .then(d => verify(['egypt/03-middle-and-new-kingdom.md', 'egypt/04-late-ptolemaic-roman.md'], 'Middle and New Kingdom; late Egypt',
    'The game ends about 1470 BC, so give document 03 twelve claims and document 04 six.').then(v => ({ digest: d, verdict: v })))
const g45 = Promise.all([
  complete('genre/04-modern-builders.md', "Modern city-builders, colony sims and survival builders", "Critically review what the genre has learned since 2014, focusing on systems relevant to a Nile game: Banished, Frostpunk 1 and 2, Against the Storm, Timberborn (water, droughts, dams, floodgates, badtides), Farthest Frontier (crop rotation, soil fertility, disease), Manor Lords (burgage plots, seasons, households as work units), Foundation (organic zoning), Ostriv, Dawn of Man (era progression from prehistory, seasonal workload), Kingdoms and Castles, The Settlers lineage, Tropico (edicts, factions), SimCity (2013)/Cities: Skylines 1 and 2, Workers and Resources, Dorfromantik/Islanders/Townscaper (minimalist builders), Songs of Syx, and any notable 2025-2026 releases you can verify (for example ancient-world builders such as Memoriapolis, Citadelum, Nova Roma, Anno 117, Pharaoh-likes; check what actually shipped and how it was received).\nFor each relevant game: the one or two systems it does best and its notable failures. Then cross-cutting analysis with evidence: seasons and annual rhythm as a pacing tool; water and flood/drought as mechanics; failure spirals and how games soften or signal them; scarcity-of-land puzzles; agent-based simulation versus aggregate simulation (and the performance and legibility trade-offs); meta-progression (Against the Storm) versus campaigns versus sandbox; objectives and win conditions that avoid the \"build N houses\" monotony; onboarding; information overlays; early-game hook and late-game slump; the appeal of watching little people (and its cost).\nEnd with \"Design implications for Civilization of the Nile\".",
    'It holds only an outline of about 200 words.', '2,500 to 3,500', 20),
  complete('genre/05-mobile-builders-and-touch-ux.md', "Mobile city-builders, touch interface patterns and FOSS strategy games on Android", "Critically review city-building and strategy games on phones, and derive interface rules. Cover premium/offline builders (TheoTown, Pocket City 1 and 2, Townsmen, Tropico for mobile, Northgard mobile, Bad North, Dorfromantik and Townscaper ports, Kingdom Two Crowns, Mini Metro/Mini Motorways as models of touch-first design, Civilization VI mobile, The Battle of Polytopia), free-to-play builders (SimCity BuildIt, Forge of Empires, Rise of Cultures, Township, Megapolis, Clash-style base builders, Egypt-themed mobile builders if any exist; check the Play Store landscape for ancient Egypt builders as of 2026) with a frank critique of timers, energy systems, loot boxes and pay-to-skip design, and FOSS strategy and simulation games distributed on F-Droid (Unciv, Mindustry, OpenTTD, Simutrans, Freeciv, Antiyoy, Lincity-ng, Shattered Pixel Dungeon as a model of a sustainable FOSS Android game, and any FOSS city-builder you can find).\nDerive, with sources where possible (Android/Material Design guidance, published postmortems, UX research): touch target sizes (dp), thumb reach zones in landscape and portrait, gestures (tap, long-press, drag-to-build roads, pinch zoom, two-finger pan/rotate) and their conflicts, the problem of fingers hiding the build cursor and known solutions (offset cursor, confirm/cancel buttons, ghost preview, magnifier), mis-tap protection and undo, the placement of HUD elements, text size and contrast on small screens, one-handed play, portrait versus landscape for builders, session length and auto-save/resume on interruption (calls, app switching), battery and heat, performance on low-end devices (name typical low-end Android specs in 2026), offline play, accessibility (colour-blind safe palettes, font scaling, screen readers, reduced motion), notch and safe areas, haptics, and what F-Droid users expect (no trackers, no network permission, reproducible builds).\nGive a table of interface patterns: pattern | who does it well | who does it badly | recommendation. End with \"Design implications for Civilization of the Nile\" as concrete, testable interface requirements.",
    'It does not exist yet: create it.', '2,500 to 3,500', 20),
]).then(ds => verify(['genre/04-modern-builders.md', 'genre/05-mobile-builders-and-touch-ux.md'], 'modern builders; mobile and touch',
  'These are about games and software: check release dates, platforms, prices and the mechanics described against official pages, release notes and store pages. The designer-rulings file does not apply here.').then(v => ({ digests: ds, verdict: v })))
const pl = agent(PLAYLIST_VERIFY, { label: 'verify: playlist review', phase: 'Verify', schema: VERDICT, effort: EFFORT })
  .then(v => v || { documents: [], error: 'did not finish' }, e => ({ documents: [], error: String((e && e.message) || e) }))

const [v12, v56, v78, r34, r45, vpl] = await Promise.all([e12, e56, e78, e34, g45, pl])

phase('Synthesis')
const SYN = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'the executive summary, under 250 words' },
    requirements: { type: 'array', items: { type: 'string' }, description: 'the 15 most important requirements for the game' },
    design_conflicts: { type: 'array', items: { type: 'string' }, description: 'each place where the design documents contradict or go beyond the research: section, what it says, what the research says, the document that says it' },
    open_questions: { type: 'array', items: { type: 'string' } },
  },
  required: ['summary', 'requirements', 'design_conflicts'],
}
const synthesis = await agent(`${RULES}
TASK: Write the synthesis of the whole research phase at ${DOCS}00-synthesis.md (2,500 to 3,500 words), then the index at ${DOCS}README.md, then check the design against the research. No web requests.
Read first: 01-playlist-review.md and every document under genre/ and egypt/ (13 files; they are long: read each once, steadily; in the five notes under playlist/ read only the Summary sections). The synthesis must be faithful to the documents: introduce no fact that is not in them; cite them by relative link.
Structure of the synthesis:
1. Executive summary (under 250 words).
2. What the reference playlist's game does, and our verdict (short; link to the review).
3. What the genre teaches: a table of systems (homes and needs, production chains, labour, carrying and reach, seasons, water and floods, great works, trade, knowledge, goals, teaching the player, interface on a phone) with: best example | how it works | known failure | our stance.
4. What history gives us: a table of historical realities and the mechanic each suggests (the flood year, the bands of land, basin irrigation, storage and famine, seasonal labour duty, grain as the measure of value, ma'at, temples and festivals, kingship and the provinces, expeditions and trade, great works by period, when each technique arrived), each with the supporting document and a note on where a game must simplify and how to say so honestly.
5. The opportunity: what no existing game does well that a Nile game on a phone could (specific, from the evidence).
6. Design pillars (5 to 7), each justified by the research, and anti-goals.
7. Requirements, numbered and testable, grouped: play; history and honesty; interface and accessibility on phones; ethics and licensing.
8. Missions: sites and dates with distinct challenges, from the gazetteer.
9. Numbers for balance: the historical figures most useful for tuning (flood heights, yields, rations, crew sizes, building times), each with its document.
10. Risks and open questions, with a recommendation for each.
11. Name and trade mark note (factual, from the Civilization document).
The index (README.md, replacing the status table there): one short paragraph on how the research was done (agents drafted, independent agents fact-checked against other sources, each document ends with its verification log; limits: some sources blocked automated reading, some passages remain marked unverified) and a table: document | what it covers | words | sources | fact-check (claims checked, corrected). Take the numbers from the documents themselves (wc -w; count the rows of each verification log).
The design check: read ${REPO}/docs/design/01-game-design.md and ${REPO}/docs/design/notes/designer-rulings.md and list in design_conflicts every place where the design contradicts the research, states as fact what the research marks uncertain, or shows something a period did not have. Do not edit the design documents.`,
  { label: 'research synthesis', phase: 'Synthesis', schema: SYN, effort: EFFORT }).then(v => v, () => null)

return { verify: { e12: v12, e34: r34, e56: v56, e78: v78, genre: r45, playlist: vpl }, synthesis }
