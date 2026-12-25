// SPDX-License-Identifier: GPL-3.0-or-later
//
// The small figures that walk the map: farmer, porter, builder, fisher, scribe, priest and hauler.
// They are drawn as Egyptian painters drew people: in profile, brown-skinned, black-haired, in white
// linen: men in a kilt, women in a long dress with the hair to the shoulder. Farmers and porters are
// men or women; the gangs at the great works are men, as the research has them. A figure is about a third of a tile tall, so each kind is told apart by its outline and by what it
// carries rather than by detail: a hoe swung up and down, a basket on the head, bricks on the shoulder,
// a net hung from a pole, a long kilt and a papyrus roll, a shaven head and a robe, a body leaning on a
// rope.
//
// The origin is the feet. `phase` 0..1 is the walk: its first half is one step (full stride), its
// second half the other (legs passing, the body a little higher). The renderer casts the shadow.
import type { Ctx2D } from './brush';
import type { PersonKind } from './index';
import { PAL } from './palette';
import { arm, type Build, body, figureEdge, joint, poise } from './people-body';
import { bend, dab, leaf, line, oval, paint, quad, tick, WARE } from './people-sketch';

/**
 * A figure's height in tiles. The people the building art stands in yards are about 0.32 tile tall;
 * the walkers are a little taller so that they still read at the far zoom, but not so much taller
 * that they look like giants beside the doors.
 */
export const PERSON_HEIGHT = 0.36;
/** Below this tile size cords, weaves and joints are left out: they would only be noise. */
const FINE_TILE = 28;

const KILT = { stride: 0.15, trail: 0, hem: 0.3, robe: false, hair: true } as const;

/** A woman's build: a narrow dress to the ankles, so a shorter step. */
const DRESS = { stride: 0.1, trail: 0, hem: 0.1, robe: false, hair: true, dress: true } as const;
const GLEANER: Build = { ...DRESS, lean: 0.62 };
const BEARER: Build = { ...DRESS, lean: 0.03 };

/** Looks from this one on are women, for the kinds that have them (farmers and porters). */
export const WOMAN_LOOK = 4;

const BUILDS: Record<PersonKind, Build> = {
  farmer: { ...KILT, lean: 0.34 },
  porter: { ...KILT, lean: 0.04 },
  builder: { ...KILT, lean: 0.2, hem: 0.33 },
  fisher: { ...KILT, lean: 0.12, hem: 0.36 },
  scribe: { ...KILT, lean: 0.03, stride: 0.11, hem: 0.15 },
  priest: { lean: 0.02, stride: 0.09, trail: 0, hem: 0.07, robe: true, hair: false },
  hauler: { ...KILT, lean: 0.78, stride: 0.2, trail: 0.16, hem: 0.34 },
};

/** Each kind starts from its own skin tone, so that a street shows several. */
const TONE: Record<PersonKind, number> = {
  farmer: 1,
  porter: 0,
  builder: 3,
  fisher: 2,
  scribe: 2,
  priest: 0,
  hauler: 1,
};

type Step = 0 | 1;
/** Draws one kind: `fine` is false when the figure is too small for cords, weaves and joints. */
type Draw = (c: Ctx2D, step: Step, look: number, skin: string, edge: number, fine: boolean) => void;

// ---------------------------------------------------------------- farmer

/** A hoe of two timbers lashed in an A, swung up on one step and brought down on the next. */
function hoe(step: Step): void {
  const { sx, sy } = joint;
  if (step === 0) {
    line(sx + 0.06, sy - 0.16, sx + 0.38, sy + 0.3, 0.045, PAL.wood);
    line(sx + 0.38, sy + 0.3, sx + 0.54, sy + 0.08, 0.08, PAL.woodDark);
  } else {
    line(sx + 0.02, sy - 0.02, sx + 0.34, 0.2, 0.045, PAL.wood);
    line(sx + 0.34, 0.2, sx + 0.18, 0.02, 0.08, PAL.woodDark);
  }
}

/** The cut stalks held under the arm. */
function sheaf(): void {
  const { sx, sy } = joint;
  quad(sx - 0.1, sy - 0.26, sx - 0.01, sy - 0.2, sx - 0.2, sy + 0.22, sx - 0.38, sy + 0.08, PAL.grainRipe);
}

