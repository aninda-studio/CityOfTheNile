// SPDX-License-Identifier: GPL-3.0-or-later
//
// The pictures of the buildings say where somebody works, and in one word at what: `scoop`, `hammer`, `carry`. Here
// each of these words becomes a movement that people have (art/blender/live/craft.py, field.py, house.py), with the
// tool it is done with; and a load becomes something that is taken somewhere. How each was done in its age:
// docs/research/life/work-steps.md and docs/research/visual/people-animals.md, part 2.
import type { BuildingId } from '../core/types';

/** What somebody does at a place. */
export interface Hand {
  /** The movement on the spot; for whoever carries, the one with which the load is taken up and set down. */
  readonly act: string;
  /** What is held in the hands for it; empty for the bare hand. */
  readonly tool: string;
  /** What is carried there, and how it is borne (`sack`, `shoulder`); empty for whoever carries nothing. */
  readonly load: string;
  readonly bears: string;
  /** Goes to and fro: with loads, or only to see how things are. */
  readonly walks: boolean;
}

const does = (act: string, tool = ''): Hand => ({ act, tool, load: '', bears: '', walks: false });
const takes = (load: string, bears: string): Hand => ({ act: 'lift', tool: '', load, bears, walks: true });
const WALKS: Hand = { ...does('stand'), walks: true };

const CHISEL = does('chisel', 'chisel');
const POUNDER = does('hammer', 'ball');
const BINDS = does('bind');
const LIFTS = does('lift');
const STAFF = does('staff-still', 'staff');
const JAR = takes('jar', 'shoulder');
const REEDS = takes('reeds', 'shoulder');
const SACK = takes('sack', 'shoulder');
const BASKET = takes('basket', 'head');
const RUBBLE = takes('earth', 'hands');
const WOOD = takes('wood', 'head');

/** By the word of the picture, and by that word with what the figure in the picture holds: the narrower goes first. */
const HANDS: Readonly<Record<string, Hand>> = {
  adze: does('adze', 'adze'),
  bake: does('bake', 'poker'),
  bend: LIFTS,
  blow: does('blow', 'blowpipe'),
  bundle: BINDS,
  carry: LIFTS,
  'carry bricks': takes('bricks', 'hands'),
  'carry jar': JAR,
  'carry reeds': REEDS,
  'carry tray': takes('loaves', 'tray'),
  chisel: CHISEL,
  climb: does('pick', 'armbasket'),
  grind: does('grind'),
  hammer: CHISEL,
  'hammer axe': does('chop', 'axe'),
  hands: takes('stone', 'hands'),
  'hands basket': takes('basket', 'hands'),
  'hands bricks': takes('bricks', 'hands'),
  'hands jar': takes('jar', 'hands'),
  // Whoever stands before a tomb or a shrine with a tray brings something to it.
  'hands tray': does('offer', 'gift'),
  'head basket': BASKET,
  'head grain': takes('grain', 'hands'),
  // No picture shows a jar of water on a woman's head (people-animals.md, "waterYoke").
  'head jar': JAR,
  'head reeds': REEDS,
  hoe: does('hoe', 'hoe'),
  lay: does('lay', 'brick'),
  lead: WALKS,
  lean: does('lean', 'staff'),
  lever: does('lever', 'lever'),
  lift: LIFTS,
  'lift basket': LIFTS,
  mould: does('mould', 'mould'),
  offer: does('offer', 'gift'),
  polish: does('polish', 'rubber'),
  'polish adze': does('adze', 'adze'),
  pound: does('pound', 'pestle'),
  pour: does('pour', 'pot'),
  'pour basket': LIFTS,
  'pour sack': LIFTS,
  pull: does('pull', 'rope'),
  reach: does('pick'),
  saw: does('saw', 'saw'),
  scoop: LIFTS,
  'scoop jar': does('fill', 'pot'),
  shoulder: does('stand'),
  'shoulder basket': RUBBLE,
  'shoulder bricks': takes('bricks', 'shoulder'),
  'shoulder reeds': REEDS,
  'shoulder sack': SACK,
  sieve: does('sieve', 'sieve'),
  spin: does('spin', 'spindle'),
  split: does('split', 'knife'),
  'squat reeds': BINDS,
  'stand basket': takes('basket', 'hands'),
  'stand staff': STAFF,
  stir: does('stir', 'stirrer'),
  // From beside a hot vat that stands sunk in a bank of mud.
  'stir-vat': does('stir-vat', 'vat-pole'),
  stroll: WALKS,
  teach: does('talk'),
  tend: does('mend'),
  up: does('stand'),
  walk: WALKS,
  'walk jar': JAR,
  'walk tray': does('offer', 'gift'),
  watch: does('stand'),
  'watch staff': STAFF,
  write: does('write', 'pen'),
  // Feeding a fire through a hole at the foot of the works.
  stoke: does('bake', 'poker'),
  // Standing before a heap, with the board on the left palm.
  'write board': does('write-up', 'board'),
  yoke: takes('pots', 'yoke'),
  'yoke bricks': takes('bricks', 'yoke'),
};

