// SPDX-License-Identifier: GPL-3.0-or-later
//
// Words that several missions show in place of the common ones, because their age had the thing in another form
// (`readAs` in the missions; how the keys are made: text/index.ts). Each mission takes them into its own table under
// keys of its own, so that a history card can name the right note before the mission is on screen.

type Words = Readonly<Record<string, string>>;

/** The common keys that a mission reads otherwise in whose age everyday pots were not yet made on the potter's wheel. */
export const TURNING_STAND = ['disc.pottersWheel', 'disc.pottersWheel.h', 'life.doing.work.turn'] as const;

/** The note on the stand, as the missions before the first wheels tell it (2 to 4). */
const BEFORE_THE_WHEEL =
  'Egyptian potters first built their pots by hand, often from coils of clay. Marks on the rims of some show that they were turned slowly on a simple stand while they were shaped. The first signs found of a true wheel, which spins, are small pots made for a pyramid of Sneferu, the king before Khufu.';

/** The note in mission 5: the wheel has come under the king before, for small pots, and the everyday ones do without. */
export const BESIDE_THE_FIRST_WHEELS =
  'Egyptian potters built their pots by hand, often from coils of clay, and some were turned slowly on a simple stand. The first signs found of a true wheel, which spins, are small pots made for a pyramid of Sneferu, the king before Khufu. Beer jars and bread moulds were still made by hand.';

/** The turning stand, for the missions in which everyday pots were made without the wheel (2 to 5). */
export const turningStand = (mission: string, note = BEFORE_THE_WHEEL): Words => ({
  [`${mission}.as.disc.pottersWheel`]: 'The turning stand',
  [`${mission}.as.disc.pottersWheel.h`]: note,
  [`${mission}.as.life.doing.work.turn`]: 'Turns the pot on a low stand.',
});

/** The common keys that speak of scribes, for the missions from before there was any writing (1 and 2). */
export const NO_WRITING = [
  'line.adviceScribes',
  'panel.knowledge.how',
  'panel.knowledge.records',
  'panel.knowledge.recordsNote',
  'panel.knowledge.load',
  'panel.knowledge.capacity',
  'panel.knowledge.meter',
  'panel.knowledge.over',
  'panel.knowledge.fine',
  'panel.maat.order.down',
  'panel.labour.excused',
] as const;

/** What a place without writing has in place of its scribes: the heads of its people. */
export const noWriting = (mission: string, place: 'village' | 'town'): Words => ({
  [`${mission}.as.line.adviceScribes`]: `There is more here than anyone can keep count of. In a smaller ${place} work would go faster.`,
  [`${mission}.as.panel.knowledge.how`]: 'Knowledge grows a little with every head.',
  [`${mission}.as.panel.knowledge.records`]: 'Kept in mind',
  [`${mission}.as.panel.knowledge.recordsNote`]:
    'There is no writing yet. For every finished building and every field somebody has to remember who gave what and what is still to be done.',
  [`${mission}.as.panel.knowledge.load`]: 'To be remembered',
  [`${mission}.as.panel.knowledge.capacity`]: 'What people can remember',
  [`${mission}.as.panel.knowledge.meter`]: 'To be remembered: {load}, of {capacity} that people can',
  [`${mission}.as.panel.knowledge.over`]: `There is more to remember than anyone can, and good order suffers. A smaller ${place} works better.`,
  [`${mission}.as.panel.knowledge.fine`]: 'People can remember all of it.',
  [`${mission}.as.panel.maat.order.down`]:
    'Buildings stand damaged, or there is more to remember than anyone can.',
  [`${mission}.as.panel.labour.excused`]: 'No great work is built here, so nobody is called up.',
});

/** The breweries of the age before the pyramids, for missions 2 and 3; the common note tells of the bakeries of Giza. */
export const firstBreweries = (mission: string): Words => ({
  [`${mission}.as.b.bakery.h`]:
    'At Nekhen more than ten breweries stood on the edge of the town, each with a set of great clay vats over a slow fire. At Abydos, about the time of the first kings, a far larger one had about forty vats in each of its long buildings and could brew some 22,000 litres at a time.',
});