/**
 * A woman in the fields, bent over with a basket on her arm: at harvest she gleans the fallen ears, at
 * sowing she puts in the seed. (A New Kingdom tomb picture, that of Sennedjem at Thebes, shows a man
 * and his wife sowing and reaping together.)
 */
const gleaner: Draw = (c, step, _look, skin, edge, fine) => {
  poise(GLEANER, step, 0, step === 0 ? 0.2 : 0);
  body(GLEANER, step, skin);
  paint(c, edge);
  const { sx, sy } = joint;
  // The basket hangs from the crook of the near arm, with the ears she has gathered in it.
  oval(sx - 0.1, sy - 0.27, 0.12, 0.06, PAL.grainRipe);
  quad(sx - 0.24, sy - 0.27, sx + 0.04, sy - 0.27, sx, sy - 0.42, sx - 0.2, sy - 0.42, PAL.thatch);
  if (fine) tick(sx - 0.21, sy - 0.34, sx + 0.01, sy - 0.34, 0.022, PAL.thatchDark);
  arm(sx - 0.06, sy - 0.25, skin);
  // The other hand goes down to the ground on one step and brings the ears up on the next.
  const hx = sx + (step === 0 ? 0.13 : 0.14);
  const hy = step === 0 ? 0.13 : sy - 0.2;
  line(hx - 0.02, hy, hx + 0.09, hy + (step === 0 ? -0.07 : 0.08), 0.045, PAL.grainRipe);
  arm(hx, hy, skin);
  paint(c, edge);
};

const farmer: Draw = (c, step, look, skin, edge, fine) => {
  if (look % (2 * WOMAN_LOOK) >= WOMAN_LOOK) return gleaner(c, step, look, skin, edge, fine);
  const reaping = look % 2 === 1;
  poise(BUILDS.farmer, step, 0, !reaping && step === 1 ? 0.22 : 0);
  if (!reaping) {
    body(BUILDS.farmer, step, skin);
    arm(joint.sx + (step === 0 ? 0.2 : 0.16), joint.sy + (step === 0 ? 0.04 : -0.2), skin);
    paint(c, edge);
    hoe(step);
    paint(c, edge);
    return;
  }
  sheaf();
  paint(c, edge);
  body(BUILDS.farmer, step, skin);
  const hx = joint.sx + (step === 0 ? 0.26 : 0.16);
  const hy = joint.sy - (step === 0 ? 0.2 : 0.3);
  arm(hx, hy, skin);
  paint(c, edge);
  // A short curved sickle in the leading hand, swung forward and drawn back.
  bend(hx - 0.02, hy - 0.03, hx + 0.17, hy - 0.02, hx + 0.13, hy + 0.17, 0.045, PAL.woodDark);
  paint(c, edge);
};

// ---------------------------------------------------------------- porter

/** A reed basket of grain balanced on the head, one hand up to steady it. */
function basket(fine: boolean): void {
  const { hx, top } = joint;
  oval(hx, top + 0.18, 0.17, 0.09, PAL.grainRipe);
  quad(hx - 0.11, top - 0.02, hx + 0.11, top - 0.02, hx + 0.2, top + 0.19, hx - 0.2, top + 0.19, PAL.thatch);
  if (fine) tick(hx - 0.14, top + 0.09, hx + 0.14, top + 0.09, 0.025, PAL.thatchDark);
}

/** A yoke across the shoulder with a jar slung from each end; the jars swing with the step. */
function yoke(step: Step): void {
  const { sx, sy } = joint;
  const swing = step === 0 ? 0.03 : -0.02;
  for (const side of [-1, 1]) {
    const ex = sx + side * 0.42;
    const jx = ex + swing * side;
    tick(ex, sy + 0.02, jx, sy - 0.16, 0.028, PAL.ink);
    oval(jx, sy - 0.26, 0.09, 0.12, WARE.clay);
    dab(jx, sy - 0.15, 0.05, 0.02, PAL.ink);
  }
  bend(sx - 0.44, sy + 0.01, sx, sy + 0.11, sx + 0.44, sy + 0.01, 0.045, PAL.wood);
}

/** A round water jar on the head, on a ring of twisted cloth, one hand up to steady it. */
function waterJar(fine: boolean): void {
  const { hx, top } = joint;
  oval(hx, top + 0.13, 0.14, 0.13, WARE.clay);
  quad(
    hx - 0.055,
    top + 0.24,
    hx + 0.055,
    top + 0.24,
    hx + 0.075,
    top + 0.3,
    hx - 0.075,
    top + 0.3,
    WARE.clay,
  );
  if (fine) dab(hx, top + 0.29, 0.05, 0.016, PAL.ink);
}

