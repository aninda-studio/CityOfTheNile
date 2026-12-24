export const meta = {
  name: 'nile-ground-4b',
  description: 'The look of the redrawn land: make the river bank read as high dry ground in every season, then have a second pair of eyes judge it and fix what it finds',
  phases: [
    { title: 'Paint', detail: 'the ground art for the new land, the development fixture and the screenshot script' },
    { title: 'Judge', detail: 'a critic with fresh eyes looks at new pictures' },
    { title: 'Fix', detail: 'the critic\'s findings are put right' },
  ],
}

const REPO = '/home/user/CityOfTheNile'

const BASE = `
CONTEXT: "Civilization of the Nile" is an original open-source city-building game about ancient Egypt for Android phones (TypeScript, a 2D canvas map drawn by code with no image files, a Preact interface). Repository: ${REPO}. The land of the game was redrawn on 24 December 2026 to match the real Nile valley (docs/design/02-technical-design.md, section 5.2; docs/design/notes/core-land.md, its newest section): beside the river runs the river bank, the highest ground of the plain (a level crest of 17.5 to 18.5 cubits, two to six tiles wide, then two tiles sloping down); behind it lies the basin, wide low fields sloping gently down to about 10 cubits at the desert's foot; back marsh lies in patches at the desert's foot; old flood channels (reedy low ground) cut through the bank and cross the basin; rises (19 to 21 cubits) stand like islands in the basin; then low desert and rock. The town stands on the bank; the fields are in the basin. The player must be able to SEE this: it is the first decision of every game. The engineer who redrew the land reported: "The bank cannot be told from the basin by its own colour. It shows only while the basin is damp and the bank dry; once the basin has dried both get the same pale soil tone. The rises in the basin still show as square patches."

The art direction is in docs/design/notes/art-direction.md and art-ground.md (an Egyptian wall-painting look: flat warm colours, clear shapes, a limited palette in src/art/palette.ts). The ground is drawn by src/art/ground.ts, ground-shape.ts, ground-tones.ts and the cover files, into cached chunks by src/render/chunks.ts. Other engineers are working in src/core, src/bots, src/content and src/ui at the same time: do not touch those.

RULES: TypeScript strict; every source file starts with // SPDX-License-Identifier: GPL-3.0-or-later ; no new dependencies, no image files, no copied art; drawing stays deterministic (the same map gives the same picture) and cheap (chunks are drawn once and cached: no per-frame cost may be added); UK English in comments. Use only the port named below for a development server, stop only the server you started (by its process id), and if  npx vite --port <yours> --strictPort  refuses because another server is running, add --bypass-lock. Do not run git commands that change anything. Be economical with output (head, tail, grep). Before you finish: npx biome check --write on your files; npx tsc --noEmit shows no errors in your files; npx vitest run src/art tests/unit/render passes.
`

const REPORT = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string', description: 'what now shows on screen, in 80-200 words' },
    pictures: { type: 'array', items: { type: 'string' }, description: 'paths of the pictures that best show the result' },
    checks: { type: 'string' },
    known_issues: { type: 'array', items: { type: 'string' } },
  },
  required: ['files', 'summary', 'pictures', 'checks', 'known_issues'],
}

const VERDICT = {
  type: 'object',
  properties: {
    reads_as_valley: { type: 'boolean', description: 'true only if a newcomer could point to the high dry ground and the low fields in every season shown' },
    summary: { type: 'string' },
    defects: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['major', 'minor'] },
          picture: { type: 'string' },
          what: { type: 'string', description: 'what is wrong, where in the picture' },
          fix: { type: 'string' },
        },
        required: ['severity', 'picture', 'what', 'fix'],
      },
    },
  },
  required: ['reads_as_valley', 'summary', 'defects'],
}

