export const meta = {
  name: 'nile-build-2',
  description: 'Build wave 1 again in small steps: simulation core, map renderer and art, each as a chain of short packages, then two integration passes',
  phases: [
    { title: 'Core', detail: 'land, town, play; ma\'at and world; then integration' },
    { title: 'Renderer', detail: 'map renderer with its own test scene' },
    { title: 'Art', detail: 'ground, water, people, buildings, great works' },
    { title: 'Integration', detail: 'core tests together; art and renderer together' },
  ],
}

const REPO = '/home/user/CityOfTheNile'

const RULES = `
CONTEXT: You are one of several engineers building "Civilization of the Nile", an original open-source city-building game about ancient Egypt for Android phones (TypeScript, a 2D canvas map, a Preact interface, all inside an Android WebView; fully offline). Repository: ${REPO}. Other engineers work in the same checkout at the same time, each on their own files. The design is fixed in documents and shared contract files that already exist.

READ FIRST: docs/design/01-game-design.md and docs/design/02-technical-design.md (both short), then src/core/types.ts, src/core/constants.ts and the other files your task names.

THE WORK WAS INTERRUPTED ONCE. Files listed as EXISTING in your task hold real work by an earlier engineer: read them, keep what is right, fix what is wrong, finish what is missing. Do not rewrite good work. Start by checking whether your package is already complete (every file real, your checks pass); if it is, report at once.

RULES (follow all):
- Write only the files listed under OWN. Never edit, move or delete any other file: other engineers own them and are changing them now. If a shared file needs a change you may not make, describe it in your notes file and in your report, and work within the contract.
- Save work often: write each file as soon as it is in a reasonable state, then improve it. An interruption must lose little.
- TypeScript strict mode is on, with noUnusedLocals, noUnusedParameters and verbatimModuleSyntax (import types with "import type" or an inline "type"). Every source file starts with: // SPDX-License-Identifier: GPL-3.0-or-later
- No new dependencies. Do not touch package.json, lock files, android/, .github/ or the config files at the repository root. No network use at runtime, no external assets (images, fonts, sounds), no copied code or art: everything is original and made by code.
- This is the shipped product, not a prototype: clear names, short functions, comments that say why, UK English in comments and in any text shown to players.
- Before you finish: npx biome check --write <your files>, then npx biome check <the same> until clean; npx tsc --noEmit must show no errors in files you own (errors in files owned by others may appear while they work: ignore them and say so in the report); your tests pass with npx vitest run <your test files>.
- Do not run git commands that change anything. Do not leave servers or watchers running.
- Be economical: do not print large files or long logs (use head, tail, grep, wc), do not re-read files you have just written, do not explore beyond your task. Think before a large file, then write it in one go.
- Your final answer is the structured report, nothing else.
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
    checks: { type: 'string', description: 'result of biome, tsc and vitest on your files, in one or two lines' },
    deviations: { type: 'array', items: { type: 'string' }, description: 'where you departed from the design documents, and why' },
    requests: { type: 'array', items: { type: 'string' }, description: 'changes needed in files you do not own' },
    known_issues: { type: 'array', items: { type: 'string' } },
  },
  required: ['files', 'summary', 'tests', 'checks', 'deviations', 'requests', 'known_issues'],
}

const TEXT_KEYS = `
TEXT KEYS. The core never contains English sentences for players; it returns text keys with arguments, and an English table maps each key to a sentence with {name} placeholders. Conventions (keep to them exactly):
 good.<GoodId> | b.<BuildingId> (name) and b.<BuildingId>.d (one line on what it is for) | disc.<DiscoveryId> and disc.<DiscoveryId>.d | need.<NeedId> | stage.<monument BuildingId>.<stage key> | why.<Why> | warn.<warning> | alert.<AlertKind> | goal.<GoalDef kind> | maat.<MaatPart> | cat.<BuildCategory> | labour.<LabourCategory> | season.<0..3> | month.<0..12> | rank.<0..4> | terrain.<0..4> | feature.<0..6> | crop.<1..2> | stage.crop.<0..4> | line.<anything> for lines in building and tile cards | log.<anything> for the log | card.<id>.title, card.<id>.text, card.<id>.o<N> | req.<id>.title, req.<id>.text | partner.<id> | exp.<id> | tut.<id>.title, tut.<id>.text | mission.<id>.title/.place/.date/.brief/.changed/.after
The English table is  export const TEXT: Record<string, string> = { ... }  with short, plain, friendly UK English sentences (a phone screen is small; no jargon; say what to do about a problem).`

const TUNE = `You may change numeric values in src/core/constants.ts and in the tables under src/content/ when a test shows that the game cannot be played as designed. Do not rename or remove fields. List every changed number with the reason in your notes file.`

// ------------------------------------------------------------------ core: K track
const K1 = `${RULES}
YOUR PACKAGE: core, land. Map generation, the river and its flood, and reach (walking distance). Implement sections 5.1, 5.2 and 5.3 of the technical design exactly, with the numbers in src/core/constants.ts (K).

OWN:
- src/core/flood.ts (EXISTING, about 480 lines: check it against section 5.1, finish it, test it)
- src/core/mapgen.ts (new), src/core/pathing.ts (a placeholder today: replace the bodies, keep the exported signatures; you may add exports)
- You may ADD to (never rename or remove anything in): src/core/rng.ts, calendar.ts, state.ts, map.ts, types.ts, constants.ts. Keep additions few and list each one in your report.
- tests/unit/core/helpers.ts (shared helpers for the tests of this track: small hand-made maps, a state with a few buildings), tests/unit/core/c1-calendar.test.ts, c1-flood.test.ts, c1-reach.test.ts, c1-mapgen.test.ts
- docs/design/notes/core-land.md (short: decisions where the design was unclear, numbers you would retune, requests)
NOT YOURS: everything else. src/core/construction.ts already has a working removeBuilding(s, ctx, b). events.ts (logEvent) and knowledge.ts (knows) are being written by another engineer and already export those names.