/** A woman with her load on her head: a basket, or a jar of water. */
const bearer: Draw = (c, step, look, skin, edge, fine) => {
  poise(BEARER, step);
  body(BEARER, step, skin);
  arm(joint.sx + (step === 0 ? -0.1 : 0.02), joint.sy - 0.3, skin);
  arm(joint.hx + 0.14, joint.top + 0.05, skin);
  paint(c, edge);
  if (look % 2 === 1) waterJar(fine);
  else basket(fine);
  paint(c, edge);
};

const porter: Draw = (c, step, look, skin, edge, fine) => {
  if (look % (2 * WOMAN_LOOK) >= WOMAN_LOOK) return bearer(c, step, look, skin, edge, fine);
  poise(BUILDS.porter, step);
  body(BUILDS.porter, step, skin);
  arm(joint.sx + (step === 0 ? -0.12 : 0.02), joint.sy - 0.3, skin);
  if (look % 2 === 1) {
    arm(joint.sx + 0.17, joint.sy + 0.03, skin);
    paint(c, edge);
    yoke(step);
  } else {
    arm(joint.hx + 0.15, joint.top + 0.05, skin);
    paint(c, edge);
    basket(fine);
  }
  paint(c, edge);
};

// ---------------------------------------------------------------- builder

/** A board carried on the shoulder behind the head, stacked with three mud bricks. */
function hod(fine: boolean): void {
  const { sx, sy } = joint;
  const y = sy + 0.09;
  line(sx - 0.44, y + 0.02, sx - 0.04, y - 0.01, 0.04, PAL.wood);
  quad(sx - 0.44, y + 0.05, sx - 0.07, y + 0.03, sx - 0.07, y + 0.15, sx - 0.44, y + 0.17, PAL.mudbrick);
  quad(sx - 0.36, y + 0.17, sx - 0.15, y + 0.16, sx - 0.15, y + 0.27, sx - 0.36, y + 0.28, PAL.mudbrickLight);
  if (!fine) return;
  tick(sx - 0.255, y + 0.05, sx - 0.255, y + 0.15, 0.022, PAL.ink);
  tick(sx - 0.44, y + 0.165, sx - 0.07, y + 0.15, 0.022, PAL.ink);
}

const builder: Draw = (c, step, _look, skin, edge, fine) => {
  poise(BUILDS.builder, step);
  body(BUILDS.builder, step, skin);
  arm(joint.sx + (step === 0 ? 0.13 : 0.05), joint.sy - 0.29, skin);
  arm(joint.sx - 0.14, joint.sy + 0.07, skin);
  paint(c, edge);
  hod(fine);
  paint(c, edge);
};

// ---------------------------------------------------------------- fisher

const NET = '#cdbf93';

/** A pole over the shoulder with the net hung from its end, the catch still in it. */
function net(step: Step, fine: boolean): void {
  const { sx, sy } = joint;
  const px = sx - 0.36;
  const py = sy + 0.17;
  const bx = px - (step === 0 ? 0.0 : 0.04);
  // The net hangs as a bag, narrow at the knot and heavy at the foot.
  leaf(px, py, bx + 0.3, py - 0.5, bx, py - 0.52, bx - 0.3, py - 0.5, NET);
  dab(bx - 0.035, py - 0.36, 0.04, 0.085, PAL.shallows, 0.25);
  dab(bx + 0.055, py - 0.4, 0.035, 0.07, PAL.riverLight, -0.3);
  if (fine) {
    tick(bx - 0.1, py - 0.3, bx + 0.08, py - 0.47, 0.018, PAL.inkSoft);
    tick(bx + 0.1, py - 0.3, bx - 0.08, py - 0.47, 0.018, PAL.inkSoft);
  }
  line(px, py, sx + 0.18, sy - 0.1, 0.04, PAL.wood);
}

const fisher: Draw = (c, step, _look, skin, edge, fine) => {
  poise(BUILDS.fisher, step);
  net(step, fine);
  paint(c, edge);
  body(BUILDS.fisher, step, skin);
  arm(joint.sx + (step === 0 ? -0.1 : 0.03), joint.sy - 0.3, skin);
  arm(joint.sx + 0.18, joint.sy - 0.1, skin);
  paint(c, edge);
};