const PAINT = `${BASE}
YOUR PACKAGE: the look of the new land. Development server port: 5211.

OWN: src/art/ground.ts, ground-shape.ts, ground-tones.ts, cover.ts, cover-fields.ts, cover-lines.ts and the tests beside them; src/art/icons-goods.ts (the copper icon only); src/render/chunks.ts (only if the ground needs something more from the map to be drawn right); src/dev/fixture.ts, src/dev/ground-sheet.ts, src/dev/render-page.ts, dev-ground.html, dev-render.html; scripts/dev/shot-render.mjs; docs/design/notes/art-ground.md (add a dated section; do not rewrite what is there). Nothing else.

DO
1. See it first. Bring scripts/dev/shot-render.mjs up to date: take the port from an argument (default 5211), draw a GENERATED valley (generateMap from src/core with the development mission's parameters, and one wide valley with plains of 22 and 16) as well as the fixture, in three states (the flood standing at 15 cubits; the growing season with the basin damp and fields green; the dry season with the basin dried out), whole and close up on the edge between bank and basin, and with the flood lens at 13 and at 16; remove the old 'lens-fertility' shot. Rebuild src/dev/fixture.ts on the generator, so that the development pages show the real land. PNGs go to test-results/render/. Look at the pictures with the Read tool (at most six a round).
2. The bank. Give the river bank's crest and slope a look of their own that holds in every season, from the tile's height and its neighbours (there is no new kind of terrain): warmer, paler, drier earth on the crest, with sparse tufts or a few stones; a soft shaded edge on the land side where it drops to the basin, so the eye reads a step down; the basin as the black land of Egypt: dark silt, darkest when damp, drier and cracked in the dry season but still clearly darker than the bank. The rises in the basin belong to the same family as the bank and must not show as square patches: round their edges into the fields. Keep to the palette (add at most two tones if you must, and say why).
3. Channels and back marsh. An old flood channel should read as a natural reedy watercourse winding to the back marsh, wet when the river is up, a damp green line when it is down; the back marsh as reed beds at the desert's foot.
4. The copper icon (src/art/icons-goods.ts) shows an oxhide ingot, a shape known only from a shipwreck of the late fourteenth century BC: draw a plain rough lump or short bar of copper instead.
5. Look again, at least three rounds in all: could someone who has never seen the game point to the high dry ground and to the low fields, in each of the three states, whole and close up? Do the bank, the basin, the rises, the channels and the marsh sit together as one painted landscape, with no seams between chunks, no grid showing, no banding? Fix and look again.
6. Notes: a dated section in art-ground.md: how height now decides the look, the tones used, what the pictures show, what is still weak.

Your final answer is the structured report (name the six best pictures).`

const judgePrompt = (r) => `${BASE}
YOU ARE A CRITIC with fresh eyes. An artist has just repainted the ground of the redrawn land and reports: ${JSON.stringify(r && r.summary)}. Change no file. Development server port: 5212.

Take your own pictures: read scripts/dev/shot-render.mjs and run it on port 5212 (node scripts/dev/shot-render.mjs 5212, or as the script documents), then look at its PNGs in test-results/render/ with the Read tool: the generated valleys in the three states (flood standing, growing season, dry season), whole and close up, and the flood lens pictures. Look at each as three people would: someone who has never seen the game (can they point to the high dry ground beside the river and to the low fields behind it, in every state?); a painter (do bank, basin, rises, channels, marsh, desert and river sit together as one landscape in the wall-painting manner of docs/design/notes/art-direction.md? any seam between chunks, grid, banding, muddy or clashing colour, patch with hard square edges?); and a player on a small phone (at the size the map is seen in play, about 30 to 60 pixels a tile, are the differences still visible? do fields, roads and buildings still stand out against the new ground?). Also time the drawing: if the development page or the tests report the cost of drawing a chunk, compare it with the figure in docs/design/notes/render.md or art-ground.md and say if it has grown by more than a quarter.

Return your verdict: reads_as_valley is true only if the newcomer's test passes in every state; list each defect with the picture it shows in, where, and the smallest fix. Do not list matters of taste.`

const fixPrompt = (r, v) => `${BASE}
YOUR PACKAGE: put right what a critic found in the new ground art. Development server port: 5213. You own the same files as the artist: src/art/ground.ts, ground-shape.ts, ground-tones.ts, cover.ts, cover-fields.ts, cover-lines.ts and their tests; src/render/chunks.ts (only if needed); src/dev/fixture.ts, ground-sheet.ts, render-page.ts; scripts/dev/shot-render.mjs; docs/design/notes/art-ground.md (add to the newest section).

The critic's verdict: ${JSON.stringify(v, null, 1)}

For each defect: see it in a fresh picture (node scripts/dev/shot-render.mjs 5213; look with the Read tool, at most six a round), fix it, and look again. Majors first. If a defect is not there, say so. Do not start anything new. Finish with the checks in the rules and the structured report.`

phase('Paint')
const painted = await agent(PAINT, { label: 'the ground repainted', phase: 'Paint', schema: REPORT, effort: 'high' }).then(r => r, () => null)
if (!painted) return { painted: null, note: 'the artist did not finish' }

phase('Judge')
const verdict = await agent(judgePrompt(painted), { label: 'the critic', phase: 'Judge', schema: VERDICT, effort: 'high' }).then(r => r, () => null)

let fixed = null
if (verdict && verdict.defects.length && (!verdict.reads_as_valley || verdict.defects.some(d => d.severity === 'major'))) {
  phase('Fix')
  fixed = await agent(fixPrompt(painted, verdict), { label: 'the ground put right', phase: 'Fix', schema: REPORT, effort: 'high' }).then(r => r, () => null)
} else {
  log(verdict ? 'the critic found nothing that must be fixed' : 'the critic did not finish')
}
return { painted, verdict, fixed }