WHAT TO BUILD
1. mapgen.ts: generateMap(p: MapGenParams, seed: number): MapState and findStartSite(map): a tile for the town centre, per 5.2. The valley must look natural (a wandering river, uneven bank widths, marsh, mounds on the black land, groves, low desert, rock with limestone and granite outcrops) and must always be playable: enough black land that floods in an ordinary year, enough ground that stays dry in a high one, stone within reach. Deterministic from the seed.
2. flood.ts: drawPeak, riverLevel, updateFlood, newYearFlood, floodReachAt, floodHeights per 5.1: the water spreads from the river over ground lower than the level; dikes hold it back until they breach; canals carry it; silt renews fertility; buildings and stores under water suffer; the yearly report is tallied; the forecast range always contains the true peak. Typed arrays and a preallocated queue: this runs every day.
3. pathing.ts: ensureCache, reachOfBuilding, reachOfTile, inReach, reachFactor per 5.3, with roads cheaper than ground, marsh dearer, flooded ground dearer still, buildings blocking, and ferries and docks linking the banks. A bucket queue or binary heap over typed arrays; all eleven fields for a 96 by 128 map must rebuild in a few milliseconds. Rebuild only when map.rev, map.waterRev or the set of active sources has changed.

TESTS (Vitest; fast-check is installed): calendar helpers; the river level curve over a year for low, ordinary and high peaks; flood spread on hand-made maps (a basin behind a dike stays dry until the dike breaches; a canal carries water to a far field; water never covers ground above the level); silt and moisture; damage to a building and to a store under water, and loss of a building at zero condition; the yearly report; the forecast contains the true peak for 200 seeds; reach (roads shorten the way, buildings block, ferries link banks, the water source rule, the store distance factor); generated maps for 30 seeds are playable by the rules above and identical for the same seed; speed (print the time of one flood step and of a full reach rebuild on a 96 by 128 map).

Finish with the checks named in the rules, then the report.`

const K2 = `${RULES}
YOUR PACKAGE: core, town. Labour, fields, stores and production, building work, and homes. Implement sections 5.4, 5.5, 5.6, 5.7 and 5.9 of the technical design exactly, with the numbers in src/core/constants.ts (K) and the tables in src/content/ (buildings.ts, houses.ts, goods.ts, discoveries.ts).

The land package is finished: src/core/flood.ts, mapgen.ts and pathing.ts are real, with tests and helpers in tests/unit/core/. Read their exports before you start (grep "^export" is enough).

OWN:
- src/core/labour.ts, farming.ts, housing.ts (new)
- src/core/economy.ts (keep addStock, takeStock, hasGoods, takeGoods, totalFood, foodDays, storeUsed with their present signatures; replace the placeholder updateProduction; add store capacity and spoilage)
- src/core/construction.ts (keep removeBuilding; replace the placeholder updateConstruction)
- You may ADD to (never rename or remove anything in): src/core/state.ts, types.ts, constants.ts, and tests/unit/core/helpers.ts. List each addition in your report.
- tests/unit/core/c1-labour.test.ts, c1-fields.test.ts, c1-production.test.ts, c1-construction.test.ts, c1-homes.test.ts
- docs/design/notes/core-town.md
NOT YOURS: everything else. Another engineer is writing maat.ts (productivity), knowledge.ts (knows, adminFactor), monuments.ts (worksDemand), trade.ts (workersAway) and events.ts (logEvent) now; they export those names today, as placeholders or real, so call them.

WHAT TO BUILD (each is called once a day by the day step, in the order of section 4)
1. labour.ts: updateLabour(s, ctx) per 5.4: workers from people, demand by category, sharing by the five priorities with proportional sharing inside a category, the call-up rule for great works, the strike, each building's staff and active flag, and s.labour.farmHands, buildHands and worksHands.
2. farming.ts: updateFarming(s, ctx) and the field labour demand that labour.ts needs, per 5.5: sowing when the ground is moist enough, growth, ripening, harvest into the stores, loss when a ripe field floods or waits too long, fertility use and renewal, the ox plough.
3. economy.ts: updateProduction(s, ctx) per 5.6: store capacity from granaries and storehouses, spoilage, and production for every building in src/content/buildings.ts with every special case and discovery effect the section lists (inputs, store room, the reach factor to a store, tools, seasons).
4. construction.ts: updateConstruction(s, ctx) per 5.7: repair, sites, earthworks.
5. housing.ts: updateHousing(s, ctx) per 5.9: eating and hunger, the needs of each level by reach and by goods, improving and declining, arrivals, the homeless, leaving.