// ---------------------------------------------------------------- scribe

const PAPYRUS = '#eadfb4';

/** The scribe's kit slung behind the shoulder: a wooden palette with a cake of black and one of red. */
function palette(fine: boolean): void {
  const { sx, sy } = joint;
  tick(sx - 0.02, sy + 0.02, sx - 0.15, sy - 0.12, 0.025, PAL.ink);
  quad(sx - 0.23, sy - 0.1, sx - 0.1, sy - 0.13, sx - 0.13, sy - 0.42, sx - 0.26, sy - 0.39, PAL.wood);
  if (!fine) return;
  dab(sx - 0.175, sy - 0.2, 0.03, 0.03, PAL.black);
  dab(sx - 0.19, sy - 0.31, 0.03, 0.03, PAL.red);
}

const scribe: Draw = (c, step, _look, skin, edge, fine) => {
  poise(BUILDS.scribe, step);
  palette(fine);
  paint(c, edge);
  body(BUILDS.scribe, step, skin);
  const hx = joint.sx + 0.18;
  const hy = joint.sy - (step === 0 ? 0.16 : 0.19);
  arm(hx, hy, skin);
  paint(c, edge);
  // A papyrus roll carried upright in the leading hand.
  line(hx - 0.01, hy - 0.08, hx + 0.05, hy + 0.17, 0.085, PAPYRUS);
  paint(c, edge);
};

// ---------------------------------------------------------------- priest

const priest: Draw = (c, step, _look, skin, edge) => {
  poise(BUILDS.priest, step);
  body(BUILDS.priest, step, skin);
  const { sx, sy } = joint;
  // A sash of yellow cloth from the shoulder across the robe, as priests wore a leopard's skin.
  tick(sx + 0.06, sy - 0.02, sx - 0.07, sy - 0.3, 0.05, PAL.yellow);
  const hx = sx + 0.2;
  const hy = sy - (step === 0 ? 0.1 : 0.13);
  arm(hx, hy, skin);
  paint(c, edge);
  // A small bowl for incense held out in front.
  oval(hx + 0.03, hy + 0.05, 0.07, 0.05, PAL.gold);
  paint(c, edge);
};

// ---------------------------------------------------------------- hauler

/** How far behind the feet the rope reaches towards its load, in figure heights. */
const ROPE_REACH = 0.95;

const hauler: Draw = (c, step, _look, skin, edge) => {
  poise(BUILDS.hauler, step);
  body(BUILDS.hauler, step, skin);
  const { sx, sy } = joint;
  paint(c, edge);
  // The rope runs from both hands over the shoulder and back, taut, to the load.
  line(sx + 0.12, sy - 0.07, sx - 0.02, sy + 0.05, 0.045, PAL.thatch);
  line(sx - 0.02, sy + 0.05, -ROPE_REACH, 0.2, 0.045, PAL.thatch);
  paint(c, edge);
  arm(sx + 0.13, sy - 0.08, skin);
  paint(c, edge);
};

// ---------------------------------------------------------------- the contract

const KINDS: Record<PersonKind, Draw> = { farmer, porter, builder, fisher, scribe, priest, hauler };

/**
 * A small figure; origin at the feet. `phase` 0..1 is the walk cycle; `facing` -1 left, 1 right.
 *
 * `look` gives variety between figures of one kind without changing what they are: it turns through
 * the skin tones, and an odd look gives the farmer a sickle instead of a hoe and the porter a yoke
 * with two jars instead of a basket. Of each eight looks the last four (`WOMAN_LOOK` on) are women
 * among farmers and porters: a gleaner, and a bearer with a basket or a water jar on her head. The
 * other kinds have no women's figures and only change their skin tone. It must stay the same for one figure from frame to frame.
 */
export function drawPerson(
  c: Ctx2D,
  kind: PersonKind,
  facing: -1 | 1,
  phase: number,
  tile: number,
  look = 0,
): void {
  const size = tile * PERSON_HEIGHT;
  const step: Step = phase - Math.floor(phase) < 0.5 ? 0 : 1;
  const tones = PAL.skin;
  const variety = Math.abs(Math.trunc(look));
  const skin = tones[(TONE[kind] + variety) % tones.length] ?? tones[0];
  c.save();
  c.scale(facing * size, -size);
  KINDS[kind](c, step, variety, skin, figureEdge(tile) / size, tile >= FINE_TILE);
  c.restore();
}