/** What the same word means at some places. */
const THERE: Readonly<Partial<Record<BuildingId, Readonly<Record<string, Hand>>>>> = {
  // Metal is beaten with a round stone in the bare hand.
  coppersmith: { hammer: does('beat', 'stone') },
  goldsmith: { hammer: does('beat', 'stone') },
  // What goes into a store or comes out of it in a basket is grain, not somebody's dinner.
  granary: { 'head basket': takes('grain', 'head') },
  storehouse: { 'head basket': takes('grain', 'head') },
  // A stake for the ropes is driven into the bank.
  dock: { hammer: does('chisel', 'mallet') },
  // Granite gives way to nothing but balls of harder stone.
  quarry: { pound: POUNDER },
  obelisks: { hammer: POUNDER },
  // One mends the net that hangs there, another sees to the fire under the fish.
  fishery: { pluck: does('mend'), tend: does('bake', 'poker') },
  well: { 'scoop jar': does('draw') },
  school: { 'write board': does('write', 'pen') },
  // Reeds are laid down in bundles, not bricks; and hand over hand the cord is drawn tight round a new skiff.
  reedCutter: { lay: BINDS, pull: does('haul') },
  // Flint is struck with a round stone.
  huntersCamp: { chisel: does('beat', 'stone'), scoop: does('polish', 'rubber') },
  pasture: { 'squat reeds': does('feed-low') },
  woodcutter: { hands: WOOD },
  // The bucket on its pole, pulled down and let up again.
  shaduf: { lift: does('shaduf') },
};

/** Works of stone: what is laid there is no brick. */
const OF_STONE: ReadonlySet<BuildingId> = new Set([
  'pyramid',
  'stepPyramid',
  'sunTemple',
  'greatTemple',
  'obelisks',
  'rockTomb',
]);

/** From these ages on one ground standing at a bench, wove at an upright loom, and carried bricks on the shoulder. */
const BENCH = 7;
const UPRIGHT_LOOM = 8;
const BRICKS_UP = 8;
/** Before this age one built with reeds and mud, and no picture's brick is carried or laid as one. */
const BRICKS_FROM = 3;

/** What somebody does where the picture has a figure `act`, who holds `thing`; at a building of a type, in an age (1 to 8). */
export function handAt(type: BuildingId, act: string, thing: string, age: number, woman: boolean): Hand {
  const both = thing ? `${act} ${thing}` : act;
  const hand = THERE[type]?.[both] ?? THERE[type]?.[act] ?? HANDS[both] ?? HANDS[act] ?? does(act);
  // Only women are shown at the grinding stone; men pound (people-animals.md, "Who did which work").
  if (hand.act === 'grind') return woman ? (age >= BENCH ? does('quern') : hand) : does('pound', 'pestle');
  if (hand.act === 'weave' && age >= UPRIGHT_LOOM) return does('loom');
  if (hand.act === 'lay' && (OF_STONE.has(type) || age < BRICKS_FROM)) return does('lay');
  if (hand.load === 'bricks' && age < BRICKS_FROM) return RUBBLE;
  if (hand.load === 'bricks' && hand.bears !== 'yoke')
    return takes('bricks', age >= BRICKS_UP ? 'shoulder' : 'hands');
  return hand;
}

/** What is done at a place whose picture has no figures, or fewer than people come. */
const IN_THE_OPEN: Readonly<Partial<Record<BuildingId, Hand>>> = {
  garden: does('hoe', 'hoe'),
  brickyard: does('mould', 'mould'),
  dateGrove: does('pick', 'armbasket'),
  quarry: CHISEL,
  reedCutter: BINDS,
  cemetery: does('hoe', 'hoe'),
  shaduf: does('shaduf'),
};

export const handOutside = (type: BuildingId): Hand | null => IN_THE_OPEN[type] ?? null;

/**
 * Under which names the words for work at a building may stand (src/ui/game/being-words.ts), the narrowest first: the
 * drawing that it has in this age, then its type. As long as it is only a building site, what is done there is no
 * trade yet: `bakeryVatsSite`.
 */
export function namesOfWork(type: BuildingId, drawing: string, isSite: boolean): string[] {
  if (isSite) return [`${drawing}Site`];
  return drawing === type ? [type] : [drawing, type];
}

/** What is brought to the site of a house: reeds and mud in the first villages, then bricks and mortar; rubble and water where it is of stone. */
const REEDS_AND_MUD: readonly Hand[] = [REEDS, RUBBLE, WOOD, RUBBLE];
const BRICKS_AND_MORTAR: readonly Hand[] = [takes('bricks', 'hands'), takes('mortar', 'head'), RUBBLE];
const STONE = takes('stone', 'hands');
const WATER = takes('pots', 'yoke');
const RUBBLE_AND_WATER: readonly Hand[] = [RUBBLE, STONE, WATER];

/** Places without a wall of brick: what is dug out there, and what they are made with. */
const WITHOUT_WALLS: Readonly<Partial<Record<BuildingId, readonly Hand[]>>> = {
  brickyard: [RUBBLE, WATER],
  dateGrove: [RUBBLE, WATER],
  dock: [RUBBLE, WOOD],
  ferry: [WOOD, REEDS],
  fishery: [REEDS, WOOD],
  garden: [RUBBLE, WATER],
  huntersCamp: [REEDS, WOOD],
  market: [REEDS, BASKET],
  nilometer: [RUBBLE, STONE],
  pasture: [REEDS, WOOD],
  quarry: [RUBBLE, WATER, WOOD],
  reedCutter: [REEDS],
  shaduf: [RUBBLE],
  well: [RUBBLE],
  woodcutter: [WOOD],
};

/** Whether walls of brick stand there in that age. Elsewhere nobody brings bricks, and none are made beside the site. */
export const isOfBrick = (type: BuildingId, age: number): boolean =>
  age >= BRICKS_FROM && !OF_STONE.has(type) && !WITHOUT_WALLS[type];

export function suppliesFor(type: BuildingId, age: number): readonly Hand[] {
  if (isOfBrick(type, age)) return BRICKS_AND_MORTAR;
  return WITHOUT_WALLS[type] ?? (OF_STONE.has(type) ? RUBBLE_AND_WATER : REEDS_AND_MUD);
}