TESTS: labour (priorities, proportional sharing, call-up in and out of Akhet, strike); fields (sow, grow, ripen, harvest, loss when flooded, hands as the limit, fertility use and renewal); production (inputs short, no store room, far store, tools, a seasonal building, two special cases); stores (capacity, spoilage); building (unpaid site waits and raises the alert reason, progress with hands, repair with and without bricks, dike and canal finished tile by tile); homes (every need of levels 1 to 3, improve after the wait, decline, arrivals need food and ma'at, hunger makes people leave, the homeless leave). Add a property test: after any 200 days on a small random town no stock, person count or staff number is negative or NaN.

Finish with the checks named in the rules, then the report.`

const K3 = `${RULES}
YOUR PACKAGE: core, play. Commands, the day step, a new game, saving, and the views the interface reads. Implement sections 4, 5.15, 5.16 and 5.17 (hudView, buildOptions, paintOptions, buildingView, tileView, labourView, stockView) of the technical design exactly.

The land and town packages are finished: flood.ts, mapgen.ts, pathing.ts, labour.ts, farming.ts, economy.ts, construction.ts and housing.ts are real, with tests in tests/unit/core/. Read their exports before you start (grep "^export" is enough).

OWN:
- src/core/commands.ts, sim.ts, save.ts, selectors.ts, index.ts (new)
- src/content/text/core-land.en.ts (new)
- You may ADD to (never rename or remove anything in): src/core/state.ts, types.ts, views.ts, constants.ts, tests/unit/core/helpers.ts. List each addition.
- tests/unit/core/c1-commands.test.ts, c1-save.test.ts, c1-determinism.test.ts, c1-properties.test.ts, c1-village.test.ts, c1-speed.test.ts
- docs/design/notes/core-play.md
You may also fix real faults you find in flood.ts, mapgen.ts, pathing.ts, labour.ts, farming.ts, economy.ts, construction.ts and housing.ts (their engineers have finished); say what you changed.
NOT YOURS: maat.ts, knowledge.ts, objectives.ts, monuments.ts, trade.ts, events.ts, commands2.ts, selectors2.ts (another engineer is writing them now; they export their final names today, as placeholders or real: call them).
${TUNE}

WHAT TO BUILD
1. commands.ts: applyCommand(s, ctx, cmd): Verdict; checkCommand(s, ctx, cmd): Verdict (the same checks, no change); checkPlacement(s, ctx, type, x, y): PlacementCheck; checkPaint(s, ctx, tool, tiles): PaintCheck, per 5.15. You handle place, paint, demolish, pause, priority and callUp; for every other command call applyWorldCommand(s, ctx, cmd, checkOnly) from commands2.ts and return its verdict (or { ok: false, why: 'unknown' } if it returns null). After a command that changes the map, bump map.rev and call ensureCache.
2. sim.ts: newGame(content, missionId, difficulty, seed?) returning { state, ctx } (generate the map, place the town centre and the mission's starting buildings and people), and stepDay(s, ctx) in the order of section 4, new-year work included (flood for the new year, the yearly record pushed to stats.years, statistics reset, newYearTrade). stepDay does not clear s.fx (the app does); it caps s.fx at 64 entries.
3. save.ts: serialize(s): string and deserialize(text): GameState per 5.16 (run-length encode, then base64, the typed arrays; never save fx; refuse unknown versions with a clear Error).
4. selectors.ts: the seven views named above, per 5.17 and src/core/views.ts. buildingView must give lines and one piece of advice a player can act on (for example: no workers, waiting for mud bricks, far from a storehouse, no store room, under water, no flax in store, needs a market within reach). tileView.floodsAt comes from floodHeights.
5. index.ts: the public surface for the app and the bots: newGame, stepDay, makeContext, applyCommand, checkCommand, checkPlacement, checkPaint, serialize, deserialize, every selector (from selectors.ts and selectors2.ts), the calendar helpers, floodReachAt, floodHeights, riverLevel, K, and the types.
${TEXT_KEYS}
Your table, src/content/text/core-land.en.ts, covers: good.*, b.* and b.*.d for every building, need.*, why.*, warn.*, alert.*, cat.*, labour.*, season.*, month.* (the Egyptian civil calendar counted months within seasons: use the form "First month of Akhet"), rank.*, terrain.*, feature.*, crop.*, stage.crop.*, and every line.* and log.* key that flood.ts, farming.ts, economy.ts, construction.ts, housing.ts, labour.ts, commands.ts and selectors.ts emit (grep them).

TESTS: every refusal reason for place and paint; demolish and its refund; pause; priorities; save and load round-trip (state equal after another 30 days on both); determinism (same seed and commands twice gives the same serialised state after three years); properties over random command sequences on the dev mission (no stock negative or NaN, people never negative, every map array in range, stepDay never throws); a village scenario on the dev mission at standard difficulty, in which a scripted player places homes, a fishery, a reed cutter, fields on the black land, a granary, a brickyard and a potter and after five years the village has more than 60 people, nobody has starved and homes have reached level 2 (print a yearly table of people, food days and homes by level); speed (on a 96 by 128 map with about 300 buildings the average stepDay time over a year is printed and is under 15 ms).

Finish with the checks named in the rules, then the report.`

// ------------------------------------------------------------------ core: W track
const W1 = `${RULES}
YOUR PACKAGE: core, order. Ma'at, scribes and knowledge, goals and standing, and events. Implement sections 5.10, 5.11, 5.13 and 5.14 of the technical design exactly, with the numbers in src/core/constants.ts (K) and the tables in src/content/.

OWN:
- src/core/events.ts (EXISTING, about 540 lines) and src/core/knowledge.ts (EXISTING, about 100 lines): check them against the design, finish them, test them
- src/core/maat.ts and src/core/objectives.ts (placeholders today: replace the bodies, keep the exported signatures; you may add exports)
- tests/unit/core/helpers2.ts (helpers for the tests of this track) and tests/unit/core/c2-maat.test.ts, c2-knowledge.test.ts, c2-objectives.test.ts, c2-events.test.ts
- docs/design/notes/core-world.md
NOT YOURS: everything else in src/core. Another engineer is writing the land and town code now. Finished helpers you can use: rng.ts, calendar.ts, state.ts (emptyState, makeBuilding, makeContext), map.ts (createMap), economy.ts (addStock, takeStock, hasGoods, takeGoods, totalFood, foodDays, storeUsed), construction.ts (removeBuilding). pathing.ts (ensureCache, reachOfBuilding, reachOfTile, inReach, reachFactor) is a placeholder today that treats everything as next door; the real one arrives with the same signatures. If you need a fact that another engineer will compute (for example the number of field tiles), compute it yourself from the state.

WHAT TO BUILD
1. maat.ts: updateMaat (the eight parts, the target, drift towards it, temporary modifiers, the festival glow, the strike), productivity(s), addMaatMod per 5.10. Keep the day of the last festival in s.acc.
2. knowledge.ts: updateKnowledge (points; administrative load and capacity kept in s.acc), knows, adminFactor, adminOver, and the research command's check and action per 5.11.
3. objectives.ts: prestigeOf, rankOf, updateObjectives per 5.14: every GoalDef kind for goals and mastery goals, winning and each way of losing, fx 'goal', 'won', 'lost'.
4. events.ts: updateEvents (requests, decision cards one at a time, alerts rebuilt each day with at most six and the most serious first, tutorial steps), logEvent, and the check and action functions for cards, requests and the tutorial per 5.13.

TESTS. Build small states with emptyState, createMap and makeBuilding (push the building into s.buildings, mark its footprint in s.map.bld, set built to 1, and staff and active as the test needs). Cover: every part of the ma'at target with a case that raises it and one that lowers it; drift; modifiers expiring; festival cost, gap and fade; the strike starting only below the threshold and ending; administrative load and capacity; knowledge points with and without schools; research checks (not offered, prerequisite missing, too few points, already known); every GoalDef kind, including 'before' failing after its year; rank thresholds; winning and each way of losing; requests met and missed; cards queueing one at a time; an option that cannot be paid; alert order; tutorial steps advancing.

Finish with the checks named in the rules, then the report.`

const W2 = `${RULES}
YOUR PACKAGE: core, world. Great works, trade and expeditions, the commands and views for the second half of the game, and the common decision cards. Implement sections 5.8 and 5.12, your part of 5.15 and your part of 5.17 of the technical design exactly.

The order package is finished: src/core/maat.ts, knowledge.ts, objectives.ts and events.ts are real, with tests and helpers (tests/unit/core/helpers2.ts). Read their exports first (grep "^export" is enough).

OWN:
- src/core/monuments.ts, trade.ts, commands2.ts, selectors2.ts (placeholders today: replace the bodies, keep the exported signatures; you may add exports)
- src/content/cards.ts (new), src/content/text/core-world.en.ts (new)
- tests/unit/core/c2-monuments.test.ts, c2-trade.test.ts, c2-commands.test.ts, c2-views.test.ts; you may add to tests/unit/core/helpers2.ts
- docs/design/notes/core-world.md (add to it)
You may also fix real faults you find in maat.ts, knowledge.ts, objectives.ts and events.ts; say what you changed.
NOT YOURS: everything else in src/core (another engineer is writing the land and town code now; labour.ts will set s.labour.worksHands and each building's staff and active flag, and calls your worksDemand and workersAway; sim.ts calls your update functions once a day in the order of section 4 and newYearTrade at the new year; commands.ts calls applyWorldCommand for every command it does not handle).

WHAT TO BUILD
1. monuments.ts: worksDemand(s, ctx), updateMonuments(s, ctx) per 5.8: rations for the workers, hauling materials limited by stock and distance, building limited by what has been delivered, stages, completion and its lasting ma'at, hands shared between two works.
2. trade.ts: updateTrade (visits by partners with export orders first, then import orders; expeditions setting out and returning), workersAway, newYearTrade per 5.12.
3. commands2.ts: applyWorldCommand(s, ctx, cmd, checkOnly) for research, order, expedition, festival, card, request and tutorialNext. With checkOnly true it makes no change and returns the same verdict.
4. selectors2.ts: maatView, goalViews, knowledgeView, tradeView, cardView, requestViews, tutorialView per src/core/views.ts.
5. src/content/cards.ts: export const COMMON_CARDS: readonly CardDef[] with 10 to 12 decision cards that can turn up in any mission (use chance, minYear and needsBuilding sensibly). Each is a small, believable situation from Egyptian town life with two or three real choices and visible trade-offs, for example: a boundary dispute after the flood has moved the markers; a trader offers copper for grain; pests in the granary; a request to hold a festival; fishermen report a great run of fish; a sandstorm; a family asks for help rebuilding; tomb robbers are rumoured where no guard keeps watch; a scribe offers to teach; neighbours ask for grain in a lean year. Nothing supernatural, no curses, nothing that states a myth as fact. Effects use only the fields of CardOptionDef.
${TEXT_KEYS}
Your table, src/content/text/core-world.en.ts, covers: disc.* and disc.*.d for every discovery (say plainly what each changes in play), stage.* for every stage in src/content/monuments.ts, maat.*, goal.* (with {n}, {good}, {year} and so on), partner.* and exp.* for the ids in src/content/missions/dev.ts, card.* for your cards, and every line.* and log.* key that maat.ts, knowledge.ts, objectives.ts, events.ts, monuments.ts, trade.ts, commands2.ts and selectors2.ts emit (grep them).

TESTS: great works (hauling limited by stock and by distance, work capped by delivered materials, unpaid rations slow the work and set the flag, stage advance, completion raising lasting ma'at, two works sharing hands); trade (export above the keep level, import limited by deben, by budget, by store room and by the yearly amount; visit timing; expedition checks, workers away and back, poor and full outcomes with fixed seeds); commands in checkOnly mode change nothing (compare JSON of the parts you touch); each view returns sensible values on a small state.

Finish with the checks named in the rules, then the report.`

const X1 = `${RULES}
YOUR PACKAGE: core integration. Five engineers have each finished a part of the simulation core with its own tests. Make the whole core work as one, prove it with whole-game tests, and make it playable at standard difficulty.

OWN: everything under src/core/, tests/unit/core/, src/content/text/, plus src/content/index.ts and src/content/cards.ts, and docs/design/notes/core-integration.md. Read docs/design/notes/*.md first: the engineers left requests and doubts there.
${TUNE}
NOT YOURS: src/render, src/art, src/dev (others are working there), and everything outside src and tests.

DO
1. Whole build clean: npx tsc --noEmit shows no errors under src/core, src/content or tests/unit/core; npx biome check on those folders is clean; npx vitest run tests/unit/core passes. Remove any placeholder that is left. Check the day step in sim.ts against section 4 of the technical design, line by line.
2. src/content/index.ts: CONTENT.cards holds COMMON_CARDS.
3. src/content/text/index.ts: export const TEXT_EN (the tables merged; a test fails on duplicate keys with different text) and export function tr(key: string, args?: Record<string, string | number>): string, which fills {name} placeholders, and returns the key itself when there is no entry.
4. Text coverage test: every GoodId, BuildingId (name and .d), DiscoveryId, NeedId, Why, AlertKind, MaatPart, LabourCategory, BuildCategory, GoalDef kind, monument stage, season, month, rank, terrain, feature and crop stage has English; and every key that turns up in any view, log line, alert or card during the whole-game runs below has English.
5. Whole-game test "town" on the dev mission at standard difficulty: a scripted player grows a village into a town over twelve years using every system: homes, food of three kinds, a granary and a storehouse, water, crafts for the needs of home levels 2 and 3, a shrine, a market, dikes and a canal, a school and two discoveries, a dock with an export and an import order, a festival, an answered card and a met request, and a mastaba built to the end. Assert: no error, no NaN or negative stock, ma'at stays within 0 to 100, people pass 200, the mastaba is finished, homes reach level 3, and no year has more than 20 hunger days. Print a table by year (people, workers, food days at the low point, ma'at, homes by level, flood peak, harvest) and copy it into your notes.
6. The same scripted town on gentle and hard difficulty must not crash; print the same table.
7. A careless player (homes and nothing else) loses people but nothing breaks; a strike can start and end.
8. Determinism with every system in play (two runs, same serialised state); save and load in the middle of the town run, then both copies agree after two more years; speed (average and worst stepDay over the town run, printed; average under 4 ms).
9. Where the scripted town cannot succeed, find out why (a rule misread, a number off, a missing way to learn why something does not work) and fix it in the core or the numbers. A new player must be able to feed a village from the first flood: check the starting stores, the first harvest and the hunger rule with care.

Finish with the checks named in the rules (on all the folders you own), then the report: include the yearly table for standard difficulty in the summary.`

// ------------------------------------------------------------------ renderer
const R1 = `${RULES}
YOUR PACKAGE: the map renderer. Implement section 6 of the technical design behind the contract in src/render/types.ts: export function createRenderer(canvas: HTMLCanvasElement): MapRenderer from src/render/index.ts.

OWN:
- everything under src/render/ except types.ts. EXISTING: camera.ts (about 210 lines), chunks.ts (about 370 lines), surface.ts: read and continue. Still to write: index.ts and the modules for standing things and their sorting, walking figures and boats, lenses, the ghost, effects.
- src/dev/fixture.ts, src/dev/render-page.ts, dev-render.html (repository root; a development page, not part of the shipped app), scripts/dev/shot-render.mjs
- tests/unit/render/*.test.ts
- docs/design/notes/render.md
NOT YOURS: src/art/ (two artists are replacing the placeholder drawings behind src/art/index.ts now; you call the functions exported there and never edit them; their signatures are fixed and the pictures will improve under you), src/core/ (other engineers are writing the simulation; build your own test scene as described below).

WHAT TO BUILD
1. Camera and coordinates: world pixels at zoom 1 with TILE from types.ts; resize(cssWidth, cssHeight, dpr) with the device pixel ratio capped at 2; tileAt, screenOf, panBy, zoomAt (keeps the point under the fingers fixed), centreOn, clamp (never show more than a small margin beyond the map; centre a map smaller than the view).
2. Layers, back to front, as section 6 lists: cached ground chunks (16 by 16 tiles, drawn with drawGround then drawGroundCover into offscreen canvases at the present zoom step; rebuilt only when map.rev or map.cropRev changes or the zoom step changes; rebuild a few chunks per frame and show the old ones meanwhile, so that zooming never stalls); water every frame with drawWater over the visible region; shadows; standing things sorted by the south edge of their footprint (trees from feature Trees; buildings and great works through drawBuilding with a sprite cache keyed by type, level, stage, progress step, construction step, damage, activity and zoom step; walking figures and boats); the lens tint; the ghost; effects.
3. Walking figures and boats are decoration derived from the state and the clock; they never change the state. Cheap and believable: porters on roads between active workplaces and stores, farmers on fields being sown or harvested, haulers and builders round a great work and round building sites, a few boats on the river and at docks; fewer when zoomed far out; none when reducedMotion is set; a fixed cap of about 120.
4. Lenses (options.lens): 'flood' tints every tile a flood of options.lensLevel cubits would cover (use floodReachAt from src/core/flood.ts if it exports it when you get there; otherwise compare map.elev) and marks dry ground clearly; 'fertility' shades soil by map.fert; 'water' shows moisture and where homes can reach water; 'reach' shows ctx.cache.reach[options.lensReach] in bands: within reach, far, out of reach. Lenses must work for colour-blind players: pattern or brightness as well as hue.
5. Ghost: a building's sprite half transparent on its footprint, each footprint tile tinted by check.tiles, with a clear outline; for paint, each tile tinted by ok[]. The selected building gets an outline that reads on any ground. markTile is a pulsing ring.
6. Effects: addEffect(kind, tileX, tileY) on the renderer object (extend the interface in your own index.ts, not in types.ts) for short sparkles, dust puffs and rising marks.
7. Speed: draw only visible chunks and standing things; no allocation per frame in the hot path; measure the frame time on the test scene at a 412 by 915 CSS pixel view with device pixel ratio 2, show it on the page and record it in your notes. Target: under 8 ms a frame in headless Chromium here.
8. src/dev/fixture.ts: export function makeFixture(): { state, ctx }, built with emptyState, createMap, makeBuilding and makeContext from src/core/state.ts and CONTENT from src/content: a valley about 48 by 64 tiles with river, marsh, black land with fields in every crop stage, mounds, low desert, rock with limestone and granite, groves, roads, a finished dike and canal and planned ones, flood water over part of the plain, one of every building type (some at 30% and 70% built, some damaged, homes at levels 1 to 5) and the great works at different progress. Fill ctx.cache.reach.market with a believable field for the reach lens.
9. dev-render.html with src/dev/render-page.ts: the test scene full-window with mouse and touch pan and pinch or wheel zoom, buttons to switch lens, to toggle a building ghost that follows the pointer and to toggle reduced motion, and a frame-time read-out. scripts/dev/shot-render.mjs uses Playwright (import 'playwright'; chromium.launch() needs no options; install nothing), starts  npx vite --port 5179 --strictPort  itself, opens the page at a phone size in portrait (412 by 915) and landscape (915 by 412) with deviceScaleFactor 2, saves PNGs to test-results/render/ for: overview, zoomed in, each lens, ghost allowed and refused; then stops the server. LOOK at the PNGs with the Read tool (at most six a round) and fix what is wrong: sorting, seams between chunks, blur, picking. The placeholder art is crude on purpose: judge layering, sorting, caching and camera, not beauty.
10. Unit tests for the pure parts: camera maths (tileAt undoes screenOf at several zooms), clamping, the choice of visible chunks, sort order.

Finish with the checks named in the rules, then the report.`

// ------------------------------------------------------------------ art
const ART = `
ART DIRECTION (decided; follow it closely). The map is a painted plan seen from above and slightly in front: ground tiles are squares; anything that stands shows its roof and its south (front) face and rises up the screen. The look borrows the conventions of Egyptian wall painting without copying any painting: flat fields of colour, a firm dark-umber outline, a small pigment palette (blue frit, green malachite, yellow and red ochre, carbon black, gypsum white, with the valley's sand and silt), two-tone shading with the light from the upper left, a short soft shadow to the south-east; no gradients, no glow, no photo-realism, nothing cute, no made-up hieroglyphs as decoration. Calm, warm and legible on a phone. Use the palette in src/art/palette.ts (PAL) and the helpers in src/art/brush.ts; add a named colour only when a material truly needs one.
Everything is drawn by code on a 2D canvas context, sized as fractions of the "tile" argument, crisp from tile 14 to tile 96; at tile 32 (the usual phone zoom) every drawing must still read. Drawings are deterministic: the same arguments give the same picture (use vary() for variety, never Math.random).
History matters: mud-brick walls, reed and palm-log roofs, whitewash on better buildings, stone only for temples and great works; no arches, no domes other than small granary silos, no camels, no horses, no wheels, no iron. People appear as in Egyptian painting: in profile, brown skin in several tones, black hair, white linen kilts or dresses.
SEE YOUR WORK. Capture PNGs of your sheet page with Playwright (import 'playwright'; chromium.launch() needs no options; install nothing; start  npx vite  on your port with --strictPort and stop it afterwards), open them with the Read tool (keep each PNG under 1600 pixels on its long side; at most six a round), judge them honestly (is each thing recognisable at tile 32 without its label? are silhouettes distinct? is it handsome? does it sit well beside its neighbours?) and redraw. At least three rounds; more for anything still weak.`

const G1 = `${RULES}
YOUR PACKAGE: ground art. Terrain and shores, the things that lie on the ground (fields and crops, roads, canals, dikes), and water.
${ART}

OWN:
- src/art/ground.ts (EXISTING, about 630 lines, with its helpers ground-shape.ts and ground-tones.ts: read, keep what is good, finish; it has one type error near its end)
- src/art/cover.ts, src/art/water.ts (new), and helper modules named ground-*, cover-* or water-* if you need them
- src/dev/ground-sheet.ts, dev-ground.html (repository root, development only), scripts/dev/shot-ground.mjs (vite port 5181; PNGs to test-results/art-ground/)
- docs/design/notes/art-ground.md
NOT YOURS: src/art/index.ts, palette.ts, brush.ts and src/art/buildings/ (the building artist), src/render/, src/core/. Export exactly the names and signatures below; src/art/index.ts documents the conventions in its header (region functions are called already translated so that tile (rx, ry) is at the origin).
- ground.ts: drawGround(c, map, rx, ry, rw, rh, tile)
- cover.ts: drawGroundCover(c, map, rx, ry, rw, rh, tile, dayOfYear)
- water.ts: drawWater(c, map, rx, ry, rw, rh, tile, timeMs, reducedMotion)

WHAT TO DRAW
1. Ground (static; the renderer caches it in 16 by 16 tile chunks, so it may be detailed, and it must show no seams at chunk edges: take all variety from tile coordinates and blend edges by reading neighbouring tiles, also outside the region).
   - River: a deep blue channel, lighter near the banks, a soft turquoise line of shallows; no square corners where water meets land.
   - Marsh: wet green ground with tufts of reed and papyrus heads.
   - Black land: the heart of the game; it must read at a glance. Rich wet soil is near-black umber; dry or poor soil is paler and greyer (from map.fert and map.wet). Mounds, the higher soil, are a little lighter with a soft rim, so that players can see safe rises.
   - Low desert: warm ochre sand with faint dune and pebble marks. High desert: paler rock with strata lines; a short cliff shadow where rock meets sand. Height shading is gentle and consistent: higher is lighter.
   - Stone outcrops on rock: limestone as pale stepped blocks, granite as rounded pink-red speckled boulders. They mark where a quarry can go: unmistakable.
2. Ground cover (redrawn when crops or features change).
   - A field tile shows furrows even when empty. Grain by stage: Empty (dark furrows; glossy if moist enough to sow, map.wet at least 50, dull if too dry), Sown (seed dots), Growing (green rows that thicken with cropAge), Ripe (gold, heavy heads), Stubble (pale stalk dots). Flax the same with blue flowers when growing and ripe. A player must tell at a glance which fields are ready to sow, growing, ripe or spent.
   - Roads: packed pale earth, joined to neighbouring road tiles, no grid look. Canals: cut banks and a damp bed when dry (open water belongs to the water layer). Dikes: a raised bank with a trodden top, joined along its length; a breached dike (dikeHp 0) shows a gap and spilled earth. Planned dikes and canals (map.plan) are stakes and cord: plainly not built yet.
3. Water (every frame, so cost matters more than detail): flood water over land as translucent blue through which the ground shows faintly, with highlight lines that drift north (the river flows towards the top of the map), softer and lighter at its edges, and the river's own ripples. With reducedMotion the pattern is still. Prefer one cached pattern moved by an offset to per-tile paths.

Sheet page: dev-ground.html with src/dev/ground-sheet.ts builds small hand-made maps with createMap from src/core/map.ts and shows, labelled: each terrain as a 6 by 6 patch at tile 16, 32 and 64; soil at fertility 20, 60, 100 crossed with moisture 0, 50, 100; a river bend with marsh, mounds and a desert edge with cliffs and both outcrops; every crop stage for grain and flax; roads, dikes (sound, breached, planned), canals (dry, planned); flood water over fields at three coverages, in two frames 500 ms apart to check the motion.

Finish with the checks named in the rules, then the report (name the PNGs you judged and what you changed after each round).`

const G2 = `${RULES}
YOUR PACKAGE: living things and icons. Trees, people, boats, and the interface icons for goods and paint tools.
${ART}

The ground artist has finished src/art/ground.ts, cover.ts and water.ts, with a sheet page (dev-ground.html, src/dev/ground-sheet.ts, scripts/dev/shot-ground.mjs). Look at one of their PNGs or run the script once, so that your work sits well on that ground.

OWN:
- src/art/trees.ts, people.ts, boats.ts, icons-goods.ts (new), and helper modules named people-* if you need them
- src/dev/ground-sheet.ts, dev-ground.html, scripts/dev/shot-ground.mjs (add your sections; vite port 5181; PNGs to test-results/art-ground/)
- docs/design/notes/art-ground.md (add to it)
NOT YOURS: src/art/index.ts, palette.ts, brush.ts, src/art/buildings/ (the building artist), ground.ts, cover.ts, water.ts (finished), src/render/, src/core/. Export exactly:
- trees.ts: drawTree(c, tile, variant, timeMs) and treeHeight()
- people.ts: drawPerson(c, kind, facing, phase, tile)
- boats.ts: drawBoat(c, kind, facing, phase, tile)
- icons-goods.ts: drawGoodIcon(c, id: GoodId, px) and drawToolIcon(c, id: 'road' | 'grain-field' | 'flax-field' | 'dike' | 'canal' | 'erase', px)
The conventions (origins, kinds) are in the header of src/art/index.ts.

WHAT TO DRAW
1. Trees: acacia (flat-topped) and date palm, chosen by variant, with a small sway from timeMs.
2. People, about 0.4 tile tall, in profile, walking (phase gives a two-step cycle): farmer (hoe or sickle), porter (a basket on the head or a yoke with two jars), builder (a hod of mud bricks), fisher (a net over the shoulder), scribe (palette and scroll), priest (shaven head, long robe), hauler (leaning on a rope).
3. Boats: a papyrus skiff with upturned ends and a figure poling; a wooden barge with a steering oar, a mat cabin and a cargo of blocks or jars; a gentle bob from phase.
4. Icons inside a px by px square with a small margin, bold enough to read at 24 px: each of the 21 goods in GOOD_IDS (grain: sheaf; fish; vegetables: onions and lettuce; meat: haunch; dates: cluster; rations: loaf and beer jar; reeds: bundle; mudbrick: stacked bricks; wood: logs; limestone: pale block; granite: red block; copper: ingot; pottery: jar; flax: blue-flowered stems; linen: folded cloth; papyrus: roll; tools: chisel and adze; jewellery: broad collar; cedar: long trunk; incense: lumps in a bowl with a wisp of smoke; gold: ring ingots) and each paint tool.

Sheet additions: both trees at tile 32 and 64 on sand and on soil; every kind of person in both facings and both steps at tile 32 and 64; both boats on water; all icons at 24, 32 and 48 px on a pale and on a dark background.

Finish with the checks named in the rules, then the report (name the PNGs you judged and what you changed after each round).`

const BCONTRACT = `THE CONTRACT: drawBuilding(c, sprite, tile, timeMs) is called with the context translated to the top-left corner of the footprint (sprite.w by sprite.h tiles; src/content/buildings.ts gives every footprint). Draw the footprint and whatever rises above it, up the screen, by at most buildingHeight(type, level) tiles above the footprint's north edge. Keep within the footprint's width (a few pixels of overhang for awnings and shadows is fine). The renderer caches the result by type, level, stage, progress (steps of 5%), construction (steps of 25%), damage (hp below 60 or not), activity and zoom, so timeMs is only for small optional movement (smoke, pennants).`

const B1 = `${RULES}
YOUR PACKAGE: building art, part 1. The art module's index and the first 24 of the 42 buildings.
${ART}

OWN:
- src/art/index.ts (my placeholder today: keep every exported name and signature; implement drawBuilding and buildingHeight as a look-up by building type into the group modules, with a plain mud-brick box for any type not yet drawn, so that later packages only add entries; keep drawIcon as it is for now. Move the placeholder ground, cover, water, tree, person and boat drawings into src/art/fallback.ts and re-export them from index.ts; another package switches them to the real modules later.)
- src/art/brush.ts and palette.ts (you may ADD helpers and named colours; never rename or remove: the ground artist imports them)
- src/art/buildings/: EXISTING kit.ts (about 330 lines), parts.ts (about 390), homes.ts (about 190), food.ts (about 230; it has one unused import): read, keep what is good, finish. New: waterworks.ts, materials.ts, crafts.ts, storage.ts
- src/dev/building-sheet.ts, dev-buildings.html (repository root, development only), scripts/dev/shot-buildings.mjs (vite port 5183; PNGs to test-results/art-buildings/)
- docs/design/notes/art-buildings.md
NOT YOURS: src/art/ground*.ts, cover.ts, water.ts, trees.ts, people.ts, boats.ts, icons-goods.ts (the ground artist), src/render/, src/core/, src/content/.

${BCONTRACT}

WHAT TO DRAW. Every type needs a distinct silhouette and one clear sign of what it does, readable at tile 32 with no label. Read src/content/buildings.ts for sizes and purpose.
- house, five levels (sprite.level 1 to 5) on its plot: 1 an oval reed and mud hut with a mat door; 2 a small flat-roofed mud-brick house with a roof awning; 3 a two-storey town house with a roof terrace and whitewash; 4 a courtyard house with a columned porch and a garden tree; 5 a walled estate with a villa, a small granary and a pool. Use sprite.variant for small differences, so that a street does not look stamped.
- food: granary (a court of domed mud silos with a ladder), fishery (drying racks, nets and a skiff on the bank), garden (plots in a grid with green rows and a water channel), pasture (a reed fence with long-horned cattle in two or three hides), dateGrove (young palms that grow tall with sprite.progress 0 to 1), huntersCamp (hide tents, a drying frame, bows), bakery (conical bread moulds, a row of beer jars, an oven with smoke when active).
- water: well (a round well-head with jar and rope), nilometer (steps going down to the water with a marked pillar), shaduf (the counterweighted pole with a bucket and a mud weight).
- materials: reedCutter (bundles of reed and a papyrus skiff), brickyard (rows of bricks drying, a mould, a mud pit), woodcutter (log piles and an axe block), quarry (a stepped cut in the rock with squared blocks and a sledge).
- crafts: potter (a kiln with smoke, jars set out to dry), weaver (a ground loom with white cloth and blue-edged strips on a line), papyrusMaker (strips laid in a lattice, rolls), coppersmith (a furnace with blowpipes, ingots), goldsmith (a bench with a balance and a broad collar on show).
- storage and movement: storehouse (a row of vaulted magazines), market (awnings over stalls with jars and baskets), dock (a quay with mooring posts and a moored barge), ferry (a jetty with a skiff).

Sheet page: dev-buildings.html with src/dev/building-sheet.ts shows, labelled, on sand and on black soil: every building drawn so far at tile 32 and tile 64; the five home levels with three variants each; and a "street" at tile 32, a 14 by 10 patch with a dozen mixed buildings side by side, to judge them together. Build the page so that later packages add rows easily.

Finish with the checks named in the rules, then the report (name the PNGs you judged and what you changed after each round).`

const B2 = `${RULES}
YOUR PACKAGE: building art, part 2. The civic and religious buildings, the looks for building sites, damage and idleness, and the building icons.
${ART}

Part 1 is finished: src/art/index.ts looks buildings up by type in the group modules under src/art/buildings/ (kit.ts and parts.ts hold the shared pieces; homes, food, waterworks, materials, crafts and storage are drawn), with a sheet page (dev-buildings.html, src/dev/building-sheet.ts, scripts/dev/shot-buildings.mjs, vite port 5183). Read kit.ts, parts.ts and one group module before you start, and match their style and scale exactly.

OWN: src/art/index.ts, brush.ts and palette.ts (add only), everything under src/art/buildings/ (new: civic.ts, religion.ts, site.ts; you may improve the existing modules), src/art/icons.ts (new), src/dev/building-sheet.ts, dev-buildings.html, scripts/dev/shot-buildings.mjs, docs/design/notes/art-buildings.md.
NOT YOURS: src/art/ground*.ts, cover.ts, water.ts, trees.ts, people.ts, boats.ts, icons-goods.ts (the ground artist), src/render/, src/core/, src/content/.

${BCONTRACT}

WHAT TO DRAW
- civic: townCentre (the headman's house with a tall flag mast and a court with a shade tree), scribes (a columned office with scroll jars), school (a shaded court with seated pupils), court (a canopy with a bench for the elders), physician (a house with herb beds and jars), guardPost (a small watch-tower with a shield), expeditionOffice (a flag, packs and jars stacked, a donkey).
- religion and burial: shrine (a small chapel with two flag poles and pennants), temple (a pylon gateway with flag poles, an open court and a columned hall), cemetery (rows of small brick tombs and stelae on the desert).
- site.ts, applied to every ordinary building by drawBuilding: the building-site look when sprite.built is below 1 (a staked plot, stacked bricks, a part-raised wall whose height follows built); the damaged look when sprite.hp is below 60 (cracks, a slumped corner, flood mud at the base); the idle look when sprite.active is false (no smoke, door shut).
- buildingHeight(type, level): the true rise of every drawing in tiles (most under 1 tile, tall ones up to about 1.6).
- drawIcon(c, id, px) in index.ts: for a BuildingId, the building small and centred as its picture on the build bar (homes at level 2, great works finished); for a GoodId or a paint tool, call drawGoodIcon or drawToolIcon from './icons-goods' if that file exists when you get there (the ground artist is writing it), otherwise keep a plain fallback in icons.ts and say so in your report.

Sheet additions: the new buildings at tile 32 and 64 on sand and on soil; building sites at 25%, 50%, 75%; damaged and idle versions of six typical buildings; all building icons at 32 and 48 px; the street scene with the new buildings in it.

Finish with the checks named in the rules, then the report (name the PNGs you judged and what you changed after each round).`

const B3 = `${RULES}
YOUR PACKAGE: building art, part 3. The eight great works, which the player watches rise stage by stage.
${ART}

Parts 1 and 2 are finished: every ordinary building is drawn under src/art/buildings/ (kit.ts and parts.ts hold the shared pieces), src/art/index.ts looks them up by type, and there is a sheet page (dev-buildings.html, src/dev/building-sheet.ts, scripts/dev/shot-buildings.mjs, vite port 5183). Read kit.ts, parts.ts and one group module first, and match their style and scale exactly.

OWN: src/art/buildings/works.ts (new; split into works-*.ts modules if it grows long), src/art/index.ts (add the great works to the look-up, to buildingHeight and to drawIcon), brush.ts and palette.ts (add only), src/dev/building-sheet.ts, dev-buildings.html, scripts/dev/shot-buildings.mjs, docs/design/notes/art-buildings.md.
NOT YOURS: everything else.

${BCONTRACT}

WHAT TO DRAW. Read src/content/monuments.ts for each work's footprint and stages. Draw from sprite.stage and sprite.progress (0 to 1 over the whole work), so that the player sees it rise through every stage; between stages there are ramps, scaffolds, stacked blocks and sledges. At progress 1 each must look finished and grand, the proudest thing on the map.
- mastaba: a pit, then a bench-shaped brick tomb with a niched face.
- whiteWalls: a great white niched enclosure wall growing in length and height, then its gate.
- stepPyramid: a levelled court, then one, four and six steps, then a pale casing and an enclosure wall.
- pyramid: a levelled square, a causeway, courses rising with a ramp alongside, white casing from the top down, a gilded capstone at the end.
- sunTemple: a platform, a court, a squat broad obelisk on a base, an altar.
- greatTemple: foundations, a sanctuary, a columned hall, a pylon, then colour and flag poles.
- rockTomb: a cut in the cliff, a doorway, then a painted lintel and a forecourt.
- obelisks: two bases, two shafts lying on sledges, raised, then gilded tips.
Great works may rise well above their footprint: set buildingHeight to the true rise.

Sheet additions: each great work at progress 0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9 and 1 at tile 32, and finished at tile 64; the finished works beside ordinary buildings for scale.

Finish with the checks named in the rules, then the report (name the PNGs you judged and what you changed after each round).`

const X2 = `${RULES}
YOUR PACKAGE: the whole picture. The renderer, the ground art and the building art were made by different people. Put them together, look at the result as a player would on a phone, and make it one handsome, readable picture.

OWN: everything under src/art/, src/render/ (except types.ts), src/dev/, the dev-*.html pages, scripts/dev/, docs/media/ and docs/design/notes/art-direction.md. Read docs/design/notes/art-*.md and render.md first.
NOT YOURS: src/core, src/content, and everything outside these folders.

DO
1. src/art/index.ts re-exports the real drawGround, drawGroundCover, drawWater, drawTree, treeHeight, drawPerson and drawBoat, and drawIcon uses the real good and tool icons; delete src/art/fallback.ts when nothing needs it.
2. Run scripts/dev/shot-render.mjs (the renderer's test scene: a whole valley with one of everything) and LOOK at the phone-size PNGs with the Read tool (at most six a round). Then fix, in the art or the renderer, whatever is wrong. Check in particular: scale (do people, trees, homes and great works agree in size?); outline weight and palette (one hand, one key); ground against buildings (do buildings sit on the ground, with consistent shadows, or float?); the black land, the river and the flood (do they read at once? can a player tell wet from dry, fertile from poor, ripe from growing?); sorting and overlap of tall things; seams at chunk edges; readability at the far zoom (tile about 14) and the near zoom (tile about 96); the lenses and the ghost over the real art; motion (water drift, figures) and the still picture with reduced motion.
3. Make the test scene a proper showcase and take final pictures for the project page into docs/media/ (PNG, at most 1200 pixels on the long side, each under 600 KB): the valley in portrait and in landscape, a close view of a town street, the fields in three seasons side by side, a great work half built and finished, the flood lens.
4. Speed: frame time on the test scene at 412 by 915 CSS pixels and device pixel ratio 2, real art, moving figures on; under 8 ms a frame on average here. Find and remove waste (repeated path building, shadows drawn per frame that could be cached, sprite cache misses).
5. Leave the unit tests under tests/unit/render passing and the code clean under tsc and biome for the folders you own.
At least three rounds of look and improve. Be a demanding art director: the picture is what a player judges the game by.

Finish with the checks named in the rules, then the report: name the pictures in docs/media and say plainly what is still weak.`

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

let openK
let openW
const afterK1 = new Promise(res => { openK = res })
const afterW1 = new Promise(res => { openW = res })

const trackK = (async () => {
  const r = await run('core land (K1)', 'Core', K1)
  openK()
  if (!r.ok) return false
  return chain([['core town (K2)', 'Core', K2], ['core play (K3)', 'Core', K3]])
})()

const trackW = (async () => {
  const r = await run('core order (W1)', 'Core', W1)
  openW()
  if (!r.ok) return false
  return chain([['core world (W2)', 'Core', W2]])
})()

const trackR = chain([['map renderer (R1)', 'Renderer', R1]])

// The art starts one step after the core, so that the core has first call on the session's budget.
const trackG = afterK1.then(() => chain([['ground art (G1)', 'Art', G1], ['living things and icons (G2)', 'Art', G2]]))
const trackB = afterW1.then(() => chain([['buildings 1 (B1)', 'Art', B1], ['buildings 2 (B2)', 'Art', B2], ['great works (B3)', 'Art', B3]]))

const core = Promise.all([trackK, trackW]).then(ok =>
  ok[0] && ok[1] ? run('core integration (X1)', 'Integration', X1).then(r => r.ok) : false)

const picture = Promise.all([trackR, trackG, trackB]).then(ok =>
  ok[0] && ok[1] && ok[2] ? run('the whole picture (X2)', 'Integration', X2).then(r => r.ok) : false)

const final = await Promise.all([core, picture])
return { coreDone: final[0], pictureDone: final[1], packages: done }
